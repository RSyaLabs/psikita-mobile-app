import type { useRouter } from "expo-router";
import { Button, ButtonText } from "@/components/ui";
import { ROUTES } from "@/constants/routes";

export function VerificationHelp({ router }: { router: ReturnType<typeof useRouter> }) {
  return (
    <Button variant="link" className="min-h-[48px] h-auto py-2"
      onPress={() => router.push(ROUTES.PATIENT.HELP)}>
      <ButtonText className="text-center shrink">Buka pusat bantuan</ButtonText>
    </Button>
  );
}
