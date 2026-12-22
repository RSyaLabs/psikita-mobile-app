import { useEffect, type RefObject } from "react";
import { decodeAccessToken, isTokenExpired } from "@/utils/jwt";
import { practitionerService } from "@/api/practitioner.service";
import { getAuthToken, rotateAuthToken } from "@/api/client";
import type { AuthUser } from "@/hooks/useAuth";
import { secureStorage } from "@/utils/storage";
import { AUTH_USER_STORAGE_KEY, persistSession, readPersistedSession } from "./persistedSession";

interface RestoreOptions {
  sessionVersionRef: RefObject<number>;
  explicitMutationRef: RefObject<boolean>;
  clearSession: () => void;
  enqueueStorage: (operation: () => Promise<void>) => void;
  setState: (session: { status: "authenticated"; user: AuthUser }) => void;
}

export function useRestoreSession({
  sessionVersionRef, explicitMutationRef, clearSession, enqueueStorage, setState,
}: RestoreOptions) {
  useEffect(() => {
    if (explicitMutationRef.current) return;
    let active = true;
    const version = sessionVersionRef.current;
    const current = () => active && !explicitMutationRef.current && sessionVersionRef.current === version;

    async function restore() {
      try {
        const [token, stored] = await Promise.all([
          getAuthToken(),
          secureStorage.getItem(AUTH_USER_STORAGE_KEY),
        ]);
        if (!current()) return;
        const persisted = readPersistedSession(stored);
        if (!token?.trim() || !persisted) return clearSession();

        let activeToken = token;
        const claims = decodeAccessToken(token);
        if (!claims || isTokenExpired(claims)) {
          const refreshed = await rotateAuthToken();
          if (!current()) return;
          if (refreshed) {
            const renewedClaims = decodeAccessToken(refreshed);
            if (!renewedClaims || isTokenExpired(renewedClaims)) return clearSession();
            activeToken = refreshed;
          } else {
            const remaining = await getAuthToken();
            if (!current()) return;
            if (!remaining) return clearSession();
            activeToken = remaining;
          }
        }

        let user = persisted.user;
        if (user.role === "patient" && !persisted.manualRoleOverride) {
          const isPractitioner = await practitionerService.hasPractitionerProfileForToken(activeToken);
          if (!current()) return;
          user = {
            ...user,
            role: isPractitioner ? "practitioner" : "patient",
            hasPractitionerProfile: isPractitioner ?? undefined,
          };
          enqueueStorage(() => persistSession(user));
        }
        setState({ status: "authenticated", user });
      } catch {
        if (current()) clearSession();
      }
    }

    void restore();
    return () => { active = false; };
  }, [clearSession, enqueueStorage, explicitMutationRef, sessionVersionRef, setState]);
}
