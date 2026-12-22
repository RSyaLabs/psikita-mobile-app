import type { PractitionerType } from "@/constants/enums";

// PRACTITIONER DTOs

export interface CreatePractitionerDto {
  fullNameWithTitle?: string;
  strNumber?: string;
  sippNumber?: string;
  sipNumber?: string;
  type: PractitionerType;
  firstName: string;
  lastName: string;
  birthDate: string;
  address?: string;
  gender: string;
  nik: string;
  taxIdentificationNumber: string;
  educationHistory: Array<{
    institution: string;
    degree: string;
    major: string;
    graduationYear: number;
  }>;
  practiceExperiences: Array<{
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
  nikVerificationStatus?: "VERIFIED" | "NOT_VERIFIED" | "RETRYABLE" | "MANUAL_REVIEW";
  verificationStatus?: "PENDING" | "VERIFIED" | "REJECTED";
  rating?: number;
  totalSessions?: number;
  experienceYears?: number;
  consultationFee?: number;
  avatar?: string;
  supportsBpjs?: boolean;
  taxIdentificationNumber?: string;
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
