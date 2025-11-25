# ⚡ Quick Start Guide - DARSI Nurse Agent

## 🎯 5 Menit Setup

### 1. Mulai Development Server
```bash
cd c:\Users\ridho\Documents\volt\darsi-nurse
npm run dev
```

Tunggu sampai server muncul (lihat logs):
```
[INFO] DARSI Nurse Agent initialized
[INFO] Loaded 20 patients, XX conditions, XX medications, XX allergies
[INFO] Server running on port 3000
```

### 2. Test Dengan REST API atau Chat

#### Option A: Via REST API (curl/Postman)
```bash
# Send chat message ke agent
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Cari pasien bernama José",
    "agentId": "darsi-nurse"
  }'
```

#### Option B: Via Web UI (jika ada)
Buka http://localhost:3000 di browser

#### Option C: Via Node.js Script
```typescript
import { nurseAgent } from "./src/index";

const response = await nurseAgent.chat("Cari pasien bernama José");
console.log(response);
```

---

## 📝 Quick Test Scenarios

### Test 1: Search Patient (Easiest)
```
User Input: "Cari pasien bernama José"

Expected Output:
✅ Found 1 patient(s)
- José Eduardo Gómez
  ID: 1d604da9-9a81-4ba9-80c2-de3375d59b40
  Gender: Male
  DOB: 1989-05-25
  Address: Chicopee, Massachusetts
```

### Test 2: Get Health Summary
```
User Input: "Apa kondisi kesehatan José Eduardo Gómez?"

Expected Output:
✅ Success
- Full Name: José Eduardo Gómez
- Age: 35
- Status: Active
- Active Conditions: 1 (Chronic sinusitis)
- Active Medications: 0
- Allergies: 2
- Risk Factors: ["Chronic sinusitis"]
- Risk Level: Moderate
```

### Test 3: Check Allergies (CRITICAL!)
```
User Input: "Apa alergi pasien José?"

Expected Output:
✅ Success
- Patient: José Eduardo Gómez
- Total Allergies: 2
- Allergies:
  * Latex allergy (since 1982-10-25)
  * Shellfish allergy (since 1982-10-25)
- Warning: ⚠️ CRITICAL: Verify allergies before any medication prescription!
```

### Test 4: Monitor Patient Real-time
```
User Input: "Monitor status José sekarang"

Expected Output:
✅ Success
- Patient: José Eduardo Gómez, Age: 35
- Overall Status: Moderate
- Active Conditions: 1
- Active Medications: 0
- Allergies: 2
- Risk Level: Moderate
- Critical Allergies: [Latex, Shellfish]
- Recommended Actions:
  * Verify allergies before any medication prescription
  * Continue routine monitoring
```

### Test 5: Medical Records (Read - No Approval Needed)
```
User Input: "Akses rekam medis pasien José untuk monitoring rutin"

Or trigger workflow directly:
POST /api/workflows/medical-records
{
  "patientId": "1d604da9-9a81-4ba9-80c2-de3375d59b40",
  "action": "view",
  "reason": "Routine patient monitoring",
  "userId": "nurse-001",
  "userRole": "nurse"
}

Expected Output:
✅ Success (auto-approved)
- recordId: REC-1d604da9-9a81-4ba9-80c2-de3375d59b40-1732183000000
- action: view
- approvedBy: system
- Data: [Complete patient record]
```

### Test 6: Medical Records (Update - Requires Approval)
```
POST /api/workflows/medical-records
{
  "patientId": "8d4c4326-e9de-4f45-9a4c-f8c36bff89ae",
  "action": "add-medication",
  "reason": "New prescription for viral sinusitis",
  "userId": "doc-002",
  "userRole": "doctor",
  "newData": {
    "medicationName": "Amoxicillin",
    "dosage": "500mg"
  }
}

Expected Output:
⏳ Workflow Suspended - Waiting for Manager Approval
Message: "Medical record access approval required"
Awaiting Input:
{
  "approved": true/false,
  "managerId": "MGR-001",
  "comments": "Approved...",
  "adjustedAmount": 500
}
```

### Test 7: Patient Intake Workflow
```
POST /api/workflows/patient-intake
{
  "patientId": "1d604da9-9a81-4ba9-80c2-de3375d59b40",
  "chiefComplaint": "Demam dan batuk",
  "symptoms": ["fever", "cough"],
  "vitalSigns": {
    "temperature": 38.5,
    "heartRate": 95,
    "bloodPressure": "120/80"
  },
  "nurseName": "Siti Nurhaliza"
}

Expected Output:
✅ Completed
- intakeId: INTAKE-1d604da9...-1732183000000
- status: completed
- allergiesConfirmed: true
- riskLevel: moderate
- nextSteps: [
    "Notify attending physician",
    "Verify allergies before medication",
    "Continue routine monitoring"
  ]
```

---

## 🧪 Advanced Testing

### Test Dengan Complex Case
```
User Input: "Monitor kesehatan Isabel Lucio"

This patient (ID: b58731cc-2d8b-4c2d-b327-4cab771af3ef) memiliki:
- Multiple active conditions
- Many medications
- Multiple allergies
- High healthcare expenses

Expected: Agent akan detect HIGH risk level dan recommend review
```

### Test Dengan Critical Case
```
User Input: "Pasien Karyn Jast sedang hamil dan demam tinggi 40°C 
           dengan nyeri dada ringan. Monitoring sekarang!"

Expected:
- Risk level: HIGH atau CRITICAL
- Alert: "Critical symptoms detected"
- Escalation: "Schedule immediate consultation"
- Pregnancy check: "Consider pregnancy protocols"
```

### Test Dengan Medication Recommendation
```
User Input: "Pasien Christal Brown demam. 
           Saya ingin berikan antibiotik. Apa yang aman?"

Agent akan:
1. searchPatient("Christal Brown")
2. getPatientAllergies() -> LATEX ALLERGY ⚠️
3. Alert: "CRITICAL: Patient has latex allergy!"
4. Recommendation: "Use non-latex gloves and equipment"
5. Safe medication options: [list]
```

---

## 📊 All Available Patient IDs for Testing

```javascript
// Simple Cases
1d604da9-9a81-4ba9-80c2-de3375d59b40  // José (minimal conditions)
034e9e3b-2def-4559-bb2a-7850888ae060  // Milo (basic case)

// Complex Cases  
b58731cc-2d8b-4c2d-b327-4cab771af3ef  // Isabel (many conditions & meds)
8d4c4326-e9de-4f45-9a4c-f8c36bff89ae  // Mariana (multiple active)
bfb6537b-535a-4f31-9a56-073220f96a17  // Karyn (pregnancy cases)

// Critical Allergies
76982e06-f8b8-4509-9ca3-65a99c8650fe  // Christal (latex allergy)
71ba0469-f0cc-4177-ac70-ea07cb01c8b8  // Carmelia (deceased)

// Pediatric
72c0b9ce-7aa4-430b-aaff-bd0ce7846e55  // Jacinto (born 2017)
```

---

## 🐛 Troubleshooting

### Problem: "Patient not found"
**Solution**: Verify patient ID format. Use searchPatient tool first to find correct ID.

### Problem: "Cannot load data"
**Solution**: Ensure CSV files exist in `./data/` folder:
```bash
ls -la c:\Users\ridho\Documents\volt\darsi-nurse\data\
```

Should show:
- patients.csv ✅
- conditions.csv ✅
- medications.csv ✅
- allergies.csv ✅

### Problem: "Ollama not responding"
**Solution**: Check Ollama is running:
```bash
# Windows: Check Services or run ollama manually
ollama serve

# Or check in Docker
docker ps | grep ollama
```

### Problem: "Module not found: papaparse"
**Solution**: Reinstall dependencies:
```bash
npm install
```

---

## 📈 Monitoring Tips

### Watch Agent Logs
```bash
# Terminal akan show:
[INFO] Patient search for "José"
[INFO] Tool execution: searchPatient
[INFO] Result: 1 patient found
[AUDIT] Medical Record Access: ...
```

### Check Database Loading
Agent akan show saat startup:
```
[INFO] Loaded 20 patients
[INFO] Loaded 50+ conditions
[INFO] Loaded 80+ medications
[INFO] Loaded 80+ allergies
```

### Verify Memory Persistence
Check SQLite database:
```bash
ls -la .voltagent/memory.db
```

---

## ✨ Pro Tips

1. **Always check allergies first** - Use getPatientAllergies before any medication recommendation
2. **Use specific patient IDs** - More accurate than names when possible
3. **Monitor workflow status** - Workflows with approval might suspend
4. **Check logs for audit** - All medical records access is logged
5. **Test with diverse cases** - Use simple, complex, and critical cases

---

## 🔗 API Endpoints (Example)

```
POST /api/agents/darsi-nurse/chat
- Send message to agent

POST /api/workflows/medical-records
- Trigger medical records workflow

POST /api/workflows/patient-intake  
- Trigger patient intake workflow

GET /api/memory
- View agent memory/conversation history
```

---

## 📱 Next: Connect to Frontend

Once tested successfully via API, you can:
1. Build Web UI untuk doctors & nurses
2. Connect mobile app untuk remote monitoring
3. Integrate dengan EHR system
4. Add real-time alerts & notifications

---

**Ready? Let's go!** 🚀

```bash
npm run dev
```

Then test with one of the scenarios above! 💉✨
