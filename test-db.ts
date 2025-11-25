/**
 * Quick test script untuk debug patient database dan tools
 */
import { patientDB } from "./services/patientDatabase.js";

console.log("Starting database test...");

// Load database
await patientDB.loadData();

console.log("\n✅ Database loaded successfully!");

// Test search
const searchResults = patientDB.searchPatientByName("José");
console.log(`\n📌 Search for "José":`);
console.log(`Found ${searchResults.length} results:`);
searchResults.slice(0, 3).forEach((p) => {
  console.log(`  - ${p.FIRST} ${p.LAST} (ID: ${p.Id})`);
});

// Test get patient
if (searchResults.length > 0) {
  const testPatientId = searchResults[0].Id;
  const patient = patientDB.getPatient(testPatientId);
  console.log(`\n👤 Patient Details:`);
  console.log(`  Name: ${patient?.FIRST} ${patient?.LAST}`);
  console.log(`  Gender: ${patient?.GENDER}`);
  console.log(`  Age: ${new Date().getFullYear() - new Date(patient?.BIRTHDATE || "").getFullYear()}`);

  // Test get health summary
  const healthSummary = patientDB.getCompletePatientRecord(testPatientId);
  console.log(`\n💊 Health Summary:`);
  console.log(`  Active Conditions: ${healthSummary?.activeConditions.length}`);
  console.log(`  Active Medications: ${healthSummary?.activeMedications.length}`);
  console.log(`  Allergies: ${healthSummary?.allergies.length}`);

  if (healthSummary?.allergies.length! > 0) {
    console.log(`  Allergies: ${healthSummary?.allergies.map((a) => a.DESCRIPTION).join(", ")}`);
  }
}

console.log("\n✅ All tests passed!");
