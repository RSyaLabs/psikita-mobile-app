import { chatDraftStore } from "@/features/consultation/chatDrafts";
import { clearBillingOrders } from "@/api/payment.service";
import { clearScreeningDrafts } from "@/features/screening/screeningDraft";
import { clearLoadedDrafts } from "@/utils/diagnosis-draft";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LoadingState } from "@/components/common";
import { decodeAccessToken } from "@/utils/jwt";
import { authService } from "@/api/auth.service";
import { clearActiveConsultationContextCache } from "@/clinical/activeConsultation";
import { chatSocketClient } from "@/services/chat-socket";
import { warRoomSocketClient } from "@/services/war-room-socket";
import { practitionerPresenceSocketClient } from "@/services/practitioner-presence-socket";
import {
  invalidateAuthContext,
  setAuthTokens,
  onSessionExpired,
} from "@/api/client";
import { secureStorage } from "@/utils/storage";
import {
  AuthContext,
  getHomeRouteForRole,
  parseServerSession,
  type AppRole,
  type AuthAttempt,
  type AuthContextValue,
  type AuthStatus,
  type AuthUser,
} from "@/hooks/useAuth";
import type { TokenResponseDto } from "@/types/api";

import { AUTH_USER_STORAGE_KEY, persistSession } from "./persistedSession";
import { useRestoreSession } from "./useRestoreSession";

type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
};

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
    chatDraftStore.clear();
    chatSocketClient.disconnect();
    warRoomSocketClient.disconnect();
    practitionerPresenceSocketClient.disconnect();
    clearBillingOrders();
    void clearLoadedDrafts();
    void clearScreeningDrafts();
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
        throw new Error(
          "Login berhasil, tetapi server belum mengembalikan data akun. " +
            "Aplikasi belum bisa menentukan apakah akun ini pasien atau praktisi.",
        );
      }

      const effectiveUser: AuthUser = {
        ...session.user,
        serverRole: session.user.role,
        hasPractitionerProfile: session.user.role === "practitioner" || roleOverride === "practitioner"
          ? true : roleOverride === "patient" ? false : undefined,
        ...(roleOverride && roleOverride !== session.user.role ? { role: roleOverride } : {}),
      };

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
      enqueueStorage(() => persistSession(effectiveUser));
      setState({ status: "authenticated", user: effectiveUser });
    },
    [enqueueStorage, queryClient],
  );

  const setAppRole = useCallback(
    (role: AppRole) => {
      clearBillingOrders();
      queryClient.clear();
      setState((prev) => {
        if (prev.status !== "authenticated" || !prev.user) {
          return prev;
        }
        const currentUser = prev.user;
        if (currentUser.role === role) {
          return prev;
        }
        const resolvedServerRole = currentUser.serverRole ?? currentUser.role;
        const nextUser: AuthUser = {
          ...currentUser,
          serverRole: resolvedServerRole,
          hasPractitionerProfile: role === "practitioner" || currentUser.role === "practitioner"
            || currentUser.hasPractitionerProfile,
          role,
        };
        enqueueStorage(() => persistSession(nextUser, true));
        return { status: "authenticated", user: nextUser };
      });
    },
    [enqueueStorage, queryClient],
  );

  const signOut = useCallback(async () => {
    const signOutEpoch = invalidateAuthAttempts();
    clearBillingOrders();
    void clearLoadedDrafts();
    void clearScreeningDrafts();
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

  useRestoreSession({
    sessionVersionRef, explicitMutationRef, clearSession, enqueueStorage, setState,
  });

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
