import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { LoadingState } from "@/components/common";
import { decodeAccessToken, isTokenExpired } from "@/utils/jwt";
import { authService } from "@/api/auth.service";
import { practitionerService } from "@/api/practitioner.service";
import { clearActiveConsultationContextCache } from "@/clinical/activeConsultation";
import {
  getAuthToken,
  invalidateAuthContext,
  setAuthTokens,
  rotateAuthToken,
  onSessionExpired,
} from "@/api/client";
import { secureStorage } from "@/utils/storage";
import {
  AuthContext,
  appRoleFromPersistedRole,
  getHomeRouteForRole,
  parseServerSession,
  type AppRole,
  type AuthAttempt,
  type AuthContextValue,
  type AuthStatus,
  type AuthUser,
} from "@/hooks/useAuth";
import type { TokenResponseDto } from "@/types/api";

const AUTH_USER_STORAGE_KEY = "seraphany_auth_user";
const AUTH_SESSION_VERSION = 1 as const;

const persistedSessionSchema = z.object({
  version: z.literal(AUTH_SESSION_VERSION),
  user: z.object({
    id: z.string().trim().min(1),
    email: z.string().trim().min(1),
    role: z.enum(["patient", "practitioner"]),
    isActive: z.literal(true),
  }),
});

type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
};

function readPersistedUser(value: string | null): AuthUser | null {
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

    return {
      id: parsed.data.user.id,
      email: parsed.data.user.email,
      role,
      isActive: true,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({
    status: "loading",
    user: null,
  });
  const sessionVersionRef = useRef(0);
  const nextAttemptIdRef = useRef(0);
  const latestAcceptedAttemptIdRef = useRef(0);
  const explicitMutationRef = useRef(false);
  const storageQueueRef = useRef<Promise<void>>(Promise.resolve());
  const tokenCleanupRef = useRef<Promise<void>>(Promise.resolve());

  const enqueueStorage = useCallback((operation: () => Promise<void>) => {
    const next = storageQueueRef.current.then(operation, operation);
    storageQueueRef.current = next.catch(() => undefined);
  }, []);

  const invalidateAuthAttempts = useCallback(() => {
    invalidateAuthContext();
    clearActiveConsultationContextCache();
    sessionVersionRef.current += 1;
    explicitMutationRef.current = true;
    setState((prev) => {
      if (prev.status === "unauthenticated" && prev.user === null) return prev;
      return { status: "unauthenticated", user: null };
    });
    return sessionVersionRef.current;
  }, []);

  const beginAuthAttempt = useCallback((): AuthAttempt => {
    const id = ++nextAttemptIdRef.current;
    return { id, epoch: sessionVersionRef.current };
  }, []);

  const clearLocalSession = useCallback(() => {
    queryClient.clear();
    tokenCleanupRef.current = Promise.resolve(setAuthTokens(null));
    enqueueStorage(() => secureStorage.removeItem(AUTH_USER_STORAGE_KEY));
    setState((prev) => {
      if (prev.status === "unauthenticated" && prev.user === null) return prev;
      return { status: "unauthenticated", user: null };
    });
  }, [enqueueStorage, queryClient]);

  const clearSession = useCallback(() => {
    invalidateAuthAttempts();
    clearLocalSession();
  }, [clearLocalSession, invalidateAuthAttempts]);

  const acceptSession = useCallback(
    (
      response: TokenResponseDto,
      attempt?: AuthAttempt,
      roleOverride?: AppRole,
    ) => {
      if (
        attempt &&
        (attempt.epoch !== sessionVersionRef.current ||
          attempt.id < latestAcceptedAttemptIdRef.current)
      ) {
        throw new Error("Stale authentication attempt");
      }

      const session = parseServerSession(response);
      if (!session) {
        const claims = decodeAccessToken(response.accessToken);
        if (claims?.role === "ADMIN") {
          throw new Error(
            "Akun Admin hanya dapat mengakses Dashboard Admin Web dan tidak memiliki antarmuka di aplikasi seluler Pasien/Praktisi.",
          );
        }
        // The server issued a valid accessToken, but the contract documents no
        // user object on the login response and no endpoint that returns the
        // caller's role, so there is no way to learn whether this account is a
        // patient or a practitioner. Saying so beats surfacing a raw internal
        // string. Needs a server endpoint, not a client workaround.
        throw new Error(
          "Login berhasil, tetapi server belum mengembalikan data akun. " +
            "Aplikasi belum bisa menentukan apakah akun ini pasien atau praktisi.",
        );
      }

      const effectiveUser: AuthUser =
        roleOverride && roleOverride !== session.user.role
          ? { ...session.user, role: roleOverride }
          : session.user;

      invalidateAuthContext();
      clearActiveConsultationContextCache();
      sessionVersionRef.current += 1;
      explicitMutationRef.current = true;
      latestAcceptedAttemptIdRef.current =
        attempt?.id ?? nextAttemptIdRef.current;
      const cancellation = queryClient.cancelQueries();
      if (cancellation && typeof cancellation.catch === "function") {
        void cancellation.catch(() => undefined);
      }
      queryClient.getQueryCache().clear();
      setAuthTokens({
        accessToken: session.accessToken,
        refreshToken: response.refreshToken,
      });
      enqueueStorage(() =>
        secureStorage.setItem(
          AUTH_USER_STORAGE_KEY,
          JSON.stringify({
            version: AUTH_SESSION_VERSION,
            user: effectiveUser,
          }),
        ),
      );
      setState({ status: "authenticated", user: effectiveUser });
    },
    [enqueueStorage, queryClient],
  );

  const setAppRole = useCallback(
    (role: AppRole) => {
      setState((prev) => {
        if (prev.status !== "authenticated" || !prev.user) {
          return prev;
        }
        if (prev.user.role === role) {
          return prev;
        }
        const nextUser: AuthUser = { ...prev.user, role };
        enqueueStorage(() =>
          secureStorage.setItem(
            AUTH_USER_STORAGE_KEY,
            JSON.stringify({
              version: AUTH_SESSION_VERSION,
              user: nextUser,
            }),
          ),
        );
        return { status: "authenticated", user: nextUser };
      });
    },
    [enqueueStorage],
  );

  const signOut = useCallback(async () => {
    const signOutEpoch = invalidateAuthAttempts();
    queryClient.clear();

    try {
      await authService.logout();
    } catch {
      // Local session cleanup is mandatory even when the server is unavailable.
    }

    if (sessionVersionRef.current !== signOutEpoch) {
      return;
    }

    clearLocalSession();
    await Promise.all([storageQueueRef.current, tokenCleanupRef.current]);
  }, [clearLocalSession, invalidateAuthAttempts, queryClient]);

  useEffect(() => {
    onSessionExpired(() => {
      clearSession();
    });
    return () => {
      onSessionExpired(null);
    };
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    if (explicitMutationRef.current) {
      return () => {
        active = false;
      };
    }

    const hydrationVersion = sessionVersionRef.current;
    const hydrate = async () => {
      try {
        const [token, storedUser] = await Promise.all([
          getAuthToken(),
          secureStorage.getItem(AUTH_USER_STORAGE_KEY),
        ]);

        if (
          !active ||
          explicitMutationRef.current ||
          sessionVersionRef.current !== hydrationVersion
        ) {
          return;
        }

        if (!token || !token.trim()) {
          clearSession();
          return;
        }

        let activeToken = token;
        const claims = decodeAccessToken(token);
        if (!claims || isTokenExpired(claims)) {
          // Stored access token expired: attempt renewal with ULID refresh token
          let refreshedToken: string | null;
          try {
            refreshedToken = await rotateAuthToken();
          } catch {
            if (
              !active ||
              explicitMutationRef.current ||
              sessionVersionRef.current !== hydrationVersion
            ) {
              return;
            }
            const persistedUser = readPersistedUser(storedUser);
            if (!persistedUser) {
              clearSession();
              return;
            }
            // Keep the local session on network/server errors. A later protected
            // request can retry token rotation; only a refresh 401 expires it.
            setState({ status: "authenticated", user: persistedUser });
            return;
          }
          if (!refreshedToken) {
            clearSession();
            return;
          }
          const renewedClaims = decodeAccessToken(refreshedToken);
          if (!renewedClaims || isTokenExpired(renewedClaims)) {
            clearSession();
            return;
          }
          activeToken = refreshedToken;
        }

        const user = readPersistedUser(storedUser);
        if (!user) {
          clearSession();
          return;
        }

        let resolvedUser = user;
        if (user.role === "patient") {
          const isPractitioner =
            await practitionerService.hasPractitionerProfileForToken(activeToken);
          if (
            !active ||
            explicitMutationRef.current ||
            sessionVersionRef.current !== hydrationVersion
          ) {
            return;
          }
          if (isPractitioner) {
            resolvedUser = { ...user, role: "practitioner" };
            enqueueStorage(() =>
              secureStorage.setItem(
                AUTH_USER_STORAGE_KEY,
                JSON.stringify({
                  version: AUTH_SESSION_VERSION,
                  user: resolvedUser,
                }),
              ),
            );
          }
        }

        setState({ status: "authenticated", user: resolvedUser });
      } catch {
        if (active && !explicitMutationRef.current) {
          clearSession();
        }
      }
    };

    void hydrate();

    return () => {
      active = false;
    };
  }, [clearSession, enqueueStorage]);

  const hasRole = useCallback(
    (role: AppRole) => state.user?.role === role,
    [state.user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.user,
      isAuthenticated: state.status === "authenticated" && state.user !== null,
      acceptSession,
      setAppRole,
      beginAuthAttempt,
      signOut,
      clearSession,
      hasRole,
      homeRoute: state.user ? getHomeRouteForRole(state.user.role) : null,
    }),
    [acceptSession, beginAuthAttempt, clearSession, hasRole, setAppRole, signOut, state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthLoadingState() {
  return (
    <LoadingState
      testID="auth-loading"
      label="Memuat sesi"
      className="flex-1 rounded-none border-0 !bg-background"
    />
  );
}

export type { AppRole, AuthAttempt, AuthContextValue, AuthUser };