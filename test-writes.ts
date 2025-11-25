/**
 * Test script for write operations (propose + confirm) against the local VoltAgent tools.
 *
 * Usage:
 *  - Dry run (propose only):
 *      npx tsx test-writes.ts
 *  - Confirm and commit changes (will modify CSVs and audit.log):
 *      CONFIRM_WRITES=true npx tsx test-writes.ts
 */
import { patientDB } from "./src/services/patientDatabase.js";
import {
  searchPatientTool,
  addPatientAllergyTool,
  managePatientMedicationTool,
} from "./src/tools/patientMonitoring.js";
import fs from "fs";
import path from "path";

async function ensureLoaded() {
  await patientDB.loadData();
}

function backupCsvs() {
  const dataDir = path.join(process.cwd(), "data");
  const files = ["allergies.csv", "conditions.csv", "medications.csv"];
  files.forEach((f) => {
    const src = path.join(dataDir, f);
    const dst = path.join(dataDir, `${f}.bak`);
    try {
      if (fs.existsSync(src) && !fs.existsSync(dst)) {
        fs.copyFileSync(src, dst);
        console.log(`Backup created: ${dst}`);
      }
    } catch (err) {
      console.warn(`Could not backup ${f}:`, err);
    }
  });
}

async function run() {
  console.log("Starting write-tests (propose/confirm).\n");
  await ensureLoaded();

  // find patient Milo
  console.log("Searching for patient 'Milo'...");
  const search = await (searchPatientTool.execute as any)({ name: "Milo" });
  if (!search || !search.success || !search.patients || search.patients.length === 0) {
    console.error("Could not find patient 'Milo' via search tool. Aborting tests.");
    return process.exit(1);
  }
  const patient = search.patients[0];
  const patientId = patient.id;
  console.log(`Found Milo -> id: ${patientId}`);

  // show current allergy count
  const beforeAllergies = patientDB.getPatientAllergies(patientId) || [];
  console.log(`Allergies before: ${beforeAllergies.length}`);

  // Propose add allergy (dry-run)
  console.log("\nProposing addAllergy (dry-run)...");
  const proposal = await (addPatientAllergyTool.execute as any)({
    patientId,
    CODE: "Ikan",
    DESCRIPTION: "Alergi terhadap ikan (test)",
    confirm: false,
  });
  console.log("Proposal response:", JSON.stringify(proposal, null, 2));

  const confirmWrites = (process.env.CONFIRM_WRITES || "false").toLowerCase() === "true";
  if (!confirmWrites) {
    console.log("\nCONFIRM_WRITES not set to true — stopping after propose (no changes made).");
  } else {
    console.log("\nCONFIRM_WRITES=true — will commit changes. Creating backups first...");
    backupCsvs();

    console.log("Committing addAllergy...");
    const committed = await (addPatientAllergyTool.execute as any)({
      patientId,
      CODE: "Ikan",
      DESCRIPTION: "Alergi terhadap ikan (test)",
      confirm: true,
    });
    console.log("Commit response:", JSON.stringify(committed, null, 2));

    // Verify allergy added in memory
    const afterAllergies = patientDB.getPatientAllergies(patientId) || [];
    console.log(`Allergies after commit: ${afterAllergies.length}`);
  }

  // Test discontinue medication (if any medication exists for this patient)
  const meds = patientDB.getPatientMedications(patientId) || [];
  if (meds.length === 0) {
    console.log("\nNo medications found for patient; skipping discontinueMedication test.");
    return;
  }
  const med = meds[0];
  console.log(`\nFound medication to test discontinue: CODE=${med.CODE} START=${med.START}`);

  console.log("Proposing discontinueMedication (dry-run)...");
  const propStop = await (managePatientMedicationTool.execute as any)({
    action: "discontinue",
    patientId,
    code: med.CODE,
    startDate: med.START,
    reason: "Test discontinue: recovered",
    confirm: false,
  });
  console.log("Proposal discontinue response:", JSON.stringify(propStop, null, 2));

  if (confirmWrites) {
    console.log("Committing discontinueMedication...");
    const stopRes = await (managePatientMedicationTool.execute as any)({
      action: "discontinue",
      patientId,
      code: med.CODE,
      startDate: med.START,
      reason: "Test discontinue: recovered",
      confirm: true,
    });
    console.log("Commit discontinue response:", JSON.stringify(stopRes, null, 2));

    // Verify STOP populated in memory
    const updatedMed = patientDB.getPatientMedications(patientId).find((m) => m.START === med.START && m.CODE === med.CODE);
    console.log("Updated med STOP:", updatedMed ? updatedMed.STOP : "not found");
  }

  console.log("\nWrite-tests complete.");
}

run().catch((err) => {
  console.error("Error in test-writes:", err);
  process.exit(1);
});
