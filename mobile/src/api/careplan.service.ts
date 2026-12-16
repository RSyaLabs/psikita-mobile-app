import { ApiError, apiRequest } from "./client";
import { z } from "zod";

interface CarePlanIntervention {
  title: string;
  description: string;
  frequency?: string;
}

export interface CarePlanDto {
  id: string;
  consultationId: string;
  patientId?: string;
  practitionerId?: string;
  diagnosisSummary?: string;
  goals: string[];
  interventions: CarePlanIntervention[];
  notes?: string;
  targetReviewDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCarePlanPayload {
  goals: string[];
  interventions: CarePlanIntervention[];
  diagnosisSummary?: string;
  notes?: string;
  targetReviewDate?: string;
}

const text = z.string().trim().min(1);
const timestamp = text.refine(value => Number.isFinite(Date.parse(value)));

function adaptCarePlanResponse(consultationId: string) {
  return (raw: unknown): CarePlanDto => {
    const record = z.object({
      id: text,
      consultationId: z.literal(consultationId),
      homework: z.array(z.object({ description: text })),
      exercises: z.array(z.object({ name: text, instructions: text })),
      goals: z.array(z.object({ description: text, dueDate: timestamp })),
      createdAt: timestamp.optional(),
      updatedAt: timestamp.optional(),
    }).parse(raw);
    const due = record.goals[0]?.dueDate;
    const commonDeadline = record.goals.every(goal => goal.dueDate === due) ? due : undefined;
    return {
      id: record.id,
      consultationId: record.consultationId,
      goals: record.goals.map(goal => goal.description),
      interventions: record.exercises.length
        ? record.exercises.map(item => ({ title: item.name, description: item.instructions }))
        : record.homework.map(item => ({ title: item.description, description: "" })),
      targetReviewDate: commonDeadline,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  };
}

export const carePlanService = {
  getCarePlanByConsultation: async (
    consultationId: string,
    signal?: AbortSignal,
  ): Promise<CarePlanDto | null> => {
    try {
      return await apiRequest<CarePlanDto>(
        `/consultation/${encodeURIComponent(consultationId)}/care-plan`,
        { signal, adapter: adaptCarePlanResponse(consultationId) },
      );
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404 && /^Care plan not found/i.test(error.message)) return null;
      throw error;
    }
  },

  createCarePlan: async (
    consultationId: string,
    payload: CreateCarePlanPayload,
  ): Promise<CarePlanDto> => {
    const dueDate = payload.targetReviewDate;
    if (!dueDate || !Number.isFinite(Date.parse(dueDate)) || !payload.goals.length || !payload.interventions.length ||
        payload.goals.some(goal => !goal.trim()) || payload.interventions.some(item =>
          !item.title.trim() || !(item.description || item.frequency)?.trim())) {
      throw new Error("Lengkapi rencana perawatan dan batas waktunya.");
    }
    const apiBody = {
      homework: payload.interventions.map((item) => ({
        description: `${item.title}${item.description ? ` (${item.description})` : ""}`,
      })),
      exercises: payload.interventions.map((item) => ({
        name: item.title,
        instructions: item.description || item.frequency,
      })),
      goals: payload.goals.map(
        (desc) => ({
          description: desc,
          dueDate,
        }),
      ),
    };

    return apiRequest<CarePlanDto>(`/consultation/${encodeURIComponent(consultationId)}/care-plan`, {
      method: "POST",
      body: JSON.stringify(apiBody),
      adapter: adaptCarePlanResponse(consultationId),
    });
  },
};
