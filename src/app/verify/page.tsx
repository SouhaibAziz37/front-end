'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useApp } from '../../context/AppContext';
import { authService, getAuthErrorMessage } from '../../services/auth.service';

type VerificationState = 'idle' | 'verifying' | 'verified' | 'error';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const { user, showToast } = useApp();

  const urlToken = searchParams.get('token')?.trim() || '';
  const urlEmail = searchParams.get('email')?.trim() || '';
  const isNewlyRegistered = searchParams.get('registered') === '1';

  const [manualToken, setManualToken] = useState(urlToken);
  const [resendEmail, setResendEmail] = useState(urlEmail || user?.email || '');
  const [status, setStatus] = useState<VerificationState>(urlToken ? 'verifying' : 'idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');
  const [isSubmittingToken, setIsSubmittingToken] = useState(false);
  const [isResending, setIsResending] = useState(false);

  // Guard one-time token verification against React StrictMode double effects
  const attemptedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!resendEmail && (urlEmail || user?.email)) {
      setResendEmail(urlEmail || user?.email || '');
    }
  }, [urlEmail, user?.email, resendEmail]);

  useEffect(() => {
    if (!urlToken || attemptedTokenRef.current === urlToken) {
      return;
    }

    attemptedTokenRef.current = urlToken;
    setManualToken(urlToken);
    setStatus('verifying');
    setStatusMessage('');

    let active = true;
    authService
      .verifyEmail(urlToken)
      .then((res) => {
        if (!active) return;
        setStatus('verified');
        setStatusMessage(res.message || 'Email verified successfully. Your account is now active.');
      })
      .catch((err: unknown) => {
        if (!active) return;
        setStatus('error');
        setStatusMessage(
          getAuthErrorMessage(err, 'Email verification failed. The token may be invalid or expired.')
        );
      });

    return () => {
      active = false;
    };
  }, [urlToken]);

  const handleManualVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage('');

    const tokenToVerify = manualToken.trim();
    if (!tokenToVerify) {
      setStatus('error');
      setStatusMessage('Verification token is missing. Please enter the token from your email.');
      return;
    }

    setIsSubmittingToken(true);
    setStatus('verifying');
    try {
      const res = await authService.verifyEmail(tokenToVerify);
      setStatus('verified');
      setStatusMessage(res.message || 'Email verified successfully. Your account is now active.');
    } catch (err: unknown) {
      setStatus('error');
      setStatusMessage(
        getAuthErrorMessage(err, 'Email verification failed. Please request a new link.')
      );
    } finally {
      setIsSubmittingToken(false);
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendMessage('');
    setResendError('');

    const targetEmail = resendEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setResendError('Please enter a valid registered email address.');
      return;
    }

    setIsResending(true);
    try {
      await authService.resendVerificationEmail(targetEmail);
      setResendMessage('If the email is registered, a new verification link has been sent.');
      showToast('Verification link requested');
    } catch (err: unknown) {
      setResendError(
        getAuthErrorMessage(err, 'Failed to resend verification email. Please try again.')
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#01101E] flex items-center justify-center p-6 text-[#F2F5F7]">
      <div className="w-full max-w-md card-base text-center space-y-5 p-8">
        <div className="w-14 h-14 rounded-2xl bg-[#6AEB87]/15 border border-[#6AEB87]/30 flex items-center justify-center text-[#6AEB87] font-black text-2xl mx-auto shadow-lg shadow-[#6AEB87]/20">
          {status === 'verified' ? '✓' : status === 'error' ? '!' : '✉'}
        </div>

        {status === 'verifying' && (
          <>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">Verifying email...</h2>
            <p className="text-sm text-[#8FA3B8] leading-relaxed">
              Validating your verification token with Batting Craft.
            </p>
          </>
        )}

        {status === 'verified' && (
          <>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">Email verified</h2>
            <p className="text-sm text-[#6AEB87] leading-relaxed">
              {statusMessage}
            </p>
            <div className="pt-2">
              <Link href="/login" className="btn-primary w-full shadow-lg shadow-[#6AEB87]/20 block">
                Proceed to sign in
              </Link>
            </div>
          </>
        )}

        {(status === 'idle' || status === 'error') && (
          <>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">
              {status === 'error' ? 'Verification required' : 'Verify your email'}
            </h2>
            <p className="text-sm text-[#8FA3B8] leading-relaxed">
              {isNewlyRegistered
                ? 'Your Player account was created. Open the verification link sent to your email—or paste your verification token below—before signing in.'
                : 'Open the verification link from your inbox, or paste your verification token below to activate your Player account.'}
            </p>

            {status === 'error' && statusMessage && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs text-left"
              >
                {statusMessage}
              </div>
            )}

            <form onSubmit={handleManualVerify} className="space-y-3 text-left" noValidate>
              <div>
                <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="verify-token">
                  Verification Token
                </label>
                <input
                  id="verify-token"
                  type="text"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder="Paste verification token"
                  className="input-base"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingToken}
                className="btn-primary w-full shadow-lg shadow-[#6AEB87]/20"
              >
                {isSubmittingToken ? 'Verifying...' : 'Verify email'}
              </button>
            </form>

            <div className="pt-4 border-t border-[rgba(143,163,184,0.15)] text-left space-y-3">
              <p className="text-xs font-semibold text-[#C6D2E0]">
                Need a new verification link?
              </p>
              <form onSubmit={handleResend} className="space-y-2.5" noValidate>
                <input
                  id="resend-email"
                  type="email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  className="input-base"
                />
                {resendError && (
                  <div role="alert" className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                    {resendError}
                  </div>
                )}
                {resendMessage && (
                  <div className="p-2.5 rounded-xl bg-[#6AEB87]/10 border border-[#6AEB87]/30 text-[#6AEB87] text-xs">
                    {resendMessage}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isResending}
                  className="w-full py-2.5 px-4 rounded-xl border border-[rgba(143,163,184,0.25)] text-xs font-semibold text-[#C6D2E0] hover:border-[#6AEB87] hover:text-[#6AEB87] transition-colors"
                >
                  {isResending ? 'Sending...' : 'Resend verification link'}
                </button>
              </form>
            </div>

            <div className="pt-2">
              <Link href="/login" className="text-xs text-[#6AEB87] font-semibold hover:underline">
                ← Back to sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#01101E] flex items-center justify-center text-[#8FA3B8] text-sm">
          Loading verification...
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
