import * as React from 'react';
import { Flex, message } from 'antd';
import { CredentialsForm } from '../features/auth/components/CredentialsForm';
import OtpForm from '../features/auth/components/OtpForm';
import { useLogin } from '../features/auth/hooks/useLogin';
import { useVerifyOtp } from '../features/auth/hooks/useVerifyOtp';
import { useResendOtp } from '../features/auth/hooks/useResendOtp';
import type {
  ApiError,
  CredFieldError,
  FieldError,
  OtpChallenge,
  OtpFieldError,
  AuthToken,
} from '../mocks/authMock';

type Step = 'credentials' | 'otp';

const isCredFieldError = (fe: FieldError): fe is CredFieldError =>
  fe.field === 'email' || fe.field === 'password';

const isOtpFieldError = (fe: FieldError): fe is OtpFieldError => fe.field === 'otp';

export default function AuthPage() {
  const [step, setStep] = React.useState<Step>('credentials');

  const [credFieldErrors, setCredFieldErrors] = React.useState<CredFieldError[] | undefined>();
  const [otpFieldErrors, setOtpFieldErrors] = React.useState<OtpFieldError[] | undefined>();

  const [challenge, setChallenge] = React.useState<OtpChallenge | null>(null);

  const [otpVerified, setOtpVerified] = React.useState(false);
  const [tokenAfterOtp, setTokenAfterOtp] = React.useState<AuthToken | null>(null);

  // LOGIN
  const login = useLogin({
    onMutate: () => {
      setCredFieldErrors(undefined);
    },
    onError: (err: ApiError) => {
      if (err.code === 'REQUIRE_2FA' && err.challenge) {
        setChallenge(err.challenge);
        setStep('otp');
        setOtpFieldErrors(undefined);
        setOtpVerified(false);
        setTokenAfterOtp(null);
        return;
      }
      if (err.fieldErrors?.length) {
        const onlyCred = err.fieldErrors.filter(isCredFieldError);
        setCredFieldErrors(onlyCred.length ? onlyCred : undefined);
      }
    },
    onSuccess: (data) => {
      console.info('Logged in:', data);
      message.success('Вы вошли в систему');
    },
  });

  // VERIFY OTP
  const verifyOtp = useVerifyOtp({
    onMutate: () => {
      setOtpFieldErrors(undefined);
    },
    onError: (err) => {
      if (err.fieldErrors?.length) {
        const onlyOtp = err.fieldErrors.filter(isOtpFieldError);
        setOtpFieldErrors(onlyOtp.length ? onlyOtp : undefined);
      }
      if (err.challenge) {
        setChallenge(err.challenge);
      }
    },
    onSuccess: (data) => {
      setOtpVerified(true);
      setTokenAfterOtp(data);
      message.success('Код подтверждён');
    },
  });

  // RESEND OTP
  const resendOtp = useResendOtp({
    onError: (err) => {
      if (err.challenge) setChallenge(err.challenge);
      if (err.retryAfterSec) {
        message.error(`Слишком часто. Попробуйте через ${err.retryAfterSec} сек.`);
      }
    },
    onSuccess: (res) => {
      setChallenge(res.challenge);
      setOtpVerified(false);
      setTokenAfterOtp(null);
      message.success('Код отправлен снова');
    },
  });

  const handleBack = React.useCallback(() => {
    setStep('credentials');
    setChallenge(null);
    setOtpFieldErrors(undefined);
    setOtpVerified(false);
    setTokenAfterOtp(null);
  }, []);

  const handleVerify = React.useCallback(
    (v: { otp: string }) => {
      if (!challenge) return;
      verifyOtp.mutate({ sessionId: challenge.sessionId, otp: v.otp });
    },
    [verifyOtp, challenge?.sessionId]
  );

  const handleResend = React.useCallback(() => {
    if (!challenge) return;
    resendOtp.mutate({ sessionId: challenge.sessionId });
  }, [resendOtp, challenge?.sessionId]);

  const handleContinue = React.useCallback(() => {
    if (tokenAfterOtp) {
      console.info('Finalize login with token:', tokenAfterOtp);
    }
    message.success('Вы вошли в систему');
    // navigate('/app') при необходимости
  }, [tokenAfterOtp]);

  return (
    <Flex justify="center" align="center" style={{ height: '100%' }}>
      <div style={{ width: 440, backgroundColor: 'white', padding: 32 }}>
        {step === 'credentials' ? (
          <CredentialsForm
            loading={login.isPending}
            onSubmit={(v) => login.mutate(v)}
            fieldErrors={credFieldErrors}
            helperNote={
              <>
                Для проверки 2FA используйте <code>case-403-2fa@mock.dev</code>.<br />
              </>
            }
          />
        ) : (
          challenge && (
            <OtpForm
              challenge={challenge}
              loading={verifyOtp.isPending}
              verified={otpVerified}
              onSubmit={handleVerify}
              onBack={handleBack}
              onResend={handleResend}
              onContinue={handleContinue}
              fieldErrors={otpFieldErrors}
            />
          )
        )}
      </div>
    </Flex>
  );
}