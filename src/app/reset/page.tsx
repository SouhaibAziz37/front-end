'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { authService, getAuthErrorMessage } from '../../services/auth.service';
import { Icons } from '../../components/ui/Icons';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlToken = searchParams.get('token')?.trim() || '';

  const [token, setToken] = useState(urlToken);
  const [showTokenInput, setShowTokenInput] = useState(!urlToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (urlToken) {
      setToken(urlToken);
      setShowTokenInput(false);
    } else {
      setShowTokenInput(true);
    }
  }, [urlToken]);

  const rules = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    num: /\d/.test(password),
    sym: /[^A-Za-z0-9]/.test(password),
  };
  const isPasswordValid = Object.values(rules).every(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token.trim()) {
      setShowTokenInput(true);
      setError('Password reset token is missing. Open the link from your email or enter your reset token.');
      return;
    }
    if (!isPasswordValid) {
      setError('Password does not meet the security criteria.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await authService.resetPassword(token, password);
      router.push('/done');
    } catch (err: unknown) {
      setShowTokenInput(true);
      setError(
        getAuthErrorMessage(err, 'Failed to reset password. Please check your reset token or request a new link.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#01101E] flex items-center justify-center p-6 text-[#F2F5F7]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">Set a new password</h2>
          <p className="mt-1 text-sm text-[#8FA3B8]">Choose a strong password you haven’t used before.</p>
        </div>

        <form onSubmit={handleSubmit} className="card-base space-y-4" noValidate>
          {showTokenInput && (
            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="r-token">
                Reset Token
              </label>
              <input
                id="r-token"
                type="text"
                placeholder="Paste reset token from your email"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="input-base"
              />
              {!urlToken && (
                <p className="mt-1 text-[11px] text-[#8FA3B8]">
                  Open the link from your reset email, or paste the token above.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="r-pass">
              New Password
            </label>
            <div className="relative">
              <input
                id="r-pass"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Enter new password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-base pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8FA3B8] hover:text-[#F2F5F7]"
                aria-label="Toggle password"
              >
                <Icons.Eye size={18} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-xs text-[#8FA3B8] bg-[#08172A] p-2.5 rounded-xl border border-[rgba(143,163,184,0.1)]">
            <span className={rules.length ? 'text-[#6AEB87] font-semibold flex items-center gap-1' : 'flex items-center gap-1'}>
              {rules.length ? '✓' : '•'} 8+ characters
            </span>
            <span className={rules.upper ? 'text-[#6AEB87] font-semibold flex items-center gap-1' : 'flex items-center gap-1'}>
              {rules.upper ? '✓' : '•'} Uppercase letter
            </span>
            <span className={rules.num ? 'text-[#6AEB87] font-semibold flex items-center gap-1' : 'flex items-center gap-1'}>
              {rules.num ? '✓' : '•'} Number (0-9)
            </span>
            <span className={rules.sym ? 'text-[#6AEB87] font-semibold flex items-center gap-1' : 'flex items-center gap-1'}>
              {rules.sym ? '✓' : '•'} Symbol (!@#$)
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="r-conf">
              Confirm Password
            </label>
            <input
              id="r-conf"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-base"
            />
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs space-y-1">
              <p>{error}</p>
              <p>
                <Link href="/forgot" className="text-[#6AEB87] font-semibold hover:underline">
                  Request a new reset link →
                </Link>
              </p>
            </div>
          )}

          <button type="submit" disabled={isLoading} className="btn-primary w-full shadow-lg shadow-[#6AEB87]/20">
            {isLoading ? 'Updating...' : 'Reset password'}
          </button>
        </form>

        <p className="text-center text-sm text-[#8FA3B8]">
          <Link href="/login" className="text-[#6AEB87] font-semibold hover:underline">
            Cancel and back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#01101E] flex items-center justify-center text-[#8FA3B8] text-sm">
          Loading password reset...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
