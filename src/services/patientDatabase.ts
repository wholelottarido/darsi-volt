import fs from "fs";
import path from "path";
import Papa from "papaparse";
import { v4 as uuidv4 } from "uuid";

// Normalize names for comparison: remove diacritics, punctuation, collapse spaces, lowercase
function normalizeName(s: string): string {
  if (!s) return "";
  // NFD separates base characters from diacritics; remove combining marks (\p{M})
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Simple Levenshtein distance for fuzzy matching
function levenshtein(a: string, b: string): number {
  const al = a.length;
  const bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;
  const v0 = new Array(bl + 1).fill(0);
  const v1 = new Array(bl + 1).fill(0);
  for (let j = 0; j <= bl; j++) v0[j] = j;
  for (let i = 0; i < al; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < bl; j++) {
      const cost = a[i] === b[j] ? 0 : 1;
      v1[j + 1] = Math.min(
        v1[j] + 1,
        v0[j + 1] + 1,
        v0[j] + cost
      );
    }
    for (let j = 0; j <= bl; j++) v0[j] = v1[j];
  }
  return v1[bl];
}


export interface Patient {
  Id: string;
  BIRTHDATE: string;
  DEATHDATE?: string;
  SSN: string;
  DRIVERS?: string;
  PASSPORT?: string;
  PREFIX?: string;
  FIRST: string;
  LAST: string;
  SUFFIX?: string;
  MAIDEN?: string;
  MARITAL?: string;
  RACE: string;
  ETHNICITY: string;
  GENDER: string;
  BIRTHPLACE: string;
  ADDRESS: string;
  CITY: string;
  STATE: string;
  COUNTY: string;
  ZIP?: string;
  LAT: string;
  LON: string;
  HEALTHCARE_EXPENSES: string;
  HEALTHCARE_COVERAGE: string;
}

export interface Condition {
  START: string;
  STOP?: string;
  PATIENT: string;
  ENCOUNTER: string;
  CODE: string;
  DESCRIPTION: string;
}

export interface Medication {
  START: string;
  STOP?: string;
  PATIENT: string;
  PAYER: string;
  ENCOUNTER: string;
  CODE: string;
  DESCRIPTION: string;
  BASE_COST: string;
  PAYER_COVERAGE: string;
  DISPENSES: string;
  TOTALCOST: string;
  REASONCODE?: string;
  REASONDESCRIPTION?: string;
}

export interface Allergy {
  START: string;
  STOP?: string;
  PATIENT: string;
  ENCOUNTER: string;
  CODE: string;
  DESCRIPTION: string;
}

class PatientDatabase {
  private patients: Map<string, Patient> = new Map();
  private normalizedNames: Map<string, string> = new Map();
  private ssnIndex: Map<string, string> = new Map();
  private conditions: Condition[] = [];
  private medications: Medication[] = [];
  private allergies: Allergy[] = [];
  private dataDir: string;

  constructor(dataDir: string = "./data") {
    this.dataDir = dataDir;
  }

  async loadData(): Promise<void> {
    try {
      // Load patients
      const patientsData = fs.readFileSync(
        path.join(this.dataDir, "patients.csv"),
        "utf-8"
      );
      const parsedPatients = Papa.parse<Patient>(patientsData, {
        header: true,
        skipEmptyLines: true,
      });
      parsedPatients.data.forEach((patient) => {
        if (patient.Id) {
          this.patients.set(patient.Id, patient);
          // store a pre-normalized full name for quick, diacritic-insensitive searches
          const full = `${patient.FIRST || ""} ${patient.LAST || ""}`;
          this.normalizedNames.set(patient.Id, normalizeName(full));
          // index by normalized SSN (digits-only) if present
          if (patient.SSN) {
            const normalizedSSN = (patient.SSN || "").replace(/\D/g, "");
            if (normalizedSSN) this.ssnIndex.set(normalizedSSN, patient.Id);
          }
        }
      });

      // Load conditions
      const conditionsData = fs.readFileSync(
        path.join(this.dataDir, "conditions.csv"),
        "utf-8"
      );
      const parsedConditions = Papa.parse<Condition>(conditionsData, {
        header: true,
        skipEmptyLines: true,
      });
      this.conditions = parsedConditions.data.filter((c) => c.PATIENT);

      // Load medications
      const medicationsData = fs.readFileSync(
        path.join(this.dataDir, "medications.csv"),
        "utf-8"
      );
      const parsedMeds = Papa.parse<Medication>(medicationsData, {
        header: true,
        skipEmptyLines: true,
      });
      this.medications = parsedMeds.data.filter((m) => m.PATIENT);

      // Load allergies
      const allergiesData = fs.readFileSync(
        path.join(this.dataDir, "allergies.csv"),
        "utf-8"
      );
      const parsedAllergies = Papa.parse<Allergy>(allergiesData, {
        header: true,
        skipEmptyLines: true,
      });
      this.allergies = parsedAllergies.data.filter((a) => a.PATIENT);

      console.log(
        `Loaded ${this.patients.size} patients, ${this.conditions.length} conditions, ${this.medications.length} medications, ${this.allergies.length} allergies`
      );
    } catch (error) {
      console.error("Error loading data:", error);
      throw error;
    }
  }

  // --- Persistence helpers ---
  private writeCsv(fileName: string, data: any[]) {
    try {
      const filePath = path.join(this.dataDir, fileName);
      const csv = Papa.unparse(data);
      fs.writeFileSync(filePath, csv, "utf-8");
    } catch (err) {
      console.error("Error writing CSV", fileName, err);
      throw err;
    }
  }

  private appendAudit(entry: Record<string, any>) {
    try {
      const dir = path.join(process.cwd(), ".voltagent");
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, "audit.log");
      const record = { timestamp: new Date().toISOString(), ...entry };
      fs.appendFileSync(file, JSON.stringify(record) + "\n", "utf-8");
    } catch (err) {
      console.error("Failed to write audit log", err);
    }
  }

  // Expose audit logging for external callers (tools) when needed
  public logAudit(entry: Record<string, any>) {
    this.appendAudit(entry);
  }

  // Get patient basic info
  getPatient(patientId: string): Patient | null {
    return this.patients.get(patientId) || null;
  }

  // Get all patients (for list)
  getAllPatients(): Patient[] {
    return Array.from(this.patients.values());
  }

  // Search patient by name
  searchPatientByName(name: string): Patient[] {
    if (!name || !name.trim()) return [];
    const q = normalizeName(name);
    const tokens = q.split(" ").filter(Boolean);

    return Array.from(this.patients.entries())
      .filter(([id]) => {
        const normalized = this.normalizedNames.get(id) || "";
        // require that every token in the query exists somewhere in the normalized full name
        return tokens.every((t) => normalized.includes(t));
      })
      .map(([id]) => this.patients.get(id)!)
      .filter(Boolean);
  }

  // Enhanced search with fuzzy fallback
  searchPatientByNameFuzzy(name: string, maxResults = 10): Patient[] {
    const exact = this.searchPatientByName(name);
    if (exact.length > 0) return exact;

    const q = normalizeName(name);
    if (!q) return [];

    // Score each patient by best of: full-name distance, per-token distance
    const scores: Array<{ id: string; score: number }> = [];
    for (const [id, patient] of this.patients.entries()) {
      const normalized = this.normalizedNames.get(id) || "";
      // full-name distance (lower is better)
      const fullDist = levenshtein(q, normalized);

      // token-wise minimal distance
      const qTokens = q.split(" ").filter(Boolean);
      let tokenDist = 0;
      for (const qt of qTokens) {
        // find minimal distance against any word in normalized name
        const nameWords = normalized.split(" ").filter(Boolean);
        let best = Infinity;
        for (const w of nameWords) {
          const d = levenshtein(qt, w);
          if (d < best) best = d;
          if (best === 0) break;
        }
        tokenDist += best === Infinity ? qt.length : best;
      }

      // combine distances into score (lower better). Normalize by length
      const score = fullDist + Math.floor(tokenDist / Math.max(1, qTokens.length));
      scores.push({ id, score });
    }

    scores.sort((a, b) => a.score - b.score);
    // choose a threshold relative to query length
    const threshold = Math.max(2, Math.floor(q.length * 0.4));
    const filtered = scores.filter((s) => s.score <= threshold).slice(0, maxResults);
    return filtered.map((s) => this.patients.get(s.id)!).filter(Boolean);
  }

  // Get patient conditions
  getPatientConditions(patientId: string): Condition[] {
    return this.conditions.filter((c) => c.PATIENT === patientId);
  }

  // Get active conditions (no STOP date)
  getActiveConditions(patientId: string): Condition[] {
    return this.getPatientConditions(patientId).filter((c) => !c.STOP);
  }

  // Get patient medications
  getPatientMedications(patientId: string): Medication[] {
    return this.medications.filter((m) => m.PATIENT === patientId);
  }

  // Get active medications (no STOP date)
  getActiveMedications(patientId: string): Medication[] {
    return this.getPatientMedications(patientId).filter((m) => !m.STOP);
  }

  // Get patient allergies
  getPatientAllergies(patientId: string): Allergy[] {
    return this.allergies.filter((a) => a.PATIENT === patientId);
  }

  // Get complete patient record
  getCompletePatientRecord(patientId: string) {
    const patient = this.getPatient(patientId);
    if (!patient) return null;

    return {
      patient,
      activeConditions: this.getActiveConditions(patientId),
      activeMedications: this.getActiveMedications(patientId),
      allergies: this.getPatientAllergies(patientId),
      allConditions: this.getPatientConditions(patientId),
      allMedications: this.getPatientMedications(patientId),
    };
  }

  // --- Write methods (add/update) ---
  addAllergy(patientId: string, allergy: Partial<Allergy> & { DESCRIPTION: string }) {
    const now = new Date().toISOString();
    const item: Allergy = {
      START: allergy.START || now,
      STOP: allergy.STOP || "",
      PATIENT: patientId,
      ENCOUNTER: allergy.ENCOUNTER || uuidv4(),
      CODE: allergy.CODE || "",
      DESCRIPTION: allergy.DESCRIPTION,
    };
    this.allergies.push(item);
    this.appendAudit({ action: "addAllergy", patientId, item });
    // persist
    this.writeCsv("allergies.csv", this.allergies as any);
    return item;
  }

  addCondition(patientId: string, condition: Partial<Condition> & { DESCRIPTION: string }) {
    const now = new Date().toISOString();
    const item: Condition = {
      START: condition.START || now,
      STOP: condition.STOP || "",
      PATIENT: patientId,
      ENCOUNTER: condition.ENCOUNTER || uuidv4(),
      CODE: condition.CODE || "",
      DESCRIPTION: condition.DESCRIPTION,
    };
    this.conditions.push(item);
    this.appendAudit({ action: "addCondition", patientId, item });
    this.writeCsv("conditions.csv", this.conditions as any);
    return item;
  }

  addMedication(patientId: string, medication: Partial<Medication> & { DESCRIPTION: string; START?: string }) {
    const now = new Date().toISOString();
    const item: Medication = {
      START: medication.START || now,
      STOP: medication.STOP || "",
      PATIENT: patientId,
      PAYER: medication.PAYER || "",
      ENCOUNTER: medication.ENCOUNTER || uuidv4(),
      CODE: medication.CODE || "",
      DESCRIPTION: medication.DESCRIPTION,
      BASE_COST: medication.BASE_COST || "0",
      PAYER_COVERAGE: medication.PAYER_COVERAGE || "",
      DISPENSES: medication.DISPENSES || "1",
      TOTALCOST: medication.TOTALCOST || "0",
      REASONCODE: medication.REASONCODE || "",
      REASONDESCRIPTION: medication.REASONDESCRIPTION || "",
    };
    this.medications.push(item);
    this.appendAudit({ action: "addMedication", patientId, item });
    this.writeCsv("medications.csv", this.medications as any);
    return item;
  }

  discontinueMedication(patientId: string, opts: { code?: string; startDate?: string; endDate?: string; reason?: string }) {
    const meds = this.medications.filter((m) => m.PATIENT === patientId);
    let found: Medication | null = null;
    if (opts.startDate) {
      found = meds.find((m) => m.START === opts.startDate && (!opts.code || m.CODE === opts.code)) || null;
    }
    if (!found && opts.code) {
      // pick most recent matching code
      const matches = meds.filter((m) => m.CODE === opts.code).sort((a, b) => new Date(b.START).getTime() - new Date(a.START).getTime());
      found = matches[0] || null;
    }
    if (!found) return null;
    found.STOP = opts.endDate || new Date().toISOString();
    if (opts.reason) {
      found.REASONDESCRIPTION = opts.reason;
    }
    this.appendAudit({ action: "discontinueMedication", patientId, updated: found });
    this.writeCsv("medications.csv", this.medications as any);
    return found;
  }

  // Get patient by SSN (accepts formatted or unformatted SSN)
  getPatientBySSN(ssn: string): Patient | null {
    if (!ssn) return null;
    const normalized = ssn.replace(/\D/g, "");
    if (!normalized) return null;
    const id = this.ssnIndex.get(normalized);
    if (!id) return null;
    return this.getPatient(id);
  }

  // Resolve a provided identifier which may be a patient Id or an SSN (formatted/unformatted)
  resolvePatientId(identifier: string): string | null {
    if (!identifier) return null;
    // If exact patient Id exists
    if (this.patients.has(identifier)) return identifier;

    // Try SSN (digits only)
    const digits = identifier.replace(/\D/g, "");
    if (digits) {
      const id = this.ssnIndex.get(digits);
      if (id) return id;
    }

    return null;
  }
}

export const patientDB = new PatientDatabase("./data");
