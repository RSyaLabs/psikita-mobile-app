import { useCallback } from "react";
import { Alert, BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";

export function useEditorExit(changed: boolean, close: () => void) {
  const requestExit = useCallback(() => {
    if (!changed) {
      close();
      return;
    }
    Alert.alert("Keluar tanpa menyimpan?", "Perubahan di halaman ini akan hilang.", [
      { text: "Lanjut mengisi", style: "cancel" },
      { text: "Buang perubahan", style: "destructive", onPress: close },
    ]);
  }, [changed, close]);

  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener("hardwareBackPress", () => {
        requestExit();
        return true;
      });
      return () => listener.remove();
    }, [requestExit]),
  );

  return requestExit;
}
