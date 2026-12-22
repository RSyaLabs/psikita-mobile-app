import { TextInput } from "react-native";

interface OtpDigitInputProps {
  value: string;
  onChange: (otp: string) => void;
  length?: number;
  disabled?: boolean;
  autoFocus?: boolean;
}

export function OtpDigitInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  autoFocus = true,
}: OtpDigitInputProps) {
  return (
    <TextInput
      accessibilityLabel={`Kode ${length} digit`}
      value={value}
      onChangeText={text => onChange(text.replace(/\D/g, "").slice(0, length))}
      keyboardType="number-pad"
      autoComplete="one-time-code"
      editable={!disabled}
      autoFocus={autoFocus}
      maxLength={length}
      className="w-full my-4 min-h-[56px] rounded-xl border border-primary bg-card text-center text-2xl font-bold text-foreground"
      style={{ letterSpacing: 6 }}
    />
  );
}
