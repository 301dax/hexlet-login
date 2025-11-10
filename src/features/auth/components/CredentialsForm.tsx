import React from 'react';
import { Form, Input, Button, Typography, Flex } from 'antd';
import type { CredFieldError } from '../../../mocks/authMock';

const { Text, Title } = Typography;

type Values = { email: string; password: string };

type Props = {
  loading?: boolean;
  onSubmit: (values: Values) => void;
  fieldErrors?: CredFieldError[];
  helperNote?: React.ReactNode;
  initial?: Partial<Values>;
  goBack?: () => void;
};

export function CredentialsForm({
  loading,
  onSubmit,
  fieldErrors,
  helperNote,
  initial,
}: Props) {
  const [form] = Form.useForm<Values>();

  React.useEffect(() => {
    if (!fieldErrors?.length) return;

    form.setFields(
      fieldErrors.map((fe) => ({
        name: fe.field,
        errors: [fe.message],
      }))
    );
  }, [fieldErrors, form]);

  return (
    <Flex vertical gap={24}>
        <Flex vertical gap={4} style={{position: 'relative'}}>
            <Title style={{textAlign: 'center', margin: '20px 0'}} level={3}>
                Company
            </Title>
            <Title style={{textAlign: 'center'}} level={3}>
                Sign in to your account to continue
            </Title>
        </Flex>

        <Form
      form={form}
      layout="vertical"
      onFinish={onSubmit}
      disabled={loading}
      initialValues={{ email: '', password: '', ...initial }}
    >
      <Form.Item
        name="email"
        label="Email"
        rules={[
          { required: true, message: 'Введите email' },
          { type: 'email' as const, message: 'Некорректный email' },
        ]}
      >
        <Input placeholder="user@example.com" autoComplete="email" />
      </Form.Item>

      <Form.Item
        name="password"
        label="Пароль"
        rules={[{ required: true, message: 'Введите пароль' }]}
      >
        <Input.Password placeholder="••••••••" autoComplete="current-password" />
      </Form.Item>

      <Button type="primary" htmlType="submit" loading={loading} block size="large">
        Войти
      </Button>

      {helperNote && (
        <div style={{ marginTop: 12 }}>
          <Text type="secondary">{helperNote}</Text>
        </div>
      )}
    </Form>
    </Flex>
  );
}