import React, { memo } from 'react';
import { Form, Input, Button, Space, Typography, Flex } from 'antd';
import type { OtpChallenge, OtpFieldError } from '../../../mocks/authMock';
import { useSecondsLeft } from '../hooks/useSecondsLeft';
import { useExpiredRef } from '../hooks/useExpiredRef';

const { Text, Title } = Typography;

type Values = { otp: string };

type Props = {
  challenge: OtpChallenge;
  loading?: boolean;                  // загрузка verify
  verified?: boolean;                 // true после успешной верификации
  onSubmit: (values: Values) => void; // verify
  onBack: () => void;
  onResend: () => void;               // запрос нового кода
  onContinue: () => void;             // продолжить после verify
  fieldErrors?: OtpFieldError[];
};

function OtpForm({
  challenge,
  loading,
  verified,
  onSubmit,
  onBack,
  onResend,
  onContinue,
  fieldErrors,
}: Props) {
  const [form] = Form.useForm<Values>();

  React.useEffect(() => {
    if (!fieldErrors?.length) return;
    form.setFields(fieldErrors.map((fe) => ({ name: 'otp' as const, errors: [fe.message] })));
  }, [fieldErrors, form]);

  React.useEffect(() => {
    form.resetFields();
  }, [challenge.sessionId]); // eslint-disable-line
  const expiredRef = useExpiredRef(challenge.expiresAt);

  const onEditCode = React.useCallback(
    (value: string) => {
      if (
        value.length === challenge.otpLength &&
        !expiredRef.current &&
        !verified &&
        !loading
      ) {
        form.submit();
      }
    },
    [form, challenge.otpLength, expiredRef, verified, loading]
  );

  return (
    <>
      <Flex vertical gap={4} style={{ position: 'relative', marginBottom: 24 }}>
        <Button type="text" onClick={onBack} style={{ position: 'absolute', left: 0, top: 0 }}>
          ←
        </Button>
        <Title style={{ textAlign: 'center', margin: '20px 0' }} level={3}>
          Company
        </Title>
        <Title style={{ textAlign: 'center' }} level={3}>
          Two-Factor Authentication
        </Title>
        <Text style={{ textAlign: 'center' }}>
          Enter the {challenge.otpLength}-digit code from the Google Authenticator app
        </Text>
      </Flex>

      <Form form={form} layout="vertical" onFinish={onSubmit} disabled={loading} initialValues={{ otp: '' }}>
        <Form.Item
          name="otp"
          label="Код из сообщения"
          rules={[
            { required: true, message: 'Введите код' },
            { len: challenge.otpLength, message: `Код должен содержать ${challenge.otpLength} цифр` },
          ]}
        >
          <Input.OTP
            style={{ display: 'flex', justifyContent: 'space-between' }}
            onChange={onEditCode}
            length={challenge.otpLength}
            size="large"
            inputMode="numeric"
          />
        </Form.Item>

        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          <OtpPrimaryButton
            expiresAt={challenge.expiresAt}
            verified={!!verified}
            loading={!!loading && !verified}
            onResend={onResend}
            onContinue={onContinue}
          />
        </Space>
      </Form>
    </>
  );
}

export default memo(OtpForm);
const OtpPrimaryButton = React.memo(function OtpPrimaryButton(props: {
  expiresAt?: number | null;
  verified: boolean;
  loading: boolean;
  onResend: () => void;
  onContinue: () => void;
}) {
  const left = useSecondsLeft(props.expiresAt ?? null);
  const expired = (props.expiresAt ?? 0) > 0 ? left <= 0 : false;

  const label = props.verified ? 'Продолжить' : expired ? 'Получить новый' : 'Продолжить';
  const disabled = !props.verified && !expired; // до verify и до экспирации — disabled
  const onClick = props.verified ? props.onContinue : props.onResend;

  return (
    <Button
      type="primary"
      block
      size="large"
      loading={props.loading}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </Button>
  );
});