export interface PsychometricQuestionDto {
  id: string;
  questionText: string;
  orderIndex: number;
  options: Array<{
    value: number;
    label: string;
  }>;
}

export interface PsychometricInstrumentDto {
  code: string;
  version?: number;
  title: string;
  description: string;
  category: string;
  estimatedMinutes?: number;
  totalQuestions?: number;
}

export interface PsychometricFormDto extends PsychometricInstrumentDto {
  questions: PsychometricQuestionDto[];
}

export interface ScoreAnswersRequestDto {
  answers: Record<string, number>;
  version?: number;
}

export interface ScoreResultResponseDto {
  typeCode: string;
  typeVersion?: number;
  engineVersion?: number;
  totalScore?: number | null;
  dimensionScores?: Record<string, unknown>;
  severity?: {
    code?: string;
    label?: string;
    description?: string;
  };
  hasRedFlags?: boolean;
  redFlagItems: string[];
  normalizedAnswers: Record<string, number>;
}


export interface PatientAssessmentDto {
  id: string;
  patientId: string;
  typeCode: string;
  typeVersion?: number;
  status: "DRAFT" | "COMPLETED" | "CANCELLED";
  result?: ScoreResultResponseDto | null;
  createdAt: string;
  completedAt?: string | null;
}
