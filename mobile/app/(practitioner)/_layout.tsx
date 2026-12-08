import React, { useEffect } from "react";
import {
  Stack,
  useGlobalSearchParams,
  useRouter,
  useSegments,
} from "expo-router";
import { colors } from "@/theme/colors";
import { AuthLoadingState } from "@/providers/AuthProvider";
import { useAuth } from "@/hooks/useAuth";
import { usePractitionerProfile } from "@/hooks/useApiQueries";
import { practitionerPresenceSocketClient } from "@/services/practitioner-presence-socket";
import { ROUTES } from "@/constants/routes";

export default function PractitionerLayout() {
  const router = useRouter();
  const segments = useSegments();
  const { preview, guest } = useGlobalSearchParams<{
    preview?: string;
    guest?: string;
  }>();
  const { status, user, hasRole, homeRoute } = useAuth();
  const leafSegment = segments[segments.length - 1];
  const isGuestOrPreview = preview === "true" || guest === "true";
  const isPublicPreview = isGuestOrPreview || leafSegment === "register";

  const redirectRoute = isPublicPreview
    ? null
    : status === "loading"
      ? null
      : status === "unauthenticated" || !user
        ? ROUTES.AUTH.LOGIN
        : !hasRole("practitioner")
          ? (homeRoute ?? ROUTES.AUTH.LOGIN)
          : null;

  const canConnectPresence =
    !isGuestOrPreview &&
    status === "authenticated" &&
    Boolean(user) &&
    hasRole("practitioner");
  const { data: practitionerProfile } = usePractitionerProfile({
    enabled: canConnectPresence,
  });
  const isPresenceEligible =
    canConnectPresence &&
    Boolean(practitionerProfile?.id) &&
    practitionerProfile?.verificationStatus === "VERIFIED" &&
    practitionerProfile?.availabilityStatus === "AVAILABLE";

  useEffect(() => {
    if (!isPresenceEligible) {
      practitionerPresenceSocketClient.disconnect();
      return;
    }
    void practitionerPresenceSocketClient.connect().catch(() => {
      // Keep practitioner navigation responsive if socket is temporarily unreachable.
    });
    return () => {
      practitionerPresenceSocketClient.disconnect();
    };
  }, [isPresenceEligible]);

  useEffect(() => {
    if (redirectRoute) {
      router.replace(redirectRoute as any);
    }
  }, [redirectRoute, router]);

  if (!isPublicPreview && (status === "loading" || redirectRoute)) {
    return <AuthLoadingState />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.sage.DEFAULT },
        animation: "slide_from_right",
        freezeOnBlur: false,
      }}
    >
      <Stack.Screen name="practitioner/register" />
      <Stack.Screen
        name="practitioner/dashboard"
        options={{ animation: "none" }}
      />
      <Stack.Screen
        name="practitioner/war-room"
        options={{ animation: "none" }}
      />
      <Stack.Screen name="practitioner/chat" options={{ animation: "none" }} />
      <Stack.Screen name="practitioner/diagnosis" />
      <Stack.Screen
        name="practitioner/history"
        options={{ animation: "none" }}
      />
      <Stack.Screen
        name="practitioner/profile"
        options={{ animation: "none" }}
      />
    </Stack>
  );
}
