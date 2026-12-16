import React from "react";
import { LoadingState, ErrorState } from "@/components/common/AsyncState";

export function JoiningRoom({ failed, retry, back }: {
  failed: boolean;
  retry: () => void;
  back: () => void;
}) {
  if (failed) {
    return (
      <ErrorState
        fullScreen
        onBack={back}
        label="Belum bisa masuk sesi. Periksa koneksi dan status pembayaran."
        retryLabel="Coba lagi"
        onRetry={retry}
      />
    );
  }
  return <LoadingState fullScreen onBack={back} label="Memeriksa akses sesi" />;
}
