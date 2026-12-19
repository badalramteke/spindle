import { AuthForm } from '@/components/auth/AuthForm';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';

export default function RegisterPage() {
  return (
    <AuthSplitShell>
      <AuthForm mode="register" />
    </AuthSplitShell>
  );
}
