import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import {
  payoutService,
  type PractitionerEarningsDto,
  type PractitionerTaxProfileDto,
  type PractitionerStatementItemDto,
} from "@/api/payout.service";
import {
  PayoutBankAccountStatusDto,
  SavePayoutBankAccountDto,
  SavePayoutBankAccountResponseDto,
} from "@/types/api";
import { queryKeys } from "../useQueryKeys";

const shouldRetryPayoutRead = (failureCount: number, error: unknown): boolean => {
  if (error instanceof ApiError && (error.statusCode === 403 || error.statusCode === 404)) {
    return false;
  }
  return failureCount < 2;
};

export function usePayoutBankAccountQuery(options?: { enabled?: boolean }) {
  return useQuery<PayoutBankAccountStatusDto>({
    queryKey: queryKeys.payout.bankAccount(),
    queryFn: ({ signal }) => payoutService.getMyBankAccountStatus(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
    retry: shouldRetryPayoutRead,
  });
}

export function useMyEarningsQuery(options?: { enabled?: boolean }) {
  return useQuery<PractitionerEarningsDto>({
    queryKey: queryKeys.payout.earnings(),
    queryFn: ({ signal }) => payoutService.getMyEarnings(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
    retry: shouldRetryPayoutRead,
  });
}

export function useMyTaxProfileQuery(options?: { enabled?: boolean }) {
  return useQuery<PractitionerTaxProfileDto>({
    queryKey: queryKeys.payout.taxProfile(),
    queryFn: ({ signal }) => payoutService.getMyTaxProfile(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
    retry: shouldRetryPayoutRead,
  });
}

export function useMyStatementsQuery(options?: { enabled?: boolean }) {
  return useQuery<PractitionerStatementItemDto[]>({
    queryKey: queryKeys.payout.statements(),
    queryFn: ({ signal }) => payoutService.getMyStatements(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
    retry: shouldRetryPayoutRead,
  });
}

export function useSavePayoutBankAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    SavePayoutBankAccountResponseDto,
    Error,
    SavePayoutBankAccountDto
  >({
    mutationFn: (dto) => payoutService.saveMyBankAccount(dto),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.payout.bankAccount(),
      });
    },
  });
}
