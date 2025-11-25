# DARSI Nurse - System Architecture

## 🏗️ High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                                 │
│  (Web UI, Mobile App, REST API, Chat Interface)                 │
└──────────────────────┬──────────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                    VOLTAGENT CORE                                │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │           DARSI Nurse Agent (Llama3.2)                  │   │
│  │  - Conversation Management                              │   │
│  │  - Tool Orchestration                                   │   │
│  │  - Workflow State Management                            │   │
│  │  - Memory Management                                    │   │
│  └──────────────────────────────────────────────────────────┘   │
└──────────┬──────────────────┬──────────────────┬─────────────────┘
           │                  │                  │
           ▼                  ▼                  ▼
┌────────────────────┐ ┌──────────────────┐ ┌──────────────────┐
│   TOOL LAYER       │ │ WORKFLOW LAYER   │ │  UTILITY LAYER   │
├────────────────────┤ ├──────────────────┤ ├──────────────────┤
│ Patient Tools:     │ │ Medical Records  │ │ Weather Tool     │
│ - Search Patient   │ │ - Validate       │ │ - External APIs  │
│ - Get Summary      │ │ - Retrieve       │ │                  │
│ - Conditions       │ │ - Log Audit      │ │                  │
│ - Medications      │ │ - Format Result  │ │                  │
│ - Allergies        │ │                  │ │                  │
│ - Monitor Status   │ │ Patient Intake   │ │                  │
│                    │ │ - Verify & Alert │ │                  │
│                    │ │ - Assess         │ │                  │
│                    │ │ - Generate       │ │                  │
└────────────────────┘ └──────────────────┘ └──────────────────┘
           │                  │                  │
           └──────────────────┼──────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    DATA ACCESS LAYER                             │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │           Patient Database Service                       │   │
│  │  - CSV Parser (PapaParse)                               │   │
│  │  - Data Cache & Indexing                                │   │
│  │  - Query Methods                                        │   │
│  └──────────────────────────────────────────────────────────┘   │
└──────────┬──────────────────────────────┬──────────────────────┘
           │                              │
           ▼                              ▼
┌────────────────────────────┐  ┌──────────────────────────────┐
│    CSV Data Files          │  │   SQLite Memory Store        │
│ - patients.csv             │  │ - Agent Memory               │
│ - conditions.csv           │  │ - Conversation History       │
│ - medications.csv          │  │ - Audit Logs                 │
│ - allergies.csv            │  │ (.voltagent/memory.db)       │
└────────────────────────────┘  └──────────────────────────────┘
```

---

## 🔄 Data Flow - Patient Search

```
User Request: "Cari pasien bernama José"
        │
        ▼
┌──────────────────────────────┐
│  VoltAgent Router            │
│  - Parse message             │
│  - Determine best tool       │
└──────────┬───────────────────┘
           │
           ▼
┌──────────────────────────────┐
│  searchPatientTool           │
│  - Receive: name="José"      │
│  - Call: patientDB.search()  │
└──────────┬───────────────────┘
           │
           ▼
┌──────────────────────────────┐
│  Patient Database Service    │
│  - Load CSV in memory        │
│  - Filter patients[]         │
│  - Return matches            │
└──────────┬───────────────────┘
           │
           ▼
┌──────────────────────────────┐
│  Tool Result Formatter       │
│  - Format response           │
│  - Add context               │
│  - Return to agent           │
└──────────┬───────────────────┘
           │
           ▼
User Response: 
"Found 1 patient(s):
- José Eduardo Gómez (1d604da9-...)
  Age: 35, Gender: Male
  Allergies: 2 (Latex, Shellfish)"
```

---

## 🏥 Monitoring Flow

```
User: "Monitor patient José"
        │
        ▼
┌────────────────────────────────────┐
│  Agent Decision                    │
│  1. Search patient by name         │
│  2. Get complete record            │
│  3. Assess risk level              │
│  4. Generate recommendations       │
└────────┬───────────────────────────┘
         │
    ┌────┴─────┬──────────┬──────────────┐
    │           │          │              │
    ▼           ▼          ▼              ▼
searchPatient  |  getPatientRecord  |  riskAssessment  |  recommendations
    │           │          │              │
    └────┬─────┘          │              │
         │                │              │
         └────────┬───────┴──────────────┘
                  │
                  ▼
         ┌─────────────────────┐
         │  Monitor Report     │
         │  - Status           │
         │  - Active Conditions│
         │  - Medications      │
         │  - Allergies        │
         │  - Risk Level       │
         │  - Alerts           │
         │  - Next Steps       │
         └─────────────────────┘
                  │
                  ▼
         User sees complete monitoring view
```

---

## 🔐 Medical Records Workflow Flow

```
┌──────────────────────────────┐
│  User Request                │
│  - Access Type: read/update  │
│  - Patient ID                │
│  - User Role                 │
│  - Reason                    │
└────────────┬─────────────────┘
             │
             ▼
┌──────────────────────────────────────┐
│  Step 1: Validate Access             │
│  - Check patient exists              │
│  - Check user permissions            │
│  - For updates: suspend for approval │
└────────────┬────────────────────────┘
             │
             ▼
      ┌─────────────────────────────────────┐
      │ For Update Actions:                 │
      │ - Workflow SUSPENDS                 │
      │ - Wait for supervisor approval      │
      │ - Resume with decision              │
      │ For Read Actions:                   │
      │ - Auto-approved (continue)          │
      └──────────┬────────────────────────┘
                 │
                 ▼
┌──────────────────────────────────────┐
│  Step 2: Retrieve Records            │
│  - Load from patient database        │
│  - Get conditions, medications, etc. │
└────────────┬────────────────────────┘
             │
             ▼
┌──────────────────────────────────────┐
│  Step 3: Audit Logging               │
│  - Log: timestamp, user, action      │
│  - Store: approver, reason           │
│  - Save: audit trail                 │
└────────────┬────────────────────────┘
             │
             ▼
┌──────────────────────────────────────┐
│  Step 4: Return Result               │
│  - Success/Failure status            │
│  - Record ID                         │
│  - Patient data (if approved)        │
│  - Timestamp                         │
└──────────────────────────────────────┘
```

---

## 🚨 Risk Assessment Algorithm

```
┌─────────────────────────────────┐
│ Collect Patient Metrics         │
│ - Conditions count              │
│ - Medications count             │
│ - Allergies (critical types)    │
│ - Vital signs                   │
│ - Symptoms severity             │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ Calculate Risk Score            │
│ score = 0                       │
│                                 │
│ - Each condition: +3 points     │
│ - Each medication: +1 point     │
│ - Each allergy: +2 points       │
│ - Critical symptoms: +40 pts    │
│ - Abnormal vitals: +20 pts      │
│ - Critical allergies: +15 pts   │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ Determine Risk Level            │
│                                 │
│ score >= 60 → CRITICAL          │
│ score >= 40 → HIGH              │
│ score >= 20 → MODERATE          │
│ score <  20 → LOW               │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ Generate Actions                │
│ Based on risk level:            │
│ - CRITICAL: Escalate NOW       │
│ - HIGH: Schedule consult       │
│ - MODERATE: Monitor            │
│ - LOW: Routine follow-up       │
└─────────────────────────────────┘
```

---

## 📦 Component Dependencies

```
index.ts (Main Entry)
    │
    ├─> VoltAgent Framework
    │   ├─> Agent Creation
    │   ├─> Workflow Orchestration
    │   ├─> Memory Management (LibSQL)
    │   └─> Server (Hono)
    │
    ├─> Tools
    │   └─> patientMonitoring.ts (6 tools)
    │       └─> patientDatabase.ts
    │
    ├─> Workflows
    │   ├─> medicalRecords.ts
    │   ├─> patientIntake.ts
    │   └─> indexworkflow.ts
    │
    ├─> Database
    │   └─> patientDatabase.ts
    │       ├─> PapaParse (CSV)
    │       └─> fs/path (File I/O)
    │
    └─> Config
        ├─> Ollama (LLM)
        ├─> Logging (Pino)
        └─> Environment (.env)
```

---

## 🔐 Security Architecture

```
┌─────────────────────────────────────────────────────┐
│         User Authentication Layer                   │
│  (Role: nurse, doctor, specialist)                  │
└────────────────┬────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────┐
│      Authorization Validation                       │
│  - Check user role against action type              │
│  - Determine if approval needed                     │
│  - Set approval requirements                        │
└────────────────┬────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────┐
│    Data Access Control                              │
│  - Limit records visible to user's patients        │
│  - Restrict sensitive actions                       │
│  - Require supervisor approval for updates          │
└────────────────┬────────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────────┐
│      Audit Logging                                  │
│  - Who accessed what, when, and why                │
│  - Track all changes                                │
│  - Store encrypted in database                      │
└─────────────────────────────────────────────────────┘
```

---

## 📊 Data Model

```
Patient {
  id: string
  firstName: string
  lastName: string
  gender: string
  birthDate: string
  ssn: string
  address: string
  ...
}

Condition {
  patientId: string
  code: string
  description: string
  startDate: string
  endDate?: string (null = ongoing)
  encounter: string
}

Medication {
  patientId: string
  code: string
  description: string
  startDate: string
  endDate?: string (null = ongoing)
  dosage: string
  totalCost: number
  reason: string
}

Allergy {
  patientId: string
  code: string
  description: string
  startDate: string
  endDate?: string (null = ongoing)
  severity?: string
}

AuditLog {
  timestamp: string
  patientId: string
  userId: string
  userRole: string
  action: string
  reason: string
  approved: boolean
  approvedBy?: string
}
```

---

## 🚀 Deployment Architecture (Future)

```
┌────────────────────────────────────────────────────────┐
│               Load Balancer / API Gateway              │
└─────────────────┬──────────────────────────────────────┘
                  │
        ┌─────────┼─────────┐
        │         │         │
        ▼         ▼         ▼
    ┌──────┐ ┌──────┐ ┌──────┐
    │Agent │ │Agent │ │Agent │  (Multiple Instances)
    │Pod 1 │ │Pod 2 │ │Pod 3 │
    └─┬────┘ └──┬───┘ └───┬──┘
      │         │         │
      └─────────┼─────────┘
                │
                ▼
    ┌─────────────────────────────┐
    │   Shared Resources          │
    │ - SQLite Memory DB          │
    │ - Redis Cache               │
    │ - Patient CSV Data          │
    └─────────────────────────────┘
```

---

## 📈 Performance Considerations

**Current**:
- CSV loading: ~50ms untuk 20 patients
- Search query: ~10ms
- Tool execution: ~100ms
- Full monitoring: ~300ms

**Optimizations**:
- In-memory caching setelah CSV load
- Indexed search untuk patient lookup
- Lazy loading untuk condition/medication history
- Connection pooling untuk database

**Scalability**:
- Multi-instance deployment dengan shared storage
- Database migration ke PostgreSQL untuk 1000+ patients
- Caching layer (Redis) untuk frequent queries
- Message queue untuk async operations

---

## 🔗 Integration Points

```
┌──────────────────────────────────────────────────┐
│         DARSI Nurse Agent                        │
└──────────────┬───────────────────────────────────┘
               │
    ┌──────────┼──────────┬────────────┐
    │          │          │            │
    ▼          ▼          ▼            ▼
  EHR       Database   Auth System   Notification
  System    (DB)       (LDAP/AD)     Service
    │          │          │            │
  (REST)   (JDBC/ORM) (OAuth)      (Webhook)
```

---

Diagram ini menunjukkan bagaimana semua komponen bekerja bersama untuk menyediakan patient monitoring dan medical records management yang aman dan efisien! 🏥✨
