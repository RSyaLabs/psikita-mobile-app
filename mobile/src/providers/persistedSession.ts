import { z } from "zod";
import { appRoleFromPersistedRole, type AuthUser } from "@/hooks/useAuth";
import { secureStorage } from "@/utils/storage";

export const AUTH_USER_STORAGE_KEY = "seraphany_auth_user";
const AUTH_SESSION_VERSION = 1 as const;

const persistedSessionSchema = z.object({
  version: z.literal(AUTH_SESSION_VERSION),
  manualRoleOverride: z.boolean().optional(),
  user: z.object({
    id: z.string().trim().min(1),
    email: z.string().trim().min(1),
    role: z.enum(["patient", "practitioner"]),
    hasPractitionerProfile: z.boolean().optional(),
    serverRole: z.enum(["patient", "practitioner"]).optional(),
    isActive: z.literal(true),
  }),
});

export function readPersistedSession(value: string | null): {
  user: AuthUser;
  manualRoleOverride: boolean;
} | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = persistedSessionSchema.safeParse(JSON.parse(value));
    if (!parsed.success) {
      return null;
    }

    const role = appRoleFromPersistedRole(parsed.data.user.role);
    if (!role) {
      return null;
    }
    const serverRole = appRoleFromPersistedRole(parsed.data.user.serverRole) ?? undefined;

    return {
      user: {
        id: parsed.data.user.id,
        email: parsed.data.user.email,
        role,
        hasPractitionerProfile: parsed.data.user.hasPractitionerProfile,
        ...(serverRole ? { serverRole } : {}),
        isActive: true,
      },
      manualRoleOverride: Boolean(parsed.data.manualRoleOverride),
    };
  } catch {
    return null;
  }
}

export function persistSession(user: AuthUser, manualRoleOverride = false) {
  return secureStorage.setItem(
    AUTH_USER_STORAGE_KEY,
    JSON.stringify({ version: AUTH_SESSION_VERSION, user, manualRoleOverride }),
  );
}
