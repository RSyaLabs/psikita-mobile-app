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
            placeholder="Min. 8 karakter (A-Z, a-z, 0-9, !@#$)"
            placeholderTextColor="#8C829D"
            value={newPassword}
            onChangeText={(val) => {
              setNewPassword(val);
              if (errorMsg) setErrorMsg(null);
            }}
            secureTextEntry={!showPassword}
            returnKeyType="next"
            className="text-base text-foreground flex-1"
          />
          <InputSlot
            onPress={() => setShowPassword(!showPassword)}
            className="pl-2"
          >
            <Text className="text-sm font-semibold text-foreground">
              {showPassword ? "Tutup" : "Lihat"}
            </Text>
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
            className="text-base text-foreground flex-1"
          />
          <InputSlot
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            className="pl-2"
          >
            <Text className="text-sm font-semibold text-foreground">
              {showConfirmPassword ? "Tutup" : "Lihat"}
            </Text>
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
