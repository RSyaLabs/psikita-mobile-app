/**
 * SeraPhany Core API — Data Transfer Objects (DTOs)
 * Sesuai dengan spesifikasi OpenAPI 3.0 (openapi.json)
 */

import type {
  PractitionerType,
  ServerRole,
} from "@/constants/enums";

// ============================================================================
// IAM & AUTH DTOs
// ============================================================================

export interface PasswordLoginDto {
  username?: string;
  usernameOrEmail?: string;
  password: string;
}

export interface PasswordRegisterDto {
  username: string;
  email: string;
  password: string;
  fullName?: string;
  phoneNumber?: string;
}

export interface GoogleLoginDto {
  idToken: string;
}

export interface RequestOtpDto {
  email: string;
}

export interface VerifyOtpDto {
  email: string;
  /** openapi.json VerifyOtpDto names this `otp`. Sending `code`
   *  returned 422 {"otp":{"message":"OTP code must consist of digits only"}}. */
  otp: string;
}

export interface OtpVerifyResponseDto {
  message: string;
}

export interface RefreshTokenDto {
  refreshToken: string;
}

export interface TokenResponseDto {
  accessToken: string;
  /** openapi.json TokenResponseDto requires refreshToken. */
  refreshToken: string;
  /** Not in the contract. A deployed server may send it; nothing may rely on
   *  it. Its absence costs nothing: the access token is a JWT whose payload
   *  carries `role`, see utils/jwt.ts. The contract does expose role on
   *  RegisteredUserDto and on GET /patient/me and GET /practitioner/me; what it
   *  lacks is any admin equivalent, which is the part that still has no route
   *  from the client. */
  user?: {
    id: string;
    username: string;
    email: string;
    role: ServerRole;
    isActive: boolean;
  };
}

export interface RegisterResponseDto {
  id: string;
  username: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt?: string;
}

// ============================================================================
// PATIENT DTOs
// ============================================================================

export interface PatientResponseDto {
  id: string;
  patientId?: string;
  userId?: string;
  fullName: string;
  nik?: string;
  phoneNumber: string;
  birthDate?: string;
  gender?: "MALE" | "FEMALE";
  medicalRecordNumber?: string;
  bpjsNumber?: string;
  faskes1?: string;
  address?: string;
  status?: string;
  createdAt?: string;
}

export interface CreatePatientDto {
  firstName?: string;
  lastName?: string;
  birthDate?: string;
  gender: "MALE" | "FEMALE";
  nik?: string;
  phoneNumber: string;
  address?: string;
  medicalRecordNumber?: string;
  healthCoverageType?: "BPJS" | string;
  healthInsuranceId?: string;
  fullName?: string;
  bpjsNumber?: string;
  faskes1?: string;
}

export interface UpdatePatientDto {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  nik?: string;
  bpjsNumber?: string;
  birthDate?: string;
  gender?: "MALE" | "FEMALE";
  address?: string;
}

// ============================================================================
// TRIAGE DTOs
// ============================================================================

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

// ============================================================================
// MATCHING DTOs
// ============================================================================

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

export interface MatchingResponseDto {
  id: string;
  patientId: string;
  practitionerId?: string;
  status: string | Record<string, unknown>;
  matchScore?: number;
  createdAt: string;
  triageId: string;
  requiredLevel: "level_1" | "level_2" | "level_3" | "level_4";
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
  requiredLevel?: "level_1" | "level_2" | "level_3" | "level_4" | string;
  brief?: MatchingOfferBriefDto;
}

// ============================================================================
// CONSULTATION & CHAT DTOs
// ============================================================================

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
  durationMinutes: number;
  /** Only populated when returned by the server response. */
  roomId?: string;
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
  id: string;
  roomId: string;
  senderId: string;
  senderRole: "PATIENT" | "PRACTITIONER" | "SYSTEM" | "UNKNOWN";
  content: string;
  contentType: "TEXT" | "IMAGE" | "DOCUMENT" | "AUDIO" | "UNKNOWN";
  createdAt: string;
}

export interface RtcConfigurationResponseDto {
  iceServers: {
    urls: string | string[];
    username?: string;
    credential?: string;
  }[];
}

// ============================================================================
// CLINICAL NOTES & SOAP DTOs
// ============================================================================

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

// ============================================================================
// PRESCRIPTION & REFERRAL DTOs
// ============================================================================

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
  icd10Code?: string;
  icd10Description?: string;
  validUntil?: string;
  qrCodeUrl?: string;
  bpjsCovered?: boolean;
  createdAt: string;
  updatedAt?: string;
}

// ============================================================================
// PAYMENT & BPJS DTOs
// ============================================================================

export interface CreateBillingOrderDto {
  orderType: "INITIAL" | "EXTENSION";
  durationMinutes: number;
  payerType: "SELF_PAY" | "BPJS";
  practitionerType?: PractitionerType;
  level?: Record<string, unknown>;
  discountCode?: string;
  gatewayChannel?: string;
  idempotencyKey: string;
}

export interface BillingOrderResponseDto {
  id: string;
  consultationId: string;
  patientId: string;
  payerType: string;
  orderType: string;
  durationMinutes: number;
  grossAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  paymentStatus: string;
  claimStatus?: string;
  gatewayChannel?: unknown;
  paymentId?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BillingOrderPreviewResponseDto {
  consultationId: string;
  orderType: string;
  payerType: string;
  durationMinutes: number;
  currency: string;
  baseAmount: number;
  discountAmount: number;
  discountCode?: string;
  discountEligible: boolean;
  discountIneligibilityReason?: string;
  netAmount: number;
  gatewayChannel?: string;
  estimatedGatewayFee?: number;
  estimatedTotalPayable?: number;
  estimate: boolean;
  estimateExpiresAt: string;
  effectivePolicyVersion: string;
}

export interface PaymentMethodMoneyDto {
  amount: number;
  currency: string;
}

export interface PaymentMethodItemDto {
  key: string;
  name: string;
  methodType: "VIRTUAL_ACCOUNT" | "QRIS" | "E_WALLET" | "RETAIL" | "CREDIT_CARD" | "OTHER" | string;
  channelCode: string;
  available: boolean;
  providerVerified: boolean;
  fee: PaymentMethodMoneyDto;
  feeBearer: "PATIENT" | "MERCHANT" | "INCLUDED";
  totalPayable: PaymentMethodMoneyDto;
  disabledReason?: string | null;
}

export interface PaymentMethodGroupDto {
  groupName: string;
  methodType: string;
  methods: PaymentMethodItemDto[];
}

export interface PaymentMethodsDto {
  schemaVersion: number;
  currency: string;
  baseAmount: PaymentMethodMoneyDto;
  generatedAt: string;
  estimate: boolean;
  groups: PaymentMethodGroupDto[];
}

export interface RequestRefundCaseDto {
  paymentId: string;
  idempotencyKey: string;
}

export interface RefundQuoteDto {
  amount: number;
  currency: string;
  deductions?: number;
  netRefund: number;
}

export interface RefundCaseViewDto {
  schemaVersion: number;
  id: string;
  paymentId: string;
  status:
    | "REQUESTED"
    | "UNDER_REVIEW"
    | "APPROVED"
    | "QUEUED"
    | "PROCESSING"
    | "DELIVERED"
    | "COMPLETED"
    | "FAILED"
    | "RETURNED"
    | "DISPUTED"
    | "CANCELLED"
    | string;
  beneficiaryVerified: boolean;
  earningHold: boolean;
  transferAvailable: boolean;
  disabledReason?: "REFUND_DISABLED" | "REFUND_TRANSFER_UNVERIFIED" | string | null;
  deliveryStatus?: string | null;
  actualTransferFee?: number | null;
  deliveryConfirmedAt?: string | null;
  quote: RefundQuoteDto;
  createdAt: string;
  updatedAt: string;
  audit?: unknown[];
}

export interface RefundCaseListDto {
  schemaVersion: number;
  items: RefundCaseViewDto[];
  limit: number;
}

export interface RefundDestinationItemDto {
  type: "BANK" | "E_WALLET";
  code: string;
  name: string;
}

export interface RefundDestinationsDto {
  schemaVersion: number;
  items: RefundDestinationItemDto[];
}

export type PayoutBankAccountStatusDto =
  | { status: "NOT_CONFIGURED" }
  | {
      id: string;
      status: "PENDING" | "VERIFIED" | "REJECTED" | "REVOKED";
      verifiedAt: string | null;
    };

export interface SavePayoutBankAccountResponseDto {
  id: string;
  status: string;
}

export interface SubmitPayoutTaxProfileResponseDto {
  practitionerId: string;
  npwp: string;
  npwpVerified: boolean;
}

export interface AcceptPayoutAgreementResponseDto {
  practitionerId: string;
  agreementVersion: string;
  status: string;
}

export interface SavePayoutBankAccountDto {
  bankCode: string;
  accountNumber: string;
  accountName: string;
}

export interface CreatePaymentDto {
  methodType: "E_WALLET" | "VIRTUAL_ACCOUNT" | "QRIS";
  channelCode: string;
  contextType: "BILLING_ORDER";
  contextId: string;
  metadata?: Record<string, unknown>;
}

/** Input accepted by the client wrapper; the request DTO is built server-side. */
export interface CreatePaymentInput {
  methodType: CreatePaymentDto["methodType"];
  channelCode: string;
  context: ServerPaymentContext;
  metadata?: Record<string, unknown>;
}

/**
 * Internal handoff for a future server-issued payment context. It is never
 * reconstructed from route parameters or client pricing data.
 */
export interface ServerPaymentContext {
  consultationId: string;
  billingOrderId: string;
}

export interface BpjsEligibilityInput {
  context: ServerPaymentContext;
  memberNumber: string;
}

export type PaymentStatus =
  "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED" | "EXPIRED" | "CANCELLED";

export type PaymentTransactionStatus =
  "PENDING" | "SETTLEMENT" | "EXPIRE" | "CANCEL" | "FAILED" | "REFUNDED";

export interface PaymentResponseDto {
  id: string;
  status: PaymentStatus;
  billingOrderId: string;
  transactionStatus: PaymentTransactionStatus;
  paymentType?: string;
  grossAmount: number;
  vaNumber?: string;
  qrCodeUrl?: string;
  paymentUrl?: string;
  expiryTime?: string;
  createdAt?: string;
}

export type PaymentInvoiceStatus =
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "REFUND_PENDING"
  | "REFUNDED_PARTIAL"
  | "REFUNDED"
  | "EXPIRED"
  | "CANCELLED";

export interface PaymentInvoiceDto {
  invoiceNumber: string;
  paymentId: string;
  externalTransactionId?: unknown | null;
  status: PaymentInvoiceStatus;
  issuedAt: string;
  paidAt?: unknown | null;
  customer: {
    patientId: string;
  };
  item: {
    contextType?: string;
    contextId?: string;
    description: string;
    durationMinutes?: number;
  };
  breakdown: {
    subtotal: number;
    serviceFee: number;
    discountAmount: number;
    bpjsCoveredAmount: number;
    otherFee: number;
    totalAmount: number;
    totalPaid: number;
    currency: string;
  };
  paymentMethod: {
    methodType: string;
    channel?: string;
    accountNumber?: string;
    paymentUrl?: string;
    appUrl?: string;
    qrUrl?: string;
    qrString?: string;
    checkoutUrl?: string;
  };
}

export interface BpjsEligibilityDto {
  accepted: true;
  eligibility: "UNKNOWN";
}

// ============================================================================
// PRACTITIONER DTOs
// ============================================================================

export interface CreatePractitionerDto {
  fullName: string;
  fullNameWithTitle?: string;
  title: string;
  strNumber: string;
  sippNumber: string;
  sipNumber?: string;
  specialization: string;
  type: PractitionerType;
  firstName?: string;
  lastName?: string;
  birthDate?: string;
  address?: string;
  gender?: string;
  nik?: string;
  taxIdentificationNumber?: string;
  phone?: string;
  almamater?: string;
  consultationFee?: number;
  educationHistory?: Array<{
    institution: string;
    degree: string;
    major: string;
    graduationYear: number;
  }>;
  practiceExperiences?: Array<{
    facilityName: string;
    position: string;
    startDate: string;
    endDate?: string;
  }>;
}

export interface PractitionerEducationDto {
  id: string;
  institution: string;
  degree: string;
  major: string;
  graduationYear: number;
}

export interface PractitionerExperienceDto {
  id: string;
  facilityName: string;
  position: string;
  startDate: string;
  endDate?: string;
}

export interface PractitionerResponseDto {
  id: string;
  userId: string;
  fullName?: string;
  title?: string;
  strNumber?: string;
  sippNumber: string;
  specialization?: string;
  type: PractitionerType;
  availabilityStatus: "AVAILABLE" | "ON_LEAVE" | "SUSPENDED" | "INACTIVE";
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  rating?: number;
  totalSessions?: number;
  experienceYears?: number;
  consultationFee?: number;
  avatar?: string;
  supportsBpjs?: boolean;
  createdAt?: string;
  educations?: PractitionerEducationDto[];
  experiences?: PractitionerExperienceDto[];
}

export interface UpdateAvailabilityDto {
  status: "AVAILABLE" | "ON_LEAVE" | "SUSPENDED" | "INACTIVE";
}

export interface RejectPractitionerDto {
  reason: string;
}

// ============================================================================
// FEEDBACK DTOs
// ============================================================================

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
