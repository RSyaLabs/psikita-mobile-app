import { API_BASE_URL } from "@/api/client";

export interface SocketTarget {
  namespaceUrl: string;
  path: string;
}

/**
 * Resolve Socket.IO namespace URL & path from configured Core API base URL.
 */
export function resolveSocketTarget(
  namespace: "messaging" | "war-room" | "practitioner-presence",
): SocketTarget {
  const normalizedBase = API_BASE_URL.replace(/\/+$/, "");
  const parsed = new URL(normalizedBase);
  const prefix = parsed.pathname.replace(/\/+$/, "");
  return {
    namespaceUrl: `${parsed.origin}/${namespace}`,
    path: `${prefix}/socket.io`,
  };
}
