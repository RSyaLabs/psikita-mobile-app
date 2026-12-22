import type { ConsultationResponseDto, MessageResponseDto } from "@/types/api";

export function messageRole(message: MessageResponseDto, session?: ConsultationResponseDto) {
  const participant = session?.participants?.find(p => p.userId === message.senderId);
  if (participant) return participant.role;
  if (session?.patientId === message.senderId) return "PATIENT";
  if (session?.practitionerId === message.senderId) return "PRACTITIONER";
  return message.senderRole;
}

export function deliveryLabel(message: MessageResponseDto) {
  if (message.deliveryStatus === "FAILED") return "Gagal terkirim";
  if (message.readStatus === "READ") return "Dibaca";
  if (message.deliveryStatus === "DELIVERED") return "Terkirim";
  if (message.deliveryStatus === "PENDING") return "Menunggu pengiriman";
  return undefined;
}
