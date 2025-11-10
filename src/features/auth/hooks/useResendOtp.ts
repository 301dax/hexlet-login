// src/features/auth/useResendOtp.ts
import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import { type ApiError, mockResendOtp, type OtpChallenge } from '../../../mocks/authMock';

type Vars = { sessionId: string };

export function useResendOtp(
  options?: UseMutationOptions<{ challenge: OtpChallenge }, ApiError, Vars>
) {
  return useMutation<{ challenge: OtpChallenge }, ApiError, Vars>({
    mutationFn: (vars) => mockResendOtp(vars),
    retry: (failureCount, error) => {
      if (error?.code === 'SERVER_ERROR') return failureCount < 2;
      if (error?.code === 'RATE_LIMITED') return failureCount < 2;
      return false;
    },
    retryDelay: (attempt, error) => {
      if (error?.retryAfterSec) return error.retryAfterSec * 1000;
      return Math.min(1000 * 2 ** attempt, 8000);
    },
    ...options,
  });
}