import { Eye, EyeOff } from "lucide-react-native";
import {
  Text,
  Heading,
  VStack,
  Button,
  ButtonText,
  ButtonSpinner,
  Input,
  InputField,
  InputSlot,
  FormControl,
  FormControlLabel,
  FormControlLabelText,
} from "@/components/ui";
import { PASSWORD_REQUIREMENT_HINT } from "@/utils/validation";
import type { usePasswordReset } from "./usePasswordReset";

export function NewPasswordForm({
  params,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  showPassword,
  setShowPassword,
  showConfirmPassword,
  setShowConfirmPassword,
  errorMsg,
  setErrorMsg,
  isSubmitting,
  handleSaveNewPassword,
}: Pick<ReturnType<typeof usePasswordReset>,
  "params" | "newPassword" | "setNewPassword" | "confirmPassword" | "setConfirmPassword" | "showPassword" | "setShowPassword" | "showConfirmPassword" | "setShowConfirmPassword" | "errorMsg" | "setErrorMsg" | "isSubmitting" | "handleSaveNewPassword"
>) {
  return (
    <VStack space="md">
      <VStack space="sm" className="pb-2">
        <Heading
          level={1}
          size="2xl"
          bold
          className="text-foreground tracking-tight"
        >
          Buat Kata Sandi Baru
        </Heading>
        <Text className="text-sm text-muted-foreground leading-relaxed">
          {params.token
            ? "Tautan pemulihan kata sandi terverifikasi. Buat kata sandi baru untuk akun Anda."
            : "Kode OTP terverifikasi. Masukkan kata sandi baru untuk akun Anda."}
        </Text>
      </VStack>

      {/* Password Baru */}
      <FormControl isRequired>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-foreground mb-1">
            Kata Sandi Baru
          </FormControlLabelText>
        </FormControlLabel>
        <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
          <InputField
            placeholder="Buat kata sandi"
            placeholderTextColor="#8C829D"
            value={newPassword}
            onChangeText={(val) => {
              setNewPassword(val);
              if (errorMsg) setErrorMsg(null);
            }}
            secureTextEntry={!showPassword}
            returnKeyType="next"
            className="text-base text-foreground flex-1 min-w-0"
          />
          <InputSlot
            onPress={() => setShowPassword(!showPassword)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
            className="w-12 h-12 shrink-0"
          >
            {showPassword ? <EyeOff size={20} color="#4A3B6B" /> : <Eye size={20} color="#4A3B6B" />}
          </InputSlot>
        </Input>
        <Text className="text-sm text-muted-foreground mt-1.5">
          {PASSWORD_REQUIREMENT_HINT}
        </Text>
      </FormControl>

      {/* Konfirmasi Password Baru */}
      <FormControl isRequired>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-foreground mb-1">
            Konfirmasi Kata Sandi Baru
          </FormControlLabelText>
        </FormControlLabel>
        <Input className="h-[52px] rounded-xl border-[1.5px] border-[#D6CFC7] bg-white px-4">
          <InputField
            placeholder="Ulangi kata sandi baru"
            placeholderTextColor="#8C829D"
            value={confirmPassword}
            onChangeText={(val) => {
              setConfirmPassword(val);
              if (errorMsg) setErrorMsg(null);
            }}
            secureTextEntry={!showConfirmPassword}
            returnKeyType="done"
            onSubmitEditing={handleSaveNewPassword}
            className="text-base text-foreground flex-1 min-w-0"
          />
          <InputSlot
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            accessibilityRole="button"
            accessibilityLabel={showConfirmPassword ? "Sembunyikan konfirmasi kata sandi" : "Lihat konfirmasi kata sandi"}
            className="w-12 h-12 shrink-0"
          >
            {showConfirmPassword ? <EyeOff size={20} color="#4A3B6B" /> : <Eye size={20} color="#4A3B6B" />}
          </InputSlot>
        </Input>
      </FormControl>

      {/* Submit New Password */}
      <Button
        size="lg"
        disabled={isSubmitting}
        onPress={handleSaveNewPassword}
        className="w-full h-[52px] rounded-xl bg-primary active:opacity-90 flex-row items-center justify-center mt-2 shadow-sm"
      >
        {isSubmitting ? (
          <ButtonSpinner className="text-primary-foreground" />
        ) : (
          <ButtonText className="text-primary-foreground font-bold text-base">
            Simpan Kata Sandi Baru
          </ButtonText>
        )}
      </Button>
    </VStack>
  );
}
