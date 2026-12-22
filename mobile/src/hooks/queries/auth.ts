import { useCallback, useContext } from "react";
import {
  useMutation,
  useQueryClient,
  type MutateOptions,
  type UseMutationResult,
  type MutationFunctionContext,
} from "@tanstack/react-query";
import {
  practitionerService,
  authService,
} from "@/api";
import {
  TokenResponseDto,
  PasswordLoginDto,
  PasswordRegisterDto,
  CreatePractitionerDto,
  RequestOtpDto,
} from "@/types/api";
import {
  queryKeys,
} from "../useQueryKeys";
import {
  AuthContext,
  parseServerSession,
  useAuth,
  type AppRole,
  type AuthAttempt,
} from "../useAuth";

/**
 * Resolves the effective mobile app role for a server TokenResponseDto.
 * Pending/unverified psychologists and psychiatrists receive JWT `role: "USER"`,
 * which would otherwise default to `"patient"`. If JWT claims map to `"patient"`,
 * probe `GET /practitioner/me` with that access token to route them to the
 * practitioner dashboard cleanly.
 */
export async function resolveEffectiveAppRole(
  response: TokenResponseDto,
): Promise<AppRole | null> {
  const parsed = parseServerSession(response);
  if (!parsed) return null;
  if (parsed.user.role === "practitioner") {
    return "practitioner";
  }
  const isPractitioner =
    await practitionerService.hasPractitionerProfileForToken(
      response.accessToken,
    );
  return isPractitioner == null ? null : isPractitioner ? "practitioner" : "patient";
}


/**
 * Mutation hook for Password Login
 */
type AuthMutationInput<TVariables extends object> = {
  variables: TVariables;
  attempt: AuthAttempt;
};

type AuthMutateOptions<TVariables extends object> = MutateOptions<
  TokenResponseDto,
  Error,
  TVariables
>;

type AuthMutationResult<TVariables extends object> = UseMutationResult<
  TokenResponseDto,
  Error,
  TVariables
>;

function mapAuthMutationOptions<TVariables extends object>(
  variables: TVariables,
  options: AuthMutateOptions<TVariables> | undefined,
) {
  if (!options) {
    return undefined;
  }

  return {
    onSuccess: (
      response: TokenResponseDto,
      _input: AuthMutationInput<TVariables>,
      context: unknown,
      mutationContext: MutationFunctionContext,
    ) => options.onSuccess?.(response, variables, context, mutationContext),
    onError: (
      error: Error,
      _input: AuthMutationInput<TVariables>,
      context: unknown,
      mutationContext: MutationFunctionContext,
    ) => options.onError?.(error, variables, context, mutationContext),
    onSettled: (
      response: TokenResponseDto | undefined,
      error: Error | null,
      _input: AuthMutationInput<TVariables>,
      context: unknown,
      mutationContext: MutationFunctionContext,
    ) =>
      options.onSettled?.(response, error, variables, context, mutationContext),
  };
}



function useAuthLoginMutation<TVariables extends object>(
  login: (variables: TVariables) => Promise<TokenResponseDto>,
): AuthMutationResult<TVariables> {
  const auth = useAuth();
  const mutation = useMutation<
    TokenResponseDto,
    Error,
    AuthMutationInput<TVariables>
  >({
    mutationFn: async ({ variables, attempt }) => {
      const response = await login(variables);
      const resolvedRole = await resolveEffectiveAppRole(response);
      auth.acceptSession(response, attempt, resolvedRole ?? undefined);
      return response;
    },
  });

  const mutate = useCallback(
    (variables: TVariables, options?: AuthMutateOptions<TVariables>) => {
      mutation.mutate(
        { variables, attempt: auth.beginAuthAttempt() },
        mapAuthMutationOptions(variables, options),
      );
    },
    [auth, mutation],
  );

  const mutateAsync = useCallback(
    (variables: TVariables, options?: AuthMutateOptions<TVariables>) => {
      return mutation.mutateAsync(
        { variables, attempt: auth.beginAuthAttempt() },
        mapAuthMutationOptions(variables, options),
      );
    },
    [auth, mutation],
  );

  return {
    ...mutation,
    variables: mutation.variables?.variables,
    mutate,
    mutateAsync,
  } as AuthMutationResult<TVariables>;
}

export function useLogin() {
  return useAuthLoginMutation((dto: PasswordLoginDto) =>
    authService.loginWithPassword(dto),
  );
}

/**
 * Mutation hook for Patient Registration
 */
export function useRegisterPatient() {
  return useMutation({
    mutationFn: (dto: PasswordRegisterDto) =>
      authService.registerWithPassword(dto),
  });
}

/**
 * Mutation hook for registering a new practitioner profile
 */
export function useRegisterPractitioner() {
  const queryClient = useQueryClient();
  const auth = useContext(AuthContext);
  return useMutation({
    mutationFn: (dto: CreatePractitionerDto) =>
      practitionerService.createProfile(dto),
    onSuccess: () => {
      auth?.setAppRole?.("practitioner");
      queryClient.invalidateQueries({ queryKey: queryKeys.practitioner.all });
    },
  });
}

/**
 * Mutation hook for requesting an email OTP
 */
export function useRequestOtp() {
  return useMutation({
    mutationFn: (dto: RequestOtpDto) => authService.requestOtp(dto),
  });
}

/**
 * Mutation hook for requesting a password reset email link
 */
export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => authService.forgotPassword(email),
  });
}