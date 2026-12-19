import { AuthForm } from '@/components/auth/AuthForm';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';
import { EvaluatorQuickAccess } from '@/components/auth/EvaluatorQuickAccess';

export default function RegisterPage() {
  return (
    <AuthSplitShell>
      <div className="w-full flex flex-col items-center gap-3">
        <EvaluatorQuickAccess />
        <div className="w-full max-w-md flex items-center gap-3 px-2">
          <span className="h-px flex-1 bg-outline-subtle" aria-hidden="true" />
          <span className="font-label text-[11px] uppercase tracking-wider text-muted-ink">
            Or create your own account
          </span>
          <span className="h-px flex-1 bg-outline-subtle" aria-hidden="true" />
        </div>
        <AuthForm mode="register" />
      </div>
    </AuthSplitShell>
  );
}
