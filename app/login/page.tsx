import { AuthForm } from '@/components/auth/AuthForm';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { EvaluatorQuickAccess } from '@/components/auth/EvaluatorQuickAccess';

export default function LoginPage() {
  return (
    <AuthSplitShell>
      <div className="w-full flex flex-col items-center gap-3">
        <AuthForm mode="login" />
        <EvaluatorQuickAccess />
      </div>
    </AuthSplitShell>
  );
}
