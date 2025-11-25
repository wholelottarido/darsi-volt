# DARSI Nurse - Patient Monitoring Agent

## Overview
DARSI (Digital Assistant for Responding to Standardized Input) adalah AI agent untuk membantu perawat dalam monitoring pasien dan manajemen rekam medis menggunakan framework VoltAgent.

## Fitur Utama

### 1. Patient Search & Monitoring
- **Search Patient**: Cari pasien berdasarkan nama (nama depan atau belakang)
- **Health Summary**: Lihat ringkasan kesehatan pasien secara menyeluruh
- **Real-time Monitoring**: Monitor status pasien secara real-time dengan alert untuk kondisi kritis

### 2. Medical Records Management
- **Condition History**: Lihat riwayat lengkap kondisi/penyakit pasien
- **Medication History**: Lihat riwayat obat-obatan yang pernah diberikan
- **Allergy Verification**: Cek alergi pasien sebelum meresepkan obat (KRITIS!)

### 3. Workflows

#### Medical Records Workflow
Proses akses dan manajemen rekam medis dengan approval system:
- Validasi akses dan permission
- Retrieve data pasien
- Logging audit trail
- Support untuk multiple action (view, update, add condition, add medication)

#### Patient Intake Workflow
Proses penerimaan pasien baru dengan screening:
- Verifikasi identitas dan alergi pasien
- Assess kondisi berdasarkan gejala dan vital signs
- Generate intake summary
- Identifikasi risk level

## Cara Menggunakan

### 1. Contoh: Cari Pasien
```
User: "Cari pasien bernama José"
Agent akan menjalankan searchPatient tool dan menampilkan list pasien dengan nama José
```

### 2. Contoh: Lihat Health Summary
```
User: "Apa kondisi kesehatan pasien dengan ID 1d604da9-9a81-4ba9-80c2-de3375d59b40?"
Agent akan:
- Retrieve patient data
- Collect active conditions, medications, allergies
- Display risk level dan recommended actions
```

### 3. Contoh: Monitor Status Real-time
```
User: "Monitor status pasien José Eduardo Gómez"
Agent akan:
- Search pasien
- Call monitorPatientStatus tool
- Display overall status, risk level, dan recommended actions
```

### 4. Contoh: Check Alergi
```
User: "Apa alergi pasien ini sebelum saya resepkan antibiotik?"
Agent akan:
- Call getPatientAllergies
- Flag critical allergies jika ada
- Memberikan warning jika alergi sesuai dengan medication yang akan diberikan
```

### 5. Contoh: Intake Pasien Baru
```
User: Gunakan patientIntakeWorkflow untuk proses penerimaan pasien baru
Input:
{
  "patientId": "patient-id-here",
  "chiefComplaint": "Demam tinggi dan batuk",
  "symptoms": ["fever", "cough", "body ache"],
  "vitalSigns": {
    "temperature": 39.5,
    "heartRate": 98,
    "bloodPressure": "120/80"
  },
  "nurseName": "Susi Hartoyo"
}

Output akan menunjukkan:
- Risk level assessment
- Allergies confirmed
- Clinical concerns
- Next steps yang harus dilakukan
```

## Data Structure

### Available Patient Data
Sistem memiliki data lengkap dari 20 pasien termasuk:
- **Basic Info**: Nama, umur, gender, alamat, kontak
- **Medical History**: Kondisi kronis dan akut
- **Medications**: Obat-obatan aktif dan riwayat
- **Allergies**: Alergi yang tercatat (PENTING untuk safety!)

### Sample Patient IDs
```
1d604da9-9a81-4ba9-80c2-de3375d59b40 - José Eduardo Gómez
8d4c4326-e9de-4f45-9a4c-f8c36bff89ae - Mariana Rutherford
10339b10-3cd1-4ac3-ac13-ec26728cb592 - Jayson Fadel
b58731cc-2d8b-4c2d-b327-4cab771af3ef - Isabel Lucio
bfb6537b-535a-4f31-9a56-073220f96a17 - Karyn Jast
```

## Risk Assessment

Agent akan mengidentifikasi risk level berdasarkan:
1. **Jumlah active conditions**: > 5 = Critical
2. **Medication interactions**: > 8 meds = Review needed
3. **Critical allergies**: Latex, Penicillin, Shellfish, Peanut
4. **Serious conditions**: Hypertension, Diabetes, Pregnancy, dll

### Risk Levels:
- **Low**: Kondisi stabil, minimal conditions
- **Moderate**: 1-2 active conditions
- **High**: 3+ active conditions atau multiple medications
- **Critical**: 5+ active conditions atau critical symptoms

## Audit Trail

Semua akses ke medical records di-log secara otomatis:
```json
{
  "timestamp": "2024-11-21T10:30:00Z",
  "patientId": "patient-id",
  "userId": "healthcare-provider-id",
  "userRole": "nurse|doctor|specialist",
  "action": "view|update|add-condition|add-medication",
  "reason": "reason for access",
  "approved": true,
  "approvedBy": "supervisor-id"
}
```

## Important Notes

### ⚠️ ALWAYS CHECK ALLERGIES
Sebelum merekomendasikan atau memberikan obat apapun, SELALU jalankan `getPatientAllergies` tool terlebih dahulu. Agent akan memberikan warning jika ada alergi yang relevan.

### Privacy & HIPAA Compliance
- Hanya authorized healthcare providers yang bisa access patient data
- Semua akses di-audit dan di-log
- Sensitive actions memerlukan supervisor approval
- Data disimpan secara encrypted

### Escalation
Agent akan otomatis escalate ke medical staff jika:
- Critical symptoms terdeteksi (chest pain, severe bleeding, etc.)
- Abnormal vital signs (high fever > 38.5°C, tachycardia, etc.)
- Risk level = Critical
- Multiple medication conflicts

## Workflows Detail

### Medical Records Workflow Steps:
1. **Validate Access**: Cek permission dan patient exists
2. **Retrieve Records**: Get complete patient record
3. **Log Access**: Create audit trail
4. **Format Result**: Return data sesuai action

### Patient Intake Workflow Steps:
1. **Verify Patient & Allergies**: Check recorded allergies
2. **Assess Condition**: Analyze symptoms dan vital signs
3. **Risk Assessment**: Determine risk level
4. **Generate Summary**: Create intake report dengan next steps

## Configuration

### Environment Variables
```
OLLAMA_HOST=http://localhost:11434 (atau yang sesuai)
VOLTAGENT_PUBLIC_KEY=your-public-key
VOLTAGENT_SECRET_KEY=your-secret-key
```

### Database
Data pasien disimpan dalam format CSV di folder `./data/`:
- `patients.csv` - Informasi dasar pasien
- `conditions.csv` - Riwayat kondisi kesehatan
- `medications.csv` - Riwayat obat-obatan
- `allergies.csv` - Riwayat alergi

Memory agent disimpan di SQLite: `./.voltagent/memory.db`

## Roadmap

### Phase 1 (Current)
✅ Patient search & monitoring
✅ Medical records access
✅ Allergy verification
✅ Patient intake workflow

### Phase 2 (Planned)
- Integration dengan EHR system
- Medication interaction checker
- Vital signs trend analysis
- Automated alerts & notifications
- Doctor prescription workflow

### Phase 3 (Future)
- Predictive analytics untuk risk assessment
- NLP untuk clinical notes
- Video consultation support
- Mobile app integration
