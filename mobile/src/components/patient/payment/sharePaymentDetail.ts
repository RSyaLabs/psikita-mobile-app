import { Alert, Share } from "react-native";

export async function sharePaymentDetail(value: string) {
  try {
    await Share.share({ message: value });
  } catch {
    Alert.alert("Belum bisa membagikan rincian", "Silakan coba lagi.");
  }
}
