export type LoginBody = { email: string; password: string };

export type AuthToken = {
  accessToken: string;
  refreshToken: string;
  userId: string;
};

export type FieldError =
  | { field: 'email'; message: string }
  | { field: 'password'; message: string }
  | { field: 'otp'; message: string };

export type CredFieldError = Extract<FieldError, { field: 'email' | 'password' }>;
export type OtpFieldError  = Extract<FieldError, { field: 'otp' }>;

export type OtpChallenge = {
  sessionId: string;
  otpLength: number;          // 6
  method: 'sms' | 'email';
  destination: string;
  attemptsLeft: number;
  cooldownSec?: number;
  expiresAt: number;          // timestamp (ms)
};

export type ApiErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'
  | 'MAINTENANCE'
  | 'UNAUTHORIZED'
  | 'BLOCKED'
  | 'REQUIRE_2FA'
  | 'PASSWORD_EXPIRED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'OTP_INVALID'
  | 'OTP_EXPIRED';

export type ApiError = {
  status: number;
  code: ApiErrorCode;
  message: string;
  fieldErrors?: FieldError[];
  retryAfterSec?: number;
  challenge?: OtpChallenge;
};

export function isApiError(e: unknown): e is ApiError {
  return !!e && typeof e === 'object' && 'code' in e && 'status' in e;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const randomBetween = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

function createError(error: ApiError): never {
  throw error;
}

function parseCase(email: string): string | null {
  const local = email.split('@')[0] ?? '';
  return local.startsWith('case-') ? local.slice('case-'.length) : null;
}

// --- in-memory OTP storage
type OtpSession = {
  expected: string;
  attemptsLeft: number;
  expiresAt: number;     // ms
  lastResendAt?: number; // ms
  destination: string;
};
const otpStore = new Map<string, OtpSession>();

// --- LOGIN
export async function mockLogin(
  body: LoginBody,
  opts?: { minLatencyMs?: number; maxLatencyMs?: number }
): Promise<AuthToken> {
  const min = opts?.minLatencyMs ?? 400;
  const max = opts?.maxLatencyMs ?? 900;
  await delay(randomBetween(min, max));

  const emailRx = /^\S+@\S+\.\S+$/;
  if (!emailRx.test(body.email) || !body.password) {
    createError({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Проверьте корректность полей',
      fieldErrors: [
        !emailRx.test(body.email)
          ? { field: 'email', message: 'Некорректный email' }
          : undefined,
        !body.password
          ? { field: 'password', message: 'Пароль обязателен' }
          : undefined,
      ].filter(Boolean) as FieldError[],
    });
  }

  const c = parseCase(body.email)?.toLowerCase();

  switch (c) {
    case '401':
      createError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Неверный email или пароль',
        fieldErrors: [{ field: 'password', message: 'Проверьте пароль' }],
      });
    case '422':
      createError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Серверная валидация не пройдена',
        fieldErrors: [
          { field: 'email', message: 'Такой пользователь не найден' },
          { field: 'password', message: 'Слишком короткий пароль' },
        ],
      });
    case '429':
      createError({
        status: 429,
        code: 'RATE_LIMITED',
        message: 'Слишком много попыток. Попробуйте позже.',
        retryAfterSec: 15,
      });
    case '423':
      createError({
        status: 423,
        code: 'BLOCKED',
        message: 'Аккаунт временно заблокирован. Обратитесь в поддержку.',
      });
    case '403-2fa': {
      // генерируем OTP-сессию
      const sessionId = 'sess_' + Math.random().toString(36).slice(2);
      const expected = '131311'; // <-- верный код
      const expiresAt = Date.now() + 2 * 60_000; // 2 минуты
      otpStore.set(sessionId, {
        expected,
        attemptsLeft: 3,
        expiresAt,
        destination: '+7 *** ***-12-34',
      });
      createError({
        status: 403,
        code: 'REQUIRE_2FA',
        message: 'Требуется подтверждение через 2FA',
        challenge: {
          sessionId,
          otpLength: 6,
          method: 'sms',
          destination: '+7 *** ***-12-34',
          attemptsLeft: 3,
          cooldownSec: 30,
          expiresAt,
        },
      });
    }
    case '409':
      createError({
        status: 409,
        code: 'PASSWORD_EXPIRED',
        message: 'Пароль просрочен. Требуется сброс.',
      });
    case '503':
      createError({
        status: 503,
        code: 'MAINTENANCE',
        message: 'Технические работы. Попробуйте позже.',
      });
    case '500':
      createError({
        status: 500,
        code: 'SERVER_ERROR',
        message: 'Внутренняя ошибка. Мы уже чиним.',
      });
    case 'timeout':
      await delay(5_000);
      createError({
        status: 0,
        code: 'TIMEOUT',
        message: 'Истек таймаут ожидания ответа',
      });
    case 'network':
      createError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Сетевая ошибка. Проверьте соединение.',
      });
  }

  // успешный логин без 2FA
  return {
    accessToken: 'mock_access_' + Math.random().toString(36).slice(2),
    refreshToken: 'mock_refresh_' + Math.random().toString(36).slice(2),
    userId: 'user_' + Date.now().toString(36),
  };
}

// --- VERIFY OTP (6 знаков)
export async function mockVerifyOtp(
  data: { sessionId: string; otp: string },
  opts?: { minLatencyMs?: number; maxLatencyMs?: number }
): Promise<AuthToken> {
  const min = opts?.minLatencyMs ?? 250;
  const max = opts?.maxLatencyMs ?? 600;
  await delay(randomBetween(min, max));

  // 6-значные тестовые коды
  if (data.otp === '999999') {
    createError({ status: 500, code: 'SERVER_ERROR', message: 'Внутренняя ошибка' });
  }
  if (data.otp === '555555') {
    createError({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Слишком много попыток. Попробуйте позже.',
      retryAfterSec: 10,
    });
  }
  if (data.otp === '777777') {
    createError({
      status: 410,
      code: 'OTP_EXPIRED',
      message: 'Срок действия кода истёк',
    });
  }

  const sess = otpStore.get(data.sessionId);
  if (!sess || Date.now() > sess.expiresAt) {
    otpStore.delete(data.sessionId);
    createError({
      status: 410,
      code: 'OTP_EXPIRED',
      message: 'Срок действия кода истёк',
    });
  }

  if (data.otp !== sess!.expected) {
    sess!.attemptsLeft -= 1;
    if (sess!.attemptsLeft <= 0) {
      otpStore.delete(data.sessionId);
      createError({
        status: 423,
        code: 'BLOCKED',
        message: 'Слишком много неверных попыток. Аккаунт временно заблокирован.',
      });
    }
    createError({
      status: 422,
      code: 'OTP_INVALID',
      message: 'Неверный код',
      fieldErrors: [{ field: 'otp', message: `Осталось попыток: ${sess!.attemptsLeft}` }],
      challenge: {
        sessionId: data.sessionId,
        otpLength: 6,
        method: 'sms',
        destination: sess!.destination,
        attemptsLeft: sess!.attemptsLeft,
        expiresAt: sess!.expiresAt,
      },
    });
  }

  // успех
  otpStore.delete(data.sessionId);
  return {
    accessToken: 'mock_access_' + Math.random().toString(36).slice(2),
    refreshToken: 'mock_refresh_' + Math.random().toString(36).slice(2),
    userId: 'user_' + Date.now().toString(36),
  };
}

// --- RESEND OTP с кулдауном
export async function mockResendOtp(
  data: { sessionId: string },
  opts?: { cooldownSec?: number }
): Promise<{ challenge: OtpChallenge }> {
  await delay(randomBetween(200, 500));
  const sess = otpStore.get(data.sessionId);
  const cooldown = (opts?.cooldownSec ?? 30) * 1000;

  if (!sess) {
    createError({ status: 410, code: 'OTP_EXPIRED', message: 'Сессия истекла' });
  }

  const now = Date.now();
  if (sess!.lastResendAt && now - sess!.lastResendAt < cooldown) {
    const remain = Math.ceil((cooldown - (now - sess!.lastResendAt)) / 1000);
    createError({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Слишком часто. Попробуйте позже.',
      retryAfterSec: remain,
      challenge: {
        sessionId: data.sessionId,
        otpLength: 6,
        method: 'sms',
        destination: sess!.destination,
        attemptsLeft: sess!.attemptsLeft,
        expiresAt: sess!.expiresAt,
      },
    });
  }

  // "отправили" новый код
  sess!.expected = '131311'; // <-- верный код после ресенда
  sess!.attemptsLeft = Math.max(sess!.attemptsLeft, 3);
  sess!.expiresAt = now + 2 * 60_000;
  sess!.lastResendAt = now;

  return {
    challenge: {
      sessionId: data.sessionId,
      otpLength: 6,
      method: 'sms',
      destination: sess!.destination,
      attemptsLeft: sess!.attemptsLeft,
      cooldownSec: 30,
      expiresAt: sess!.expiresAt,
    },
  };
}