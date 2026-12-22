import { useRef, useState } from "react";
import { TextInput } from "react-native";
import { WEB_BASE_URL } from "@/api/client";
import { authService } from "@/api/auth.service";
import { Button, ButtonText, Text, VStack } from "@/components/ui";
import { activationToken } from "./activation";

export function ActivateInApp({ email, onSuccess }: { email?: string; onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function submit(resend = false) {
    if (lock.current) return;
    const token = activationToken(link, WEB_BASE_URL);
    if (!resend && !token) {
      setNotice("Salin tautan aktivasi lengkap dari email SeraPhany.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      if (resend && email) {
        await authService.resendActivation(email);
        setLink("");
        setNotice("Periksa email dan gunakan tautan terbaru.");
      } else if (token) {
        await authService.confirmActivation(token);
        setLink("");
        onSuccess();
      }
    } catch {
      setNotice(resend ? "Email belum bisa dikirim. Coba lagi nanti."
        : "Aktivasi belum terkonfirmasi. Coba masuk jika tautan sudah digunakan, atau gunakan tautan terbaru.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <VStack space="sm" className="w-full">
    {!open ? (
      <Button variant="link" className="min-h-[48px]" onPress={() => setOpen(true)}>
        <ButtonText>Gunakan tautan aktivasi</ButtonText>
      </Button>
    ) : <>
      <Text>Salin tautan aktivasi dari email Anda dan tempel di sini. Jangan bagikan tautan ini.</Text>
      <TextInput accessibilityLabel="Tautan aktivasi" placeholder="Tempel tautan aktivasi"
        className="rounded-xl border border-border px-3 h-12 text-foreground"
        autoCapitalize="none" autoCorrect={false} autoComplete="off" secureTextEntry
        importantForAutofill="no" editable={!busy} value={link} onChangeText={setLink} maxLength={256} />
      <Button isDisabled={busy} onPress={() => void submit()}>
        <ButtonText>{busy ? "Memproses…" : "Aktifkan akun"}</ButtonText>
      </Button>
    </>}
    {email && <Button variant="outline" isDisabled={busy} onPress={() => void submit(true)}>
      <ButtonText>Kirim ulang email aktivasi</ButtonText>
    </Button>}
    {notice && <Text accessibilityLiveRegion="polite">{notice}</Text>}
  </VStack>;
}
