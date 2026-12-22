import { useEffect, useRef } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ROUTES } from "@/constants/routes";

export function useConsultationEntry({ loading, eligible }: { loading: boolean; eligible: boolean }) {
  const router = useRouter();
  const { startConsultation } = useLocalSearchParams<{ startConsultation?: string }>();
  const focused = useIsFocused();
  const consumed = useRef(false);

  useEffect(() => {
    if (startConsultation !== "1") {
      consumed.current = false;
      return;
    }
    if (consumed.current || (focused && loading)) return;
    consumed.current = true;
    router.setParams({ startConsultation: undefined });
    if (focused && eligible) {
      router.push({ pathname: ROUTES.PATIENT.TRIAGE, params: { mode: "consultation" } });
    }
  }, [startConsultation, focused, loading, eligible, router]);
}
