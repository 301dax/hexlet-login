// src/features/auth/useLogin.ts
import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import { isApiError, mockLogin, type ApiError, type AuthToken, type LoginBody } from '../../../mocks/authMock';

type LoginVars = LoginBody;

export function useLogin(
  options?: UseMutationOptions<AuthToken, ApiError, LoginVars>
) {
  return useMutation<AuthToken, ApiError, LoginVars>({
    mutationFn: (vars) => mockLogin(vars),
    retry: (failureCount, error) => {
      if (!isApiError(error)) return failureCount < 2;
      if (
        error.code === 'RATE_LIMITED' ||
        error.code === 'SERVER_ERROR' ||
        error.code === 'NETWORK_ERROR' ||
        error.code === 'TIMEOUT'
      ) {
        return failureCount < 2;
      }
      return false;
    },
    retryDelay: (attempt, error) => {
      if (isApiError(error) && error.retryAfterSec) return error.retryAfterSec * 1000;
      return Math.min(1000 * 2 ** attempt, 8000);
    },
    ...options,
  });
}