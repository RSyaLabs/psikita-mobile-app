import type { ServerRole } from "@/constants/enums";

// IAM & AUTH DTOs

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
  /** staging-openapi.json VerifyOtpDto names this `otp`. Sending `code`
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
  /** staging-openapi.json TokenResponseDto requires refreshToken. */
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

// PATIENT DTOs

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
  firstName: string;
  lastName: string;
  birthDate: string;
  gender: "MALE" | "FEMALE";
  nik: string;
  phoneNumber: string;
  address: string;
  medicalRecordNumber?: string;
  healthCoverageType?: "BPJS";
  healthInsuranceId?: string;
}

export interface UpdatePatientDto {
  phoneNumber?: string;
  address?: string;
}
