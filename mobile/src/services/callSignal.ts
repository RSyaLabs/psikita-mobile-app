import { z } from "zod";

const base = z.object({ callId: z.string().min(1).max(100) });
const signal = z.discriminatedUnion("type", [
  base.extend({ type: z.literal("invite") }),
  base.extend({ type: z.literal("accept") }),
  base.extend({ type: z.literal("end") }),
  base.extend({ type: z.literal("offer"), sdp: z.string().min(1) }),
  base.extend({ type: z.literal("answer"), sdp: z.string().min(1) }),
  base.extend({ type: z.literal("candidate"), candidate: z.string().min(1),
    sdpMid: z.string().nullish(), sdpMLineIndex: z.number().int().nullish() }),
]);
export type CallSignal = z.infer<typeof signal>;
export const envelope = z.object({roomId: z.string().min(1), signal});
export const callEvents = ["webrtc_offer", "webrtc_answer", "webrtc_ice_candidate"] as const;
export function eventFor(value: CallSignal) {
  if (value.type === "candidate") return callEvents[2];
  return value.type === "invite" || value.type === "offer" ? callEvents[0] : callEvents[1];
}
