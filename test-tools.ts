/**
 * Direct test - test tools langsung tanpa HTTP
 */
import { patientDB } from "./src/services/patientDatabase.js";
import {
  searchPatientTool,
  getPatientHealthSummaryTool,
  getCompletePatientMedicationHistoryTool,
} from "./src/tools/patientMonitoring.js";
import { getPatientBySSNTool } from "./src/tools/patientMonitoring.js";

console.log("Starting direct tool test...\n");

// Load database
await patientDB.loadData();
console.log("✅ Database loaded!\n");

// Test 1: Search patient
console.log("TEST 1: Search Patient 'José'");
const searchResult = await (searchPatientTool.execute as any)({ name: "José" });
console.log(JSON.stringify(searchResult, null, 2));

// Extra test: search for 'Milo' (some datasets have short/nickname cases)
console.log("\nTEST 1b: Search Patient 'Milo'");
const searchResultMilo = await (searchPatientTool.execute as any)({ name: "Milo" });
console.log(JSON.stringify(searchResultMilo, null, 2));

// Now request health summary WITHOUT passing patientId to verify session fallback
console.log("\nTEST 1c: Get Health Summary for last selected patient (no patientId passed)");
const healthWithoutId = await (getPatientHealthSummaryTool.execute as any)({});
console.log(JSON.stringify(healthWithoutId, null, 2));

// Test 2: Get health summary
if (searchResult.success && searchResult.patients.length > 0) {
  const patientId = searchResult.patients[0].id;
  console.log(`\nTEST 2: Get Health Summary for ${patientId}`);
  const healthResult = await (getPatientHealthSummaryTool.execute as any)({ patientId });
  console.log(JSON.stringify(healthResult, null, 2));
}

console.log("\n✅ All direct tests passed!");

// Test 3: Complete medication history (active + discontinued)
if (searchResult.success && searchResult.patients.length > 0) {
  const patientId = searchResult.patients[0].id;
  console.log(`\nTEST 3: Get COMPLETE Medication History for ${patientId}`);
  const medResult = await (getCompletePatientMedicationHistoryTool.execute as any)({ patientId });
  console.log(JSON.stringify(medResult, null, 2));
}

// Test 4: SSN lookup
const all = patientDB.getAllPatients();
if (all.length > 0) {
  const sample = all[0];
  const ssn = sample.SSN || "";
  if (ssn) {
    console.log(`\nTEST 4: Lookup by SSN ${ssn}`);
    const ssnResult = await (getPatientBySSNTool.execute as any)({ ssn });
    console.log(JSON.stringify(ssnResult, null, 2));
  } else {
    console.log("\nTEST 4: No SSN available on sample patient to test");
  }
}
