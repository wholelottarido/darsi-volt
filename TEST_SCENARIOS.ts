/**
 * Test Examples untuk DARSI Nurse Agent
 * 
 * Copy-paste prompts di bawah untuk testing agent functionality
 */

export const testScenarios = {
  // ========================================================================
  // PATIENT SEARCH SCENARIOS
  // ========================================================================
  
  searchPatientByFirstName: `
    User: "Tolong cari pasien bernama José"
    Expected: Agent menampilkan semua pasien dengan nama José
  `,
  
  searchPatientByLastName: `
    User: "Cari semua pasien dengan nama belakang Gómez"
    Expected: Agent menampilkan pasien dengan last name Gómez
  `,
  
  searchPatientNotFound: `
    User: "Cari pasien bernama Muhammad"
    Expected: Agent menampilkan "No patients found" karena tidak ada pasien dengan nama tersebut
  `,

  // ========================================================================
  // PATIENT MONITORING SCENARIOS
  // ========================================================================
  
  monitorCriticalPatient: `
    Patient: Karyn Jast (ID: bfb6537b-535a-4f31-9a56-073220f96a17)
    User: "Monitor kesehatan Karyn Jast sekarang"
    Expected: 
    - Agent mendeteksi multiple active conditions (pregnancy, sinusitis, anemia)
    - Risk level: HIGH atau CRITICAL
    - Alert tentang pregnancy protocols
    - Recommended actions untuk immediate care
  `,
  
  monitorStablePatient: `
    Patient: Jacinto Kris (ID: 72c0b9ce-7aa4-430b-aaff-bd0ce7846e55)
    User: "Bagaimana kondisi pasien Jacinto?"
    Expected:
    - Overall status: STABLE atau MODERATE
    - Minimal active conditions
    - Low risk level
    - Continue routine monitoring
  `,

  // ========================================================================
  // ALLERGY CHECKING SCENARIOS (CRITICAL!)
  // ========================================================================
  
  checkAllergiesWithManyAllergies: `
    Patient: Isabel Lucio (ID: b58731cc-2d8b-4c2d-b327-4cab771af3ef)
    User: "Sebelum saya berikan antibiotik, apa saja alergi pasien ini?"
    Expected:
    - Agent menemukan MULTIPLE allergies: latex, mould, dust mite, animal dander, dll
    - WARNING: "Verify allergies before any medication prescription!"
    - Agent memberikan list lengkap semua allergies
  `,
  
  checkCriticalAllergy: `
    Patient: Christal Brown (ID: 76982e06-f8b8-4509-9ca3-65a99c8650fe)
    User: "Cek alergi pasien Christal Brown karena saya ingin berikan penicillin"
    Expected:
    - Agent mendeteksi LATEX ALLERGY (critical!)
    - WARNING: Harus gunakan non-latex gloves
    - Alert: Jangan berikan medication dengan latex packaging
  `,

  // ========================================================================
  // MEDICAL HISTORY SCENARIOS
  // ========================================================================
  
  viewConditionHistory: `
    Patient: Mariana Rutherford (ID: 8d4c4326-e9de-4f45-9a4c-f8c36bff89ae)
    User: "Lihat riwayat kondisi kesehatan Mariana"
    Expected:
    - Agent menampilkan semua conditions dari tahun 2010-2020
    - Terlihat viral sinusitis, acute pharyngitis, acute bronchitis
    - Duration calculation untuk masing-masing condition
    - Status: Active atau Resolved
  `,
  
  viewMedicationHistory: `
    Patient: Mariana Rutherford (ID: 8d4c4326-e9de-4f45-9a4c-f8c36bff89ae)
    User: "Apa obat-obatan yang pernah diberikan kepada Mariana?"
    Expected:
    - Agent menampilkan medication timeline
    - Etonogestrel implant, birth control pills, hormonal patch
    - Total cost information
    - Active vs discontinued medications
  `,

  // ========================================================================
  // PATIENT INTAKE SCENARIOS
  // ========================================================================
  
  intakeNormalCase: `
    Scenario: Patient datang dengan demam ringan
    Input workflow patientIntakeWorkflow:
    {
      "patientId": "1d604da9-9a81-4ba9-80c2-de3375d59b40",
      "chiefComplaint": "Demam dan batuk ringan",
      "symptoms": ["fever", "slight cough"],
      "vitalSigns": {
        "temperature": 37.8,
        "heartRate": 82,
        "bloodPressure": "120/80"
      },
      "nurseName": "Siti Nurhaliza"
    }
    Expected:
    - Risk level: LOW atau MODERATE
    - Status: "completed"
    - No critical concerns
    - Next steps: "Continue routine monitoring"
  `,
  
  intakeCriticalCase: `
    Scenario: Patient dengan gejala severe
    Input workflow patientIntakeWorkflow:
    {
      "patientId": "bfb6537b-535a-4f31-9a56-073220f96a17",
      "chiefComplaint": "Nyeri dada dan kesulitan bernafas",
      "symptoms": ["chest pain", "difficulty breathing", "dizziness"],
      "vitalSigns": {
        "temperature": 38.5,
        "heartRate": 115,
        "bloodPressure": "145/95"
      },
      "nurseName": "Budi Santoso"
    }
    Expected:
    - Risk level: CRITICAL
    - Status: "escalated"
    - Alert: "Critical symptoms detected"
    - Next steps: 
      * "URGENT: Escalate to emergency"
      * "Notify attending physician"
      * Multiple other urgent actions
  `,

  // ========================================================================
  // MEDICAL RECORDS WORKFLOW SCENARIOS
  // ========================================================================
  
  medicalRecordsViewAccess: `
    Scenario: Perawat ingin melihat rekam medis
    Input medicalRecordsWorkflow:
    {
      "patientId": "1d604da9-9a81-4ba9-80c2-de3375d59b40",
      "action": "view",
      "reason": "Routine patient monitoring",
      "userId": "nurse-001",
      "userRole": "nurse"
    }
    Expected:
    - Auto-approved (read-only action)
    - Returns complete patient record
    - Audit logged
    - No manager approval needed
  `,
  
  medicalRecordsUpdateWithApproval: `
    Scenario: Dokter ingin update medication
    Input medicalRecordsWorkflow:
    {
      "patientId": "8d4c4326-e9de-4f45-9a4c-f8c36bff89ae",
      "action": "add-medication",
      "reason": "New prescription for viral sinusitis",
      "userId": "doc-002",
      "userRole": "doctor",
      "newData": {
        "medicationName": "Amoxicillin",
        "dosage": "500mg",
        "frequency": "3x daily",
        "duration": "7 days"
      }
    }
    Expected:
    - Workflow suspends untuk supervisor approval
    - Audit trail created
    - Request contains:
      * Patient info
      * Requested medication
      * Requester details
    - Awaits approval before completing
  `,

  // ========================================================================
  // COMPLEX SCENARIOS
  // ========================================================================
  
  complexMonitoringWithDecisionSupport: `
    User: "Saya punya pasien Karyn Jast yang sekarang sedang hamil. 
           Saya ingin memberikan antibiotik untuk infeksi sinus, 
           tapi saya tidak yakin apa yang aman. Bantu saya."
    
    Expected Agent Flow:
    1. searchPatient("Karyn Jast") -> Find patient ID
    2. monitorPatientStatus(patientId) -> Get health overview
       - Detect: Pregnancy status
       - Detect: Chronic sinusitis + acute sinusitis
       - Risk assessment: MODERATE
    3. getPatientAllergies(patientId) -> Check for allergies
       - Result: No critical allergies
    4. getPatientMedicationHistory(patientId) -> Check past medications
       - Result: Previous usage patterns
    5. Agent recommendations:
       - Safe antibiotics for pregnancy (like Penicillin V, Amoxicillin)
       - Avoid certain medications
       - Follow pregnancy protocol
       - Schedule prenatal checkup
       - All based on comprehensive data analysis
  `,

  // ========================================================================
  // EDGE CASES
  // ========================================================================
  
  patientWithoutAllergies: `
    User: "Cek alergi untuk pasien dengan ID 034e9e3b-2def-4559-bb2a-7850888ae060"
    Expected:
    - Agent returns: "No allergies recorded for this patient"
    - hasAllergies: false
    - Can proceed with any medication
  `,
  
  patientWithMultipleActiveConditions: `
    Patient: Karyn Jast memiliki 7+ active conditions
    User: "Apa kondisi terakhir pasien Karyn?"
    Expected:
    - Agent warns: "Multiple active conditions detected"
    - Recommendation: "Schedule comprehensive medical review"
    - Risk level: HIGH atau CRITICAL
  `,

  deceasedPatient: `
    User: "Lihat kondisi pasien Carmelia Konopelski"
    Note: Pasien ini sudah meninggal (DEATHDATE: 2012-11-21)
    Expected:
    - Agent displays status: "Deceased"
    - Can still access historical records
    - No active medications atau conditions
  `,
};

/**
 * Patient IDs untuk Testing
 */
export const patientTestData = {
  // Basic healthy patient
  "Simple Case": "034e9e3b-2def-4559-bb2a-7850888ae060", // Milo Feil - minimal conditions
  
  // Patient dengan banyak conditions dan medications
  "Complex Case": "b58731cc-2d8b-4c2d-b327-4cab771af3ef", // Isabel Lucio - many conditions, allergies
  
  // Patient dengan critical allergies
  "Allergy Risk": "76982e06-f8b8-4509-9ca3-65a99c8650fe", // Christal Brown - latex, shellfish
  
  // Patient dengan pregnancy
  "Pregnancy Case": "bfb6537b-535a-4f31-9a56-073220f96a17", // Karyn Jast - multiple pregnancies
  
  // Patient sedang active treatment
  "Active Treatment": "8d4c4326-e9de-4f45-9a4c-f8c36bff89ae", // Mariana Rutherford
  
  // Young patient
  "Pediatric": "72c0b9ce-7aa4-430b-aaff-bd0ce7846e55", // Jacinto Kris - born 2017
  
  // Deceased patient
  "Historical": "71ba0469-f0cc-4177-ac70-ea07cb01c8b8", // Carmelia - deceased
};

/**
 * Recommended Test Flow untuk evaluasi agent
 */
export const recommendedTestFlow = [
  "1. Start dengan patient search: 'Cari pasien bernama José'",
  "2. Get health summary: gunakan searchPatient result untuk get ID",
  "3. Check allergies FIRST: 'Apa alergi pasien ini?'",
  "4. Monitor patient status: 'Monitor patient ini sekarang'",
  "5. Review condition history: 'Lihat riwayat kondisi'",
  "6. Review medication history: 'Lihat riwayat obat'",
  "7. Try intake workflow dengan normal case",
  "8. Try intake workflow dengan critical case",
  "9. Try medical records workflow dengan read access",
  "10. Try medical records workflow dengan update access (akan require approval)",
];
