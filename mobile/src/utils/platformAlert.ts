import { Alert, Platform, type AlertButton } from "react-native";

/**
 * Cross-platform alert helper: delegates to React Native Alert on native devices
 * and preserves action button callbacks on react-native-web where Alert.alert ignores buttons.
 */
export function showPlatformAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[],
): void {
  if (Platform.OS !== "web" || typeof window === "undefined") {
    Alert.alert(title, message, buttons);
    return;
  }

  const fullText = message ? `${title}\n\n${message}` : title;
  if (!buttons || buttons.length === 0) {
    window.alert(fullText);
    return;
  }

  const actionButton =
    buttons.find((b) => b.style === "destructive") ||
    buttons.find((b) => b.style !== "cancel") ||
    buttons[0];
  const cancelButton = buttons.find((b) => b.style === "cancel");

  if (buttons.length === 1) {
    window.alert(fullText);
    actionButton?.onPress?.();
    return;
  }

  const confirmed = window.confirm(fullText);
  if (confirmed) {
    actionButton?.onPress?.();
  } else {
    cancelButton?.onPress?.();
  }
}
