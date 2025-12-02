import { createWorkflowChain } from "@voltagent/core";
import { z } from "zod";
import { patientDB } from "../services/patientDatabase";

/**
 * Medical Records Workflow
 * - Proses untuk mengakses, meninjau, dan memperbarui rekam medis pasien
 * - Mendukung approval dari perawat/dokter
 * - Tracking perubahan rekam medis
 */
export const medicalRecordsWorkflow = createWorkflowChain({
  id: "medical-records",
  name: "Medical Records Management",
  purpose: "Access and manage patient medical records with proper approval",

  input: z.object({
    patientId: z.string().describe("Patient ID"),
    action: z
      .enum(["view", "update", "add-condition", "add-medication"])
      .describe("Action to perform"),
    reason: z.string().describe("Reason for accessing/updating records"),
    userId: z.string().describe("ID of the healthcare provider"),
    userRole: z.enum(["nurse", "doctor", "specialist"]).describe("Role of user"),
    // Optional fields for updates
    newData: z.record(z.string(), z.any()).optional().describe("New data for update actions"),
  }),
  result: z.object({
    success: z.boolean(),
    recordId: z.string(),
    action: z.string(),
    timestamp: z.string(),
    approvedBy: z.string().optional(),
    message: z.string(),
  }),
})
  // Step 1: Validate access and check permissions
  .andThen({
    id: "validate-access",
    resumeSchema: z.object({
      approved: z.boolean(),
      approverRole: z.string(),
      notes: z.string().optional(),
    }),
    execute: async ({ data, suspend, resumeData }) => {
      // If resuming with approval decision
      if (resumeData) {
        return {
          ...data,
          accessApproved: resumeData.approved,
          approvedBy: resumeData.approverRole,
          approvalNotes: resumeData.notes,
        };
      }

      // Check patient exists
      const patient = patientDB.getPatient(data.patientId);
      if (!patient) {
        throw new Error(`Patient ${data.patientId} not found`);
      }

      // For updates and sensitive actions, require supervisor approval
      if (["update", "add-medication"].includes(data.action)) {
        console.log(
          `Access to patient records requires approval from supervisor`
        );

        // Suspend for approval
        await suspend("Medical record access approval required", {
          patientId: data.patientId,
          patientName: `${patient.FIRST} ${patient.LAST}`,
          action: data.action,
          reason: data.reason,
          requestedBy: data.userId,
          userRole: data.userRole,
        });
      }

      // Auto-approve read-only actions for nurses/doctors
      return {
        ...data,
        accessApproved: true,
        approvedBy: "system",
      };
    },
  })

  // Step 2: Retrieve patient records
  .andThen({
    id: "retrieve-records",
    execute: async ({ data }) => {
      const record = patientDB.getCompletePatientRecord(data.patientId);

      if (!record) {
        throw new Error(`Could not retrieve records for patient ${data.patientId}`);
      }

      return {
        ...data,
        patientRecord: record,
        recordsRetrieved: true,
      };
    },
  })

  // Step 3: Log access in audit trail
  .andThen({
    id: "log-access",
    execute: async ({ data }) => {
      const auditEntry = {
        timestamp: new Date().toISOString(),
        patientId: data.patientId,
        userId: data.userId,
        userRole: data.userRole,
        action: data.action,
        reason: data.reason,
        approved: data.accessApproved,
        approvedBy: data.approvedBy,
      };

      console.log(
        `[AUDIT] Medical Record Access: ${JSON.stringify(auditEntry)}`
      );

      return {
        ...data,
        auditLogged: true,
        auditEntry,
      };
    },
  })

  // Step 4: Return formatted result
  .andThen({
    id: "format-result",
    execute: async ({ data }) => {
      const recordId = `REC-${data.patientId}-${Date.now()}`;

      let recordData: any = {
        patientId: data.patientId,
        accessTime: new Date().toISOString(),
      };

      if (data.action === "view") {
        recordData = {
          ...recordData,
          patient: {
            id: data.patientRecord.patient.Id,
            name: `${data.patientRecord.patient.FIRST} ${data.patientRecord.patient.LAST}`,
            gender: data.patientRecord.patient.GENDER,
            birthDate: data.patientRecord.patient.BIRTHDATE,
          },
          activeConditions: data.patientRecord.activeConditions,
          activeMedications: data.patientRecord.activeMedications,
          allergies: data.patientRecord.allergies,
          allConditions: data.patientRecord.allConditions,
          allMedications: data.patientRecord.allMedications,
        };
      } else if (data.action === "update" || data.action === "add-medication") {
        recordData = {
          ...recordData,
          newData: data.newData,
          status: "pending-save",
        };
      }

      return {
        success: data.accessApproved,
        recordId,
        action: data.action,
        timestamp: new Date().toISOString(),
        approvedBy: data.approvedBy,
        message: `${data.action} action completed for patient ${data.patientId}`,
        data: recordData,
      };
    },
  });

/**
 * Patient Intake Workflow
 * - Proses untuk mencatat kondisi dan informasi pasien baru
 * - Validation dan cross-check alergi
 */
export const patientIntakeWorkflow = createWorkflowChain({
  id: "patient-intake",
  name: "Patient Intake Process",
  purpose: "Process new patient intake with allergy screening and vital signs",

  input: z.object({
    patientId: z.string(),
    chiefComplaint: z.string().describe("Main reason for visit"),
    symptoms: z.array(z.string()).describe("List of symptoms"),
    vitalSigns: z.object({
      temperature: z.number().optional(),
      bloodPressure: z.string().optional(),
      heartRate: z.number().optional(),
      respiratoryRate: z.number().optional(),
    }),
    nurseName: z.string(),
  }),
  result: z.object({
    intakeId: z.string(),
    status: z.enum(["completed", "needs-review", "escalated"]),
    allergiesConfirmed: z.boolean(),
    riskLevel: z.enum(["low", "moderate", "high", "critical"]),
    nextSteps: z.array(z.string()),
  }),
})
  // Step 1: Verify patient and check allergies
  .andThen({
    id: "verify-patient-allergies",
    execute: async ({ data }) => {
      const patient = patientDB.getPatient(data.patientId);
      if (!patient) {
        throw new Error(`Patient ${data.patientId} not found`);
      }

      const allergies = patientDB.getPatientAllergies(data.patientId);
      const activeConditions = patientDB.getActiveConditions(data.patientId);

      return {
        ...data,
        patientName: `${patient.FIRST} ${patient.LAST}`,
        recordedAllergies: allergies,
        activeConditions,
        allergiesVerified: allergies.length > 0,
      };
    },
  })

  // Step 2: Assess vital signs and symptoms
  .andThen({
    id: "assess-condition",
    execute: async ({ data }) => {
      const riskLevel = assessIntakeRiskLevel(
        data.symptoms,
        data.vitalSigns,
        data.recordedAllergies,
        data.activeConditions
      );

      const concerns: string[] = [];

      // Check for critical symptoms
      if (
        data.symptoms.some((s) =>
          ["chest pain", "difficulty breathing", "severe"].some((keyword) =>
            s.toLowerCase().includes(keyword)
          )
        )
      ) {
        concerns.push("Critical symptoms detected");
      }

      // Check vital signs abnormalities
      if (data.vitalSigns.temperature && data.vitalSigns.temperature > 38.5) {
        concerns.push("High fever (>38.5°C)");
      }

      if (
        data.vitalSigns.heartRate &&
        (data.vitalSigns.heartRate > 100 || data.vitalSigns.heartRate < 60)
      ) {
        concerns.push("Abnormal heart rate");
      }

      return {
        ...data,
        riskLevel,
        clinicalConcerns: concerns,
        needsReview: riskLevel === "high" || riskLevel === "critical",
      };
    },
  })

  // Step 3: Generate intake summary
  .andThen({
    id: "generate-summary",
    execute: async ({ data }) => {
      const intakeId = `INTAKE-${data.patientId}-${Date.now()}`;

      const nextSteps: string[] = [];
      nextSteps.push("Notify attending physician");

      if (data.riskLevel === "critical") {
        nextSteps.push("URGENT: Escalate to emergency");
      } else if (data.riskLevel === "high") {
        nextSteps.push("Schedule immediate consultation");
      }

      if (data.recordedAllergies.length > 0) {
        nextSteps.push(
          "Verify allergies before any medication prescription"
        );
      }

      if (
        data.activeConditions.some((c: any) =>
          c.DESCRIPTION.toLowerCase().includes("pregnancy")
        )
      ) {
        nextSteps.push("Consider pregnancy protocols if applicable");
      }

      return {
        intakeId,
        status: data.needsReview ? "needs-review" : "completed",
        allergiesConfirmed: data.recordedAllergies.length > 0,
        riskLevel: data.riskLevel,
        nextSteps,
        summary: {
          patientId: data.patientId,
          patientName: data.patientName,
          chiefComplaint: data.chiefComplaint,
          symptoms: data.symptoms,
          vitalSigns: data.vitalSigns,
          allergies: data.recordedAllergies.map((a) => a.DESCRIPTION),
          recordedConcerns: data.clinicalConcerns,
          intakeNurse: data.nurseName,
          timestamp: new Date().toISOString(),
        },
      };
    },
  });

// ============================================================================
// Helper Functions
// ============================================================================

function assessIntakeRiskLevel(
  symptoms: string[],
  vitalSigns: any,
  allergies: any[],
  conditions: any[]
): "low" | "moderate" | "high" | "critical" {
  let riskScore = 0;

  // Symptom risk
  const criticalSymptoms = [
    "chest pain",
    "difficulty breathing",
    "loss of consciousness",
    "severe bleeding",
  ];
  if (
    symptoms.some((s) =>
      criticalSymptoms.some((keyword) => s.toLowerCase().includes(keyword))
    )
  ) {
    riskScore += 40;
  }

  // Vital sign abnormalities
  if (vitalSigns.temperature && vitalSigns.temperature > 39) {
    riskScore += 20;
  }
  if (
    vitalSigns.heartRate &&
    (vitalSigns.heartRate > 120 || vitalSigns.heartRate < 40)
  ) {
    riskScore += 20;
  }

  // Allergy risk
  const criticalAllergies = [
    "latex",
    "penicillin",
    "shellfish",
    "peanut",
  ];
  if (
    allergies.some((a) =>
      criticalAllergies.some((keyword) =>
        a.DESCRIPTION.toLowerCase().includes(keyword)
      )
    )
  ) {
    riskScore += 15;
  }

  // Existing conditions
  riskScore += Math.min(conditions.length * 5, 25);

  if (riskScore >= 60) return "critical";
  if (riskScore >= 40) return "high";
  if (riskScore >= 20) return "moderate";
  return "low";
}
