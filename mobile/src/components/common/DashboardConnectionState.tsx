import React from "react";
import { ErrorState, LoadingState } from "@/components/common/AsyncState";

export interface DashboardConnectionStateProps {
  isLoading: boolean;
  hasError: boolean;
  hasData: boolean;
  onRetry: () => void;
}

export function DashboardConnectionState({
  isLoading,
  hasError,
  hasData,
  onRetry,
}: DashboardConnectionStateProps) {
  if (hasError) {
    return (
      <ErrorState
        testID="dashboard-connection-error"
        errorLabel="Sebagian informasi belum tersedia"
        description={
          hasData
            ? "Informasi terakhir tetap ditampilkan. Periksa koneksi lalu coba perbarui."
            : "Periksa koneksi internet lalu coba lagi."
        }
        retryLabel="Coba lagi"
        onRetry={onRetry}
        className="my-2"
      />
    );
  }

  return isLoading ? (
    <LoadingState
      testID="dashboard-connection-loading"
      label="Memuat informasi dashboard"
      description="Status akun dan layanan sedang diperiksa."
      className="my-2"
    />
  ) : null;
}