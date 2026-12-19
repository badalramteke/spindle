'use client';

import { ArrowRight, Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { getRoleHomeRoute, ROLE_LABELS, SIGNUP_ROLES, type SignupRole } from '@/lib/auth/roleRoutes';
import { getSupabaseClient } from '@/lib/supabaseClient';

interface AuthFormProps {
  mode: 'login' | 'register';
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [authMethod, setAuthMethod] = useState<'password' | 'magic_link'>('password');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<SignupRole>('factory_maintenance');
  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleForgotPassword = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Enter your email address first, then click Forgot password.');
      return;
    }
    const client = getSupabaseClient();
    if (!client) {
      setErrorMessage('Supabase is not configured in .env.local.');
      return;
    }
    setSendingReset(true);
    try {
      const { error } = await client.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) {
        setErrorMessage(error.message);
      } else {
        setInfoMessage('Password reset email sent. Check your inbox.');
      }
    } finally {
      setSendingReset(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const client = getSupabaseClient();
    if (!client) {
      setErrorMessage('Supabase is not configured in .env.local.');
      return;
    }

    setSubmitting(true);
    try {
      if (authMethod === 'magic_link') {
        const { error } = await client.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: `${window.location.origin}/onboarding`,
            data:
              mode === 'register'
                ? { full_name: fullName.trim(), phone: phone.trim(), role }
                : undefined,
          },
        });
        if (error) {
          setErrorMessage(error.message);
        } else {
          setInfoMessage('Magic link sent! Open the link in your inbox to continue.');
        }
        return;
      }

      if (mode === 'register') {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/onboarding`,
            data: {
              full_name: fullName.trim(),
              phone: phone.trim(),
              role,
            },
          },
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        if (data.session) {
          router.replace('/onboarding');
        } else {
          setInfoMessage('Account created! Confirm your email from your inbox, then sign in.');
        }
        return;
      }

      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      const signedInUser = data.user;
      if (signedInUser) {
        const { data: profile } = await client
          .from('users')
          .select('role')
          .eq('id', signedInUser.id)
          .maybeSingle();

        const targetRole =
          profile?.role ?? signedInUser.user_metadata?.role ?? 'factory_maintenance';
        router.replace(getRoleHomeRoute(targetRole));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-hero bg-surface-white border border-outline-subtle p-6 sm:p-8 shadow-sm flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[36px] leading-tight tracking-tight text-on-surface">
          {mode === 'login' ? 'Welcome back' : 'Create account'}
        </h1>
        <p className="font-body text-body-sm text-slate-ink">
          {mode === 'login'
            ? 'Sign in below, or use 1-click Demo Launch.'
            : 'Choose your role below, or skip signup with 1-click Demo Launch above.'}
        </p>
      </div>

      {mode === 'login' ? null : (
        <div className="grid grid-cols-2 gap-2 text-[11px] font-label text-slate-ink -mt-1">
          <span className="rounded-lg bg-surface-warm border border-outline-subtle px-2.5 py-1.5 text-center">
            1. Account
          </span>
          <span className="rounded-lg bg-surface-warm border border-outline-subtle px-2.5 py-1.5 text-center opacity-70">
            2. Pin Gate → Go Live
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface border border-outline-subtle">
        <button
          type="button"
          onClick={() => setAuthMethod('password')}
          className={`h-9 rounded-full font-label text-label-micro inline-flex items-center justify-center gap-1.5 transition-all duration-press ${
            authMethod === 'password'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-slate-ink hover:text-on-surface'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Password</span>
        </button>
        <button
          type="button"
          onClick={() => setAuthMethod('magic_link')}
          className={`h-9 rounded-full font-label text-label-micro inline-flex items-center justify-center gap-1.5 transition-all duration-press ${
            authMethod === 'magic_link'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-slate-ink hover:text-on-surface'
          }`}
        >
          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Magic Link</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="font-label text-label-micro text-on-surface">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.in"
            className="h-11 px-4 rounded-xl border border-outline-subtle bg-surface-white text-body-sm focus:outline-none focus:border-primary"
          />
        </div>

        {authMethod === 'password' && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="password" className="font-label text-label-micro text-on-surface">
                Password
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => void handleForgotPassword()}
                  className="font-label text-label-micro text-slate-ink hover:text-on-surface underline"
                >
                  {sendingReset ? 'Sending...' : 'Forgot password?'}
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                enterKeyHint={mode === 'login' ? 'done' : 'next'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Your password' : 'At least 6 characters'}
                className="w-full h-11 pl-4 pr-11 rounded-xl border border-outline-subtle bg-surface-white text-body-sm focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-surface inline-flex items-center justify-center text-muted-ink"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        )}

        {mode === 'register' && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="full-name" className="font-label text-label-micro text-on-surface">
                Full Name
              </label>
              <input
                id="full-name"
                name="full-name"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rajesh Deshmukh"
                className="h-11 px-4 rounded-xl border border-outline-subtle bg-surface-white text-body-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="phone" className="font-label text-label-micro text-on-surface">
                  Phone
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  enterKeyHint="next"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9823010001"
                  className="h-11 px-4 rounded-xl border border-outline-subtle bg-surface-white text-body-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="role" className="font-label text-label-micro text-on-surface">
                  Account Role
                </label>
                <select
                  id="role"
                  name="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as SignupRole)}
                  className="h-11 px-3 py-2 leading-normal rounded-xl border border-outline-subtle bg-surface-white text-body-sm focus:outline-none focus:border-primary"
                >
                  {SIGNUP_ROLES.map((signupRole) => (
                    <option key={signupRole} value={signupRole}>
                      {ROLE_LABELS[signupRole]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl bg-blush-surface border border-blush-border px-3.5 py-2.5 text-body-sm text-crimson-urgent"
          >
            {errorMessage}
          </p>
        )}

        {infoMessage && (
          <p
            role="status"
            className="rounded-xl bg-mint-surface border border-live-green/30 px-3.5 py-2.5 text-body-sm text-green-ink"
          >
            {infoMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="h-12 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover active:scale-[0.98] transition-all duration-press disabled:opacity-60 font-label text-label-action inline-flex items-center justify-center gap-2 mt-1"
        >
          <span>
            {submitting
              ? 'Please wait...'
              : authMethod === 'magic_link'
                ? 'Send Magic Link'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
          </span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      <p className="text-body-sm text-slate-ink text-center pt-3 border-t border-outline-subtle">
        {mode === 'login' ? (
          <>
            New to Spindle?{' '}
            <Link href="/register" className="font-semibold text-on-surface underline">
              Create account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-on-surface underline">
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
