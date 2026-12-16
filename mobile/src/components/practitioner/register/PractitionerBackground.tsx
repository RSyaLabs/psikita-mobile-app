import {
  VStack,
  HStack,
  Text,
  Pressable,
  Input,
  InputField,
  FormControl,
  FormControlLabel,
  FormControlLabelText,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";
import type { RegisterStepRoleProps } from "./RegisterStepRole";

type Props = Pick<
  RegisterStepRoleProps,
  | "almamater"
  | "onChangeAlmamater"
  | "degree"
  | "onChangeDegree"
  | "graduationYear"
  | "onChangeGraduationYear"
  | "birthDate"
  | "onChangeBirthDate"
  | "gender"
  | "onChangeGender"
  | "npwp"
  | "onChangeNpwp"
>;

export function PractitionerBackground({
  almamater,
  onChangeAlmamater,
  degree,
  onChangeDegree,
  graduationYear,
  onChangeGraduationYear,
  birthDate,
  onChangeBirthDate,
  gender,
  onChangeGender,
  npwp,
  onChangeNpwp,
}: Props) {
  return (
    <>
      {/* Almamater / Asosiasi */}
      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-foreground">
            Pendidikan profesi (opsional)
          </FormControlLabelText>
        </FormControlLabel>
        <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
          <InputField
            placeholder="Nama institusi"
            value={almamater}
            onChangeText={onChangeAlmamater}
            className="text-sm text-foreground placeholder:text-muted-foreground"
          />
        </Input>
      </FormControl>

      <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
        <InputField accessibilityLabel="Gelar pendidikan" placeholder="Gelar pendidikan"
          value={degree} onChangeText={onChangeDegree} />
      </Input>
      <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
        <InputField accessibilityLabel="Tahun lulus" placeholder="Tahun lulus"
          keyboardType="number-pad" maxLength={4} value={graduationYear} onChangeText={onChangeGraduationYear} />
      </Input>

      {onChangeBirthDate && (
        <FormControl>
          <FormControlLabel>
            <FormControlLabelText className="text-sm font-semibold text-foreground">
              Tanggal Lahir (YYYY-MM-DD)
            </FormControlLabelText>
          </FormControlLabel>
          <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
            <InputField
              placeholder="cth: 1990-05-14"
              value={birthDate}
              onChangeText={onChangeBirthDate}
              className="text-sm text-foreground placeholder:text-muted-foreground"
            />
          </Input>
        </FormControl>
      )}

      {onChangeGender && (
        <VStack space="xs">
          <Text size="sm" className="text-sm font-semibold text-foreground mb-1">
            Jenis Kelamin
          </Text>
          <HStack space="sm">
            {[
              { val: "FEMALE" as const, label: "Perempuan" },
              { val: "MALE" as const, label: "Laki-laki" },
            ].map((g) => (
              <Pressable
                key={g.val}
                onPress={() => {
                  haptics.selection();
                  onChangeGender(g.val);
                }}
                className={`flex-1 py-2.5 rounded-xl border items-center ${
                  gender === g.val
                    ? "bg-primary/10 border-primary"
                    : "bg-card border-border"
                }`}
              >
                <Text
                  size="sm"
                  className={
                    gender === g.val
                      ? "text-primary font-bold"
                      : "text-foreground font-medium"
                  }
                >
                  {g.label}
                </Text>
              </Pressable>
            ))}
          </HStack>
        </VStack>
      )}

      {onChangeNpwp && (
        <FormControl>
          <FormControlLabel>
            <FormControlLabelText className="text-sm font-semibold text-foreground">
              Nomor NPWP (15/16 Digit)
            </FormControlLabelText>
          </FormControlLabel>
          <Input className="bg-background rounded-xl px-3.5 h-12 border-border">
            <InputField
              placeholder="cth: 092542943407000"
              keyboardType="number-pad"
              maxLength={16}
              value={npwp}
              onChangeText={onChangeNpwp}
              className="text-sm text-foreground placeholder:text-muted-foreground"
            />
          </Input>
        </FormControl>
      )}

    </>
  );
}
