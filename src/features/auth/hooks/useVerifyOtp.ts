// src/features/auth/useVerifyOtp.ts
import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import { type ApiError, type AuthToken, mockVerifyOtp } from '../../../mocks/authMock';

type Vars = { sessionId: string; otp: string };

export function useVerifyOtp(
  options?: UseMutationOptions<AuthToken, ApiError, Vars>
) {
  return useMutation<AuthToken, ApiError, Vars>({
    mutationFn: (vars) => mockVerifyOtp(vars),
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