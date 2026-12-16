import { Redirect } from "expo-router";
import { ROUTES } from "@/constants/routes";

// Keep old notification links usable while calls are unavailable.
export default function LegacyCallLink() {
  return <Redirect href={ROUTES.PATIENT.HISTORY} />;
}
