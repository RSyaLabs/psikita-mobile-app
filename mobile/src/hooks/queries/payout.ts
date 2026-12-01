import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  payoutService,
  type PractitionerEarningsDto,
  type PractitionerTaxProfileDto,
  type PractitionerStatementItemDto,
} from "@/api/payout.service";
import {
  PayoutBankAccountStatusDto,
  SavePayoutBankAccountDto,
} from "@/types/api";
import { queryKeys } from "../useQueryKeys";

export function usePayoutBankAccountQuery() {
  return useQuery<PayoutBankAccountStatusDto>({
    queryKey: queryKeys.payout.bankAccount(),
    queryFn: () => payoutService.getMyBankAccountStatus(),
    staleTime: 60 * 1000,
  });
}

export function useMyEarningsQuery(options?: { enabled?: boolean }) {
  return useQuery<PractitionerEarningsDto>({
    queryKey: queryKeys.payout.earnings(),
    queryFn: ({ signal }) => payoutService.getMyEarnings(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
  });
}

export function useMyTaxProfileQuery(options?: { enabled?: boolean }) {
  return useQuery<PractitionerTaxProfileDto>({
    queryKey: queryKeys.payout.taxProfile(),
    queryFn: ({ signal }) => payoutService.getMyTaxProfile(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
  });
}

export function useMyStatementsQuery(options?: { enabled?: boolean }) {
  return useQuery<PractitionerStatementItemDto[]>({
    queryKey: queryKeys.payout.statements(),
    queryFn: ({ signal }) => payoutService.getMyStatements(signal),
    enabled: options?.enabled ?? true,
    staleTime: 60 * 1000,
  });
}

export function useSavePayoutBankAccountMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    PayoutBankAccountStatusDto,
    Error,
    SavePayoutBankAccountDto
  >({
    mutationFn: (dto) => payoutService.saveMyBankAccount(dto),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.payout.bankAccount(), data);
    },
  });
}
