'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '../../context/AppContext';
import {
  authService,
  getAuthErrorMessage,
  isAuthApiError,
} from '../../services/auth.service';
import { Icons } from '../../components/ui/Icons';

function getSafeRedirectPath(rawRedirect: string | null): string {
  if (!rawRedirect) return '/dashboard';
  if (rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')) {
    return rawRedirect;
  }
  return '/dashboard';
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, authLoading, loginAs } = useApp();

  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);

  const redirectTarget = getSafeRedirectPath(searchParams.get('redirect'));

  // If already authenticated, redirect to dashboard or requested protected route
  React.useEffect(() => {
    if (!authLoading && user) {
      router.replace(redirectTarget);
    }
  }, [user, authLoading, redirectTarget, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setNeedsVerification(false);

    if (!usernameOrEmail.trim()) {
      setErrorMessage('Please enter your username or email.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      const loggedUser = await authService.login(usernameOrEmail, password, 'player');
      await loginAs(loggedUser);
      router.replace(redirectTarget);
    } catch (err: unknown) {
      const message = getAuthErrorMessage(
        err,
        'Authentication failed. Please verify your credentials.'
      );
      setErrorMessage(message);

      if (
        isAuthApiError(err) &&
        err.status === 403 &&
        message.toLowerCase().includes('not verified')
      ) {
        setNeedsVerification(true);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#01101E] grid grid-cols-1 lg:grid-cols-2 text-[#F2F5F7]">
      {/* Hero Branding Left Column */}
      <div className="hidden lg:flex flex-col justify-center items-center p-12 bg-[#08172A] border-r border-[rgba(143,163,184,0.18)] text-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#6AEB87]/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#2FA95C]/5 rounded-full blur-3xl" />

        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#6AEB87] to-[#2FA95C] flex items-center justify-center text-[#01101E] font-black text-3xl shadow-2xl shadow-[#6AEB87]/30 mb-6">
          BC
        </div>
        <h2 className="text-4xl font-extrabold text-[#F2F5F7] tracking-tight leading-tight">
          Improve your<br />
          <span className="text-[#6AEB87]">batting craft.</span>
        </h2>
        <p className="mt-4 text-[#C6D2E0] max-w-sm text-base leading-relaxed">
          AI-powered gesture analysis, body pose tracking, and technique evaluation for cricket batsmen.
        </p>

        {/* Feature Highlights */}
        <div className="mt-10 grid grid-cols-2 gap-4 max-w-md w-full text-left">
          <div className="card-base bg-[#0A192C]/70 p-4">
            <span className="text-[#6AEB87] font-bold text-xs uppercase block mb-1">Pose Tracking</span>
            <span className="text-sm text-[#C6D2E0]">33-point body skeleton detection in net practice</span>
          </div>
          <div className="card-base bg-[#0A192C]/70 p-4">
            <span className="text-[#6AEB87] font-bold text-xs uppercase block mb-1">AI Technique Feedback</span>
            <span className="text-sm text-[#C6D2E0]">Shot classification, contact analysis & drill plans</span>
          </div>
        </div>
      </div>

      {/* Form Right Column */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            <div className="lg:hidden flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-lg bg-[#6AEB87] text-[#01101E] font-black flex items-center justify-center text-sm">
                BC
              </div>
              <span className="font-extrabold text-[#F2F5F7]">Batting Craft</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">Welcome back</h2>
            <p className="mt-1 text-sm text-[#8FA3B8]">Sign in to continue your cricket training.</p>
          </div>

          <form onSubmit={handleSubmit} className="card-base space-y-5" noValidate>
            {/* Username or Email Input */}
            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="login-username">
                Username or Email
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                placeholder="Username or email address"
                className="input-base"
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#C6D2E0]" htmlFor="login-password">
                  Password
                </label>
                <Link href="/forgot" className="text-xs text-[#6AEB87] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-base pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8FA3B8] hover:text-[#F2F5F7]"
                  aria-label="Toggle password visibility"
                >
                  <Icons.Eye size={18} />
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs space-y-1.5"
              >
                <p>{errorMessage}</p>
                {needsVerification && (
                  <p>
                    <Link
                      href={
                        usernameOrEmail.includes('@')
                          ? `/verify?email=${encodeURIComponent(usernameOrEmail.trim().toLowerCase())}`
                          : '/verify'
                      }
                      className="text-[#6AEB87] font-semibold hover:underline"
                    >
                      Verify email or resend verification link →
                    </Link>
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full shadow-lg shadow-[#6AEB87]/20"
            >
              {isLoading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="text-center text-sm text-[#8FA3B8]">
            New to Batting Craft?{' '}
            <Link href="/signup" className="text-[#6AEB87] font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#01101E] flex items-center justify-center text-[#8FA3B8] text-sm">
          Loading sign in...
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
