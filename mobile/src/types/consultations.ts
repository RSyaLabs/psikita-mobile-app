// TRIAGE DTOs

export interface SubmitTriageDto {
  score?: number;
  hasRedFlags?: boolean;
  questionnaireType?: "PHQ_9";
  assessmentType?: "SELF_ASSESSMENT" | "PRACTITIONER_ASSESSMENT";
  answers: Record<string, unknown>;
  notes?: string;
  complaintContextTags?: Array<
    "WORK" | "STUDY" | "FAMILY" | "RELATIONSHIP" | "HEALTH" | "FINANCIAL" | "OTHER"
  >;
  functionalImpact?: "NONE" | "MILD" | "MODERATE" | "SEVERE";
  symptomDurationBand?: "LT_2_WEEKS" | "W2_TO_3_MONTHS" | "GT_3_MONTHS";
  urgencySelfRating?: number;
}

export type TriageAssessmentType =
  "SELF_ASSESSMENT" | "PRACTITIONER_ASSESSMENT";
export type TriageLevel = "GREEN" | "YELLOW" | "RED";
export type TriageDisposition =
  "PENDING" | "COUNSELING" | "CRISIS" | "COMPLETED";

export interface TriageResponseDto {
  id: string;
  patientId: string;
  assessedBy: string;
  assessmentType: TriageAssessmentType;
  score: number;
  hasRedFlags: boolean;
  level: TriageLevel;
  disposition: TriageDisposition;
  answers: Record<string, unknown>;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  /** Legacy display aliases are never used as clinical authority. */
  status?: "PENDING" | "IN_PROGRESS" | "RESOLVED" | "TRANSFERRED";
  priorityScore?: number;
  activeConsultation?: ActiveConsultationContext;
}

// MATCHING DTOs

export interface WaitingRoomStatusDto {
  status: string;
  position: number;
  estimatedWaitSeconds: number;
  matchingRequestId?: string;
  assignedDoctor?: {
    id: string;
    name: string;
    title: string;
    rating: number;
    avatar?: string;
  };
}

export type ClinicalRouting =
  | "EMERGENCY_ESCALATION" | "URGENT_PSYCHIATRIC" | "URGENT_PSYCHOLOGICAL"
  | "PRIORITY_CONSULTATION" | "STANDARD_CONSULTATION" | "MANUAL_CLINICAL_REVIEW";

export interface ClinicalRequirements {
  practitionerType: "PSYCHOLOGIST" | "PSYCHIATRIST";
  practitionerDomains?: string[];
  conditionsTreated?: string[];
  approaches?: string[];
  requiresCrisisCapability?: boolean;
}

export interface MatchingPackageSelectionDto {
  quoteId: string;
  productId: string;
  code: string;
  version: number;
  name: string;
  description: string;
  pricingPhaseId: string;
  pricingPhaseVersion: number;
  practitionerType: ClinicalRequirements["practitionerType"];
  entitlements: Array<{
    mediaType: "CHAT" | "VIDEO" | "OTHER";
    included: boolean;
    quantity?: number;
    unit?: "MESSAGE" | "MINUTE" | "SESSION" | "DAY";
  }>;
  amount: number;
  currency: string;
  selectedAt: string;
}

export interface MatchingResponseDto {
  id: string;
  patientId: string;
  practitionerId?: string;
  status: string | Record<string, unknown>;
  matchScore?: number;
  createdAt: string;
  triageId: string;
  clinicalRouting: ClinicalRouting;
  routingPolicyVersion: string;
  clinicalRequirements?: ClinicalRequirements;
  packageSelection?: MatchingPackageSelectionDto | null;
  candidatePractitionerIds: string[];
  assignedPractitionerId?: string | null;
  deadlineAt?: string | null;
  updatedAt?: string;
  consultationId?: string;
  /** Present only when the claim response carries a validated consultation. */
  activeConsultation?: ActiveConsultationContext;
}

export interface MatchingOfferBriefDto {
  acuity?: string;
  chiefComplaint?: string;
  summaryText?: string;
  triageScore?: number;
  deadlineAt?: string;
  waitingSince?: string;
  onSchedule?: boolean;
  [key: string]: unknown;
}

export interface MatchingOfferDto {
  matchingRequestId: string;
  deadlineAt?: string | null;
  onSchedule?: boolean;
  clinicalRouting: ClinicalRouting;
  routingPolicyVersion: string;
  clinicalRequirements: ClinicalRequirements;
  brief?: MatchingOfferBriefDto;
}

// CONSULTATION & CHAT DTOs

export interface ActiveConsultationContext {
  consultationId: string;
  roomId: string;
  patientId: string;
  practitionerId: string;
  status: "WAITING" | "ACTIVE" | "FINISHED" | "CANCELLED";
}

export interface CreateConsultationDto {
  practitionerId: string;
  matchingRequestId?: string;
  durationMinutes?: number;
  /** Legacy client fields are accepted by types but are not sent to the server. */
  patientId?: string;
  scheduledAt?: string;
}

export interface ConsultationResponseDto {
  id: string;
  patientId: string;
  practitionerId: string;
  status: "WAITING" | "ACTIVE" | "FINISHED" | "CANCELLED";
  participants?: Array<{
    id: string;
    userId: string;
    role: "PATIENT" | "PRACTITIONER";
    joinedAt?: string | null;
    leftAt?: string | null;
  }>;
  startedAt?: string;
  finishedAt?: string;
  cancelledAt?: string;
  createdAt?: string;
  updatedAt?: string;
  durationMinutes?: number;
  /** Only populated when returned by the server response. */
  roomId?: string;
  hasSessionEntitlement?: boolean;
  warRoomMatchingRequestId?: string;
  resultStatus?: string;
  patientFacingAdvice?: string;
  activeConsultation?: ActiveConsultationContext;
  fee?: number;
  practitionerName?: string;
  practitionerTitle?: string;
  practitionerSpecialization?: string;
  practitionerAvatar?: string;
  patientName?: string;
  patientAvatar?: string;
  icdCode?: string;
  note?: string;
}

export interface MessageResponseDto {
  clientMessageId: string;
  deliveryStatus: "PENDING" | "DELIVERED" | "FAILED";
  readStatus: "UNREAD" | "READ";
  id: string;
  roomId: string;
  senderId: string;
  senderRole: "PATIENT" | "PRACTITIONER" | "SYSTEM" | "UNKNOWN";
  content: string;
  contentType: "TEXT" | "IMAGE" | "DOCUMENT" | "AUDIO" | "UNKNOWN";
  createdAt: string;
}

// CLINICAL NOTES & SOAP DTOs

export interface CreateSoapNoteDto {
  messageIds?: string[];
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  /** Local display metadata; not part of the documented SOAP request. */
  icd10Code?: string;
  icd10Description?: string;
  severity?: "Ringan" | "Sedang" | "Berat";
}

export interface NoteResponseDto {
  version?: number;
  status?: "DRAFT" | "COMPLETED";
  id: string;
  consultationId: string;
  contentType?: "text" | "soap";
  text?: string;
  soap?: {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
  };
  createdAt: string;
  updatedAt?: string;
  /** Compatibility view for existing consumers; never synthesized. */
  type?: "SOAP" | "FREE_TEXT";
  content?: string;
  soapData?: {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
    icd10Code?: string;
    icd10Description?: string;
    severity?: string;
  };
  isFinalized?: boolean;
}

// PRESCRIPTION & REFERRAL DTOs

export interface MedicationItemDto {
  name: string;
  dosage: string;
  frequency: string;
  quantity?: number;
  refill?: number;
  notes?: string;
  duration?: string;
}

export interface PrescriptionResponseDto {
  id: string;
  patientId?: string;
  consultationId: string;
  practitionerId?: string;
  prescriptionNumber?: string;
  doctorName?: string;
  doctorSip?: string;
  medications: MedicationItemDto[];
  notes?: string;
  qrCodeUrl?: string;
  validUntil?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReferralResponseDto {
  id: string;
  consultationId: string;
  destinationInstitutionId?: string;
  currentStatus?: string;
  referralNumber?: string;
  targetHospital?: string;
  hospitalAddress?: string;
  targetDepartment?: string;
  reasonName?: string;
  reasonDescription?: string;
  icd10Code?: string;
  icd10Description?: string;
  validUntil?: string;
  letterUrl?: string;
  qrCodeUrl?: string;
  bpjsCovered?: boolean;
  createdAt: string;
  updatedAt?: string;
}

// FEEDBACK DTOs

/** Request body for consultation feedback; consultationId is a URL path parameter. */
export interface ConsultationFeedbackDto {
  star: number;
  comment: string;
}

export interface ConsultationFeedbackResponseDto {
  id: string;
  consultationId: string;
  patientId: string;
  star: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}
