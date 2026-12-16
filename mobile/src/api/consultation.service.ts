import { assessments } from "./consultation/assessments";
import { diagnosis } from "./consultation/diagnosis";
import { lifecycle } from "./consultation/lifecycle";
import { messages } from "./consultation/messages";
import { queries } from "./consultation/queries";

export type { CreateConsultationDto } from "@/types/api";
export { clearTrustedConsultationContexts, isTrustedConsultationContext } from "./consultation/context";
export { selectLatestActiveConsultation, sortConsultationsNewestFirst } from "./consultation/queries";

export const consultationService = {
  ...lifecycle,
  ...queries,
  ...messages,
  ...assessments,
  ...diagnosis,
};
