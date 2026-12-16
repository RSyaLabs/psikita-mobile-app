import { Brain, Stethoscope, CheckCircle2 } from "lucide-react-native";
import { HStack, Text, Pressable } from "@/components/ui";
import type { RegisterStepRoleProps } from "./RegisterStepRole";

type Props = Pick<
  RegisterStepRoleProps,
  | "practitionerType"
  | "onSelectType"
>;

export function PractitionerRoleSelector({
  practitionerType,
  onSelectType,
}: Props) {
  return (
    <>
      {/* Segmented Role Selector */}
      <HStack space="sm">
        <Pressable
          onPress={() => onSelectType("PSYCHOLOGIST")}
          accessibilityRole="button"
          accessibilityLabel="Pilih jenis Psikolog Klinis"
          className={`flex-1 p-3.5 rounded-2xl border ${
            practitionerType === "PSYCHOLOGIST"
              ? "bg-primary/10 border-primary"
              : "bg-card border-border active:bg-muted/50"
          }`}
        >
          <HStack space="xs" className="items-center justify-between mb-1">
            <Brain
              size={20}
              color={practitionerType === "PSYCHOLOGIST" ? "#4A3B6B" : "#75618E"}
            />
            {practitionerType === "PSYCHOLOGIST" && (
              <CheckCircle2 size={16} color="#4A3B6B" />
            )}
          </HStack>
          <Text
            size="sm"
            className={`font-bold ${
              practitionerType === "PSYCHOLOGIST"
                ? "text-primary"
                : "text-foreground"
            }`}
          >
            Psikolog Klinis
          </Text>
          <Text size="sm" className="text-muted-foreground font-medium text-sm mt-0.5">
            Konseling, tes psikologi & psikoterapi
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onSelectType("PSYCHIATRIST")}
          accessibilityRole="button"
          accessibilityLabel="Pilih jenis Psikiater"
          className={`flex-1 p-3.5 rounded-2xl border ${
            practitionerType === "PSYCHIATRIST"
              ? "bg-primary/10 border-primary"
              : "bg-card border-border active:bg-muted/50"
          }`}
        >
          <HStack space="xs" className="items-center justify-between mb-1">
            <Stethoscope
              size={20}
              color={practitionerType === "PSYCHIATRIST" ? "#4A3B6B" : "#4B4656"}
            />
            {practitionerType === "PSYCHIATRIST" && (
              <CheckCircle2 size={16} color="#4A3B6B" />
            )}
          </HStack>
          <Text
            size="sm"
            className={`font-bold ${
              practitionerType === "PSYCHIATRIST"
                ? "text-primary"
                : "text-foreground"
            }`}
          >
            Psikiater (Sp.KJ)
          </Text>
          <Text size="sm" className="text-muted-foreground font-medium text-sm mt-0.5">
            Diagnosa medis & wewenang resep obat
          </Text>
        </Pressable>
      </HStack>

    </>
  );
}
