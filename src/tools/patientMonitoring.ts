import { createTool } from "@voltagent/core";
import { z } from "zod";
import { patientDB } from "../services/patientDatabase";
import { setLastPatientId, getLastPatientId } from "../services/sessionStore";

/**
 * Tool untuk search pasien berdasarkan nama
 */
export const searchPatientTool = createTool({
  name: "searchPatient",
  description:
    "Search for a patient by their name (first or last name). Returns list of matching patients.",
  parameters: z.object({
    name: z.string().describe("The patient's first or last name to search for"),
  }),
  execute: async ({ name }) => {
    const results = patientDB.searchPatientByName(name);

    // If exactly one match, store it as the last selected patient in session
    if (results.length === 1) {
      setLastPatientId(results[0].Id);
    }

    if (results.length === 0) {
      return {
        success: false,
        message: `No patients found matching "${name}"`,
        patients: [],
      };
    }

    return {
      success: true,
      message: `Found ${results.length} patient(s)`,
      patients: results.map((p) => ({
        id: p.Id,
        fullName: `${p.PREFIX || ""} ${p.FIRST} ${p.LAST}`.trim(),
        gender: p.GENDER,
        birthDate: p.BIRTHDATE,
        race: p.RACE,
        ethnicity: p.ETHNICITY,
        address: `${p.ADDRESS}, ${p.CITY}, ${p.STATE} ${p.ZIP || ""}`,
      })),
    };
  },
});

/**
 * Tool untuk melihat ringkasan kesehatan pasien
 */
export const getPatientHealthSummaryTool = createTool({
  name: "getPatientHealthSummary",
  description:
    "Get a health summary for a specific patient including active conditions, medications, and allergies",
  parameters: z.object({
    patientId: z.string().optional().describe("The unique patient ID"),
    ssn: z.string().optional().describe("Optional SSN to identify the patient"),
  }),
  execute: async ({ patientId, ssn }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) {
      return { success: false, message: `Patient not found` };
    }
    const record = patientDB.getCompletePatientRecord(id);

    if (!record) {
      return {
        success: false,
        message: `Patient with ID ${patientId} not found`,
      };
    }

    const patient = record.patient;
    const age = calculateAge(patient.BIRTHDATE);

    return {
      success: true,
      patient: {
        id: patient.Id,
        fullName: `${patient.PREFIX || ""} ${patient.FIRST} ${patient.LAST}`.trim(),
        age,
        gender: patient.GENDER,
        birthDate: patient.BIRTHDATE,
        status: patient.DEATHDATE ? "Deceased" : "Active",
      },
      activeConditions: record.activeConditions.map((c) => ({
        code: c.CODE,
        description: c.DESCRIPTION,
        startDate: c.START,
      })),
      activeMedications: record.activeMedications.map((m) => ({
        code: m.CODE,
        description: m.DESCRIPTION,
        startDate: m.START,
        totalCost: m.TOTALCOST,
      })),
      allergies: record.allergies.map((a) => ({
        code: a.CODE,
        description: a.DESCRIPTION,
        startDate: a.START,
      })),
      summary: {
        totalActiveConditions: record.activeConditions.length,
        totalActiveMedications: record.activeMedications.length,
        totalAllergies: record.allergies.length,
        riskFactors: identifyRiskFactors(
          record.activeConditions,
          record.allergies
        ),
      },
    };
  },
});

/**
 * Tool untuk mengambil pasien berdasarkan SSN
 */
export const getPatientBySSNTool = createTool({
  name: "getPatientBySSN",
  description: "Lookup a patient by their SSN (accepts formatted or unformatted SSN)",
  parameters: z.object({
    ssn: z.string().describe("The patient's SSN"),
  }),
  execute: async ({ ssn }) => {
    const patient = patientDB.getPatientBySSN(ssn);

    if (!patient) {
      return {
        success: false,
        message: `Patient with SSN ${ssn} not found`,
      };
    }

    // store as last selected
    setLastPatientId(patient.Id);

    return {
      success: true,
      patient: {
        id: patient.Id,
        fullName: `${patient.PREFIX || ""} ${patient.FIRST} ${patient.LAST}`.trim(),
        gender: patient.GENDER,
        birthDate: patient.BIRTHDATE,
        ssn: patient.SSN,
        address: `${patient.ADDRESS}, ${patient.CITY}, ${patient.STATE} ${patient.ZIP || ""}`,
      },
    };
  },
});

/**
 * Tool to propose or commit adding an allergy to a patient.
 * If `confirm` is false or omitted, returns a proposal payload for nurse confirmation.
 * If `confirm` is true, commits the change to CSV and audit log.
 */
export const addPatientAllergyTool = createTool({
  name: "addPatientAllergy",
  description: "Propose or add an allergy for a patient. Provide patientId or ssn. Use confirm=true to commit.",
  parameters: z.object({
    patientId: z.string().optional(),
    ssn: z.string().optional(),
    description: z.string().describe("Allergy description"),
    code: z.string().optional(),
    severity: z.string().optional(),
    confirm: z.boolean().optional(),
  }),
  execute: async ({ patientId, ssn, description, code, severity, confirm }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) return { success: false, message: "Patient not found" };

    const proposal = {
      patientId: id,
      description,
      code: code || "",
      severity: severity || "unknown",
    };

    if (!confirm) {
      return { success: true, proposal, message: "Please confirm to commit this allergy" };
    }

    const item = patientDB.addAllergy(id, { DESCRIPTION: description, CODE: code || "" });
    // record severity in audit log
    patientDB.logAudit({ action: "confirmAddAllergy", patientId: id, severity });
    setLastPatientId(id);
    return { success: true, message: "Allergy added", allergy: item };
  },
});

/**
 * Tool to propose or commit adding a condition to a patient.
 */
export const addPatientConditionTool = createTool({
  name: "addPatientCondition",
  description: "Propose or add a condition for a patient. Use confirm=true to commit.",
  parameters: z.object({
    patientId: z.string().optional(),
    ssn: z.string().optional(),
    description: z.string().describe("Condition description"),
    code: z.string().optional(),
    startDate: z.string().optional(),
    confirm: z.boolean().optional(),
  }),
  execute: async ({ patientId, ssn, description, code, startDate, confirm }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) return { success: false, message: "Patient not found" };

    const proposal = { patientId: id, description, code: code || "", startDate: startDate || new Date().toISOString() };
    if (!confirm) return { success: true, proposal, message: "Please confirm to commit this condition" };

    const item = patientDB.addCondition(id, { DESCRIPTION: description, CODE: code || "", START: startDate });
    setLastPatientId(id);
    return { success: true, message: "Condition added", condition: item };
  },
});

/**
 * Tool to propose or commit adding or discontinuing a medication.
 */
export const managePatientMedicationTool = createTool({
  name: "managePatientMedication",
  description: "Propose or commit adding/discontinuing a medication. Use action='add' or 'discontinue' and confirm=true to commit.",
  parameters: z.object({
    patientId: z.string().optional(),
    ssn: z.string().optional(),
    action: z.enum(["add", "discontinue"]),
    code: z.string().optional(),
    description: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    reason: z.string().optional(),
    confirm: z.boolean().optional(),
  }),
  execute: async ({ patientId, ssn, action, code, description, startDate, endDate, reason, confirm }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) return { success: false, message: "Patient not found" };

    if (action === "add") {
      const proposal = { patientId: id, code: code || "", description: description || "", startDate: startDate || new Date().toISOString() };
      if (!confirm) return { success: true, proposal, message: "Please confirm to add this medication" };
      const item = patientDB.addMedication(id, { CODE: code || "", DESCRIPTION: description || "", START: startDate });
      setLastPatientId(id);
      return { success: true, message: "Medication added", medication: item };
    }

    // discontinue
    const proposal = { patientId: id, code: code || "", endDate: endDate || new Date().toISOString(), reason: reason || "" };
    if (!confirm) return { success: true, proposal, message: "Please confirm to discontinue this medication" };
    const updated = patientDB.discontinueMedication(id, { code, startDate, endDate, reason });
    if (!updated) return { success: false, message: "Medication to discontinue not found" };
    setLastPatientId(id);
    return { success: true, message: "Medication discontinued", medication: updated };
  },
});

/**
 * Tool untuk melihat riwayat kondisi pasien
 */
export const getPatientConditionHistoryTool = createTool({
  name: "getPatientConditionHistory",
  description: "Get the complete condition history for a patient",
  parameters: z.object({
    patientId: z.string().optional().describe("The unique patient ID"),
    ssn: z.string().optional().describe("Optional SSN to identify the patient"),
  }),
  execute: async ({ patientId, ssn }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      // fallback to session last patient
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) {
      return { success: false, message: `Patient not found` };
    }
    const patient = patientDB.getPatient(id);
    if (!patient) {
      return {
        success: false,
        message: `Patient with ID ${patientId} not found`,
      };
    }

    const conditions = patientDB.getPatientConditions(id!);

    if (conditions.length === 0) {
      return {
        success: true,
        message: "No condition history found for this patient",
        conditions: [],
      };
    }

    return {
      success: true,
      patientName: `${patient.FIRST} ${patient.LAST}`,
      totalConditions: conditions.length,
      conditions: conditions
        .map((c) => ({
          code: c.CODE,
          description: c.DESCRIPTION,
          startDate: c.START,
          endDate: c.STOP || "Ongoing",
          status: c.STOP ? "Resolved" : "Active",
          duration: calculateDuration(c.START, c.STOP),
        }))
        .sort(
          (a, b) =>
            new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
        ),
    };
  },
});

/**
 * Tool untuk melihat medication history pasien
 */
export const getPatientMedicationHistoryTool = createTool({
  name: "getPatientMedicationHistory",
  description: "Get the medication history for a patient",
  parameters: z.object({
    patientId: z.string().optional().describe("The unique patient ID"),
    ssn: z.string().optional().describe("Optional SSN to identify the patient"),
  }),
  execute: async ({ patientId, ssn }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) {
      return { success: false, message: `Patient not found` };
    }
    const patient = patientDB.getPatient(id);
    if (!patient) {
      return {
        success: false,
        message: `Patient with ID ${patientId} not found`,
      };
    }

    const medications = patientDB.getPatientMedications(id!);

    if (medications.length === 0) {
      return {
        success: true,
        message: "No medication history found for this patient",
        medications: [],
      };
    }

    return {
      success: true,
      patientName: `${patient.FIRST} ${patient.LAST}`,
      totalMedications: medications.length,
      medications: medications
        .map((m) => ({
          code: m.CODE,
          description: m.DESCRIPTION,
          startDate: m.START,
          endDate: m.STOP || "Ongoing",
          status: m.STOP ? "Discontinued" : "Active",
          baseCost: m.BASE_COST,
          totalCost: m.TOTALCOST,
          dispenses: m.DISPENSES,
          reason: m.REASONDESCRIPTION || "Not specified",
        }))
        .sort(
          (a, b) =>
            new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
        ),
    };
  },
});

/**
 * Tool untuk melihat SEMUA riwayat medication pasien (aktif + discontinued)
 */
export const getCompletePatientMedicationHistoryTool = createTool({
  name: "getCompletePatientMedicationHistory",
  description:
    "Get the COMPLETE medication history for a patient including both active and discontinued medications. Use this to see the full medication timeline.",
  parameters: z.object({
    patientId: z.string().optional().describe("The unique patient ID"),
    ssn: z.string().optional().describe("Optional SSN to identify the patient"),
  }),
  execute: async ({ patientId, ssn }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) {
      return { success: false, message: `Patient not found` };
    }
    const patient = patientDB.getPatient(id);
    if (!patient) {
      return {
        success: false,
        message: `Patient with ID ${id} not found`,
      };
    }

    const allMedications = patientDB.getPatientMedications(id);

    if (allMedications.length === 0) {
      return {
        success: true,
        message: "No medication history found for this patient",
        medications: [],
        summary: {
          total: 0,
          active: 0,
          discontinued: 0,
        },
      };
    }

    // Separate active and discontinued
    const active = allMedications.filter((m) => !m.STOP);
    const discontinued = allMedications.filter((m) => m.STOP);

    return {
      success: true,
      patientName: `${patient.FIRST} ${patient.LAST}`,
      summary: {
        total: allMedications.length,
        active: active.length,
        discontinued: discontinued.length,
      },
      activeMedications: active
        .map((m) => ({
          code: m.CODE,
          description: m.DESCRIPTION,
          startDate: m.START,
          endDate: "Ongoing",
          status: "Active",
          baseCost: m.BASE_COST,
          totalCost: m.TOTALCOST,
          dispenses: m.DISPENSES,
          reason: m.REASONDESCRIPTION || "Not specified",
        }))
        .sort(
          (a, b) =>
            new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
        ),
      discontinuedMedications: discontinued
        .map((m) => ({
          code: m.CODE,
          description: m.DESCRIPTION,
          startDate: m.START,
          endDate: m.STOP,
          status: "Discontinued",
          duration: calculateDuration(m.START, m.STOP),
          baseCost: m.BASE_COST,
          totalCost: m.TOTALCOST,
          dispenses: m.DISPENSES,
          reason: m.REASONDESCRIPTION || "Not specified",
        }))
        .sort(
          (a, b) =>
            new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
        ),
    };
  },
});

/**
 * Tool untuk melihat alergi pasien
 */
export const getPatientAllergiesTool = createTool({
  name: "getPatientAllergies",
  description:
    "Get all allergies for a patient. IMPORTANT: Always check this before recommending medications!",
  parameters: z.object({
    patientId: z.string().describe("The unique patient ID"),
  }),
  execute: async ({ patientId }) => {
    const patient = patientDB.getPatient(patientId);
    if (!patient) {
      return {
        success: false,
        message: `Patient with ID ${patientId} not found`,
      };
    }

    const allergies = patientDB.getPatientAllergies(patientId);

    if (allergies.length === 0) {
      return {
        success: true,
        message: "No allergies recorded for this patient",
        allergies: [],
        hasAllergies: false,
      };
    }

    return {
      success: true,
      patientName: `${patient.FIRST} ${patient.LAST}`,
      hasAllergies: true,
      totalAllergies: allergies.length,
      allergies: allergies.map((a) => ({
        code: a.CODE,
        description: a.DESCRIPTION,
        startDate: a.START,
        severity: "Unknown", // Could be enhanced with more data
      })),
      warning:
        "⚠️ CRITICAL: Verify patient allergies before prescribing medications!",
    };
  },
});

/**
 * Tool untuk monitoring vital signs dan status pasien saat ini
 */
export const monitorPatientStatusTool = createTool({
  name: "monitorPatientStatus",
  description:
    "Monitor current patient status including active conditions and medications. Use this for real-time patient monitoring.",
  parameters: z.object({
    patientId: z.string().optional().describe("The unique patient ID"),
    ssn: z.string().optional().describe("Optional SSN to identify the patient"),
  }),
  execute: async ({ patientId, ssn }) => {
    let id = patientId || null;
    if (!id && ssn) {
      const p = patientDB.getPatientBySSN(ssn);
      if (p) id = p.Id;
    }
    if (!id) {
      const last = getLastPatientId();
      if (last) id = last;
    }
    if (!id) {
      return { success: false, message: `Patient not found` };
    }
    const record = patientDB.getCompletePatientRecord(id);

    if (!record) {
      return {
        success: false,
        message: `Patient with ID ${patientId} not found`,
      };
    }

    const patient = record.patient;
    const age = calculateAge(patient.BIRTHDATE);

    const statusReport = {
      success: true,
      timestamp: new Date().toISOString(),
      patient: {
        id: patient.Id,
        fullName: `${patient.FIRST} ${patient.LAST}`,
        age,
        gender: patient.GENDER,
      },
      monitoring: {
        overallStatus: calculateOverallStatus(record),
        activeConditionsCount: record.activeConditions.length,
        activeMedicationsCount: record.activeMedications.length,
        allergiesCount: record.allergies.length,
        riskLevel: assessRiskLevel(record),
      },
      activeConditions: record.activeConditions.slice(0, 5).map((c) => ({
        description: c.DESCRIPTION,
        since: c.START,
      })),
      activeMedications: record.activeMedications.slice(0, 5).map((m) => ({
        description: m.DESCRIPTION,
        since: m.START,
      })),
      criticalAllergies: record.allergies.filter((a) =>
        ["latex", "penicillin", "shellfish", "peanut"].some((keyword) =>
          a.DESCRIPTION.toLowerCase().includes(keyword)
        )
      ),
      recommendedActions: generateRecommendedActions(record),
    };

    return statusReport;
  },
});

// ============================================================================
// Helper Functions
// ============================================================================

function calculateAge(birthDate: string): number {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birth.getDate())
  ) {
    age--;
  }
  return age;
}

function calculateDuration(startDate: string, endDate?: string): string {
  const start = new Date(startDate);
  const end = endDate ? new Date(endDate) : new Date();
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 30) return `${diffDays} days`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months`;
  return `${Math.floor(diffDays / 365)} years`;
}

function identifyRiskFactors(conditions: any[], allergies: any[]): string[] {
  const riskFactors: string[] = [];

  // Check for serious conditions
  const seriousConditions = [
    "hypertension",
    "diabetes",
    "obesity",
    "pregnancy",
    "miscarriage",
    "fracture",
    "cystitis",
  ];
  conditions.forEach((c) => {
    if (
      seriousConditions.some((keyword) =>
        c.DESCRIPTION.toLowerCase().includes(keyword)
      )
    ) {
      riskFactors.push(`Active: ${c.DESCRIPTION}`);
    }
  });

  // Check for critical allergies
  const criticalAllergies = [
    "latex",
    "penicillin",
    "shellfish",
    "peanut",
    "dairy",
  ];
  allergies.forEach((a) => {
    if (
      criticalAllergies.some((keyword) =>
        a.DESCRIPTION.toLowerCase().includes(keyword)
      )
    ) {
      riskFactors.push(`Allergy: ${a.DESCRIPTION}`);
    }
  });

  return riskFactors.length > 0 ? riskFactors : ["None identified"];
}

function calculateOverallStatus(record: any): string {
  if (record.activeConditions.length > 5) return "Critical";
  if (record.activeConditions.length > 2) return "High";
  if (record.activeConditions.length > 0) return "Moderate";
  return "Stable";
}

function assessRiskLevel(record: any): "Critical" | "High" | "Moderate" | "Low" {
  const conditionCount = record.activeConditions.length;
  const medicationCount = record.activeMedications.length;
  const allergyCount = record.allergies.length;

  const riskScore = conditionCount * 3 + medicationCount + allergyCount * 2;

  if (riskScore > 20) return "Critical";
  if (riskScore > 10) return "High";
  if (riskScore > 5) return "Moderate";
  return "Low";
}

function generateRecommendedActions(record: any): string[] {
  const actions: string[] = [];

  if (record.activeConditions.length > 5) {
    actions.push("Schedule comprehensive medical review");
  }

  if (record.allergies.length > 0) {
    actions.push("Verify allergies before any medication prescription");
  }

  if (
    record.activeConditions.some((c: any) =>
      c.DESCRIPTION.toLowerCase().includes("pregnancy")
    )
  ) {
    actions.push("Schedule prenatal checkup");
  }

  if (record.activeMedications.length > 8) {
    actions.push("Review medication interactions");
  }

  if (actions.length === 0) {
    actions.push("Continue routine monitoring");
  }

  return actions;
}
