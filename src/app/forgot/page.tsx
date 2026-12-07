'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useApp } from '../../context/AppContext';
import { authService, getAuthErrorMessage } from '../../services/auth.service';

export default function ForgotPasswordPage() {
  const { showToast } = useApp();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    try {
      await authService.requestPasswordReset(email);
      setSubmitted(true);
      showToast('Password reset request submitted');
    } catch (err: unknown) {
      setError(
        getAuthErrorMessage(err, 'Failed to request password reset. Please try again.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#01101E] flex items-center justify-center p-6 text-[#F2F5F7]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">Forgot password?</h2>
          <p className="mt-1 text-sm text-[#8FA3B8]">
            Enter your email and we’ll send you a link to reset your password.
          </p>
        </div>

        {submitted ? (
          <div className="card-base space-y-4 text-center p-6">
            <div className="w-12 h-12 rounded-2xl bg-[#6AEB87]/15 border border-[#6AEB87]/30 flex items-center justify-center text-[#6AEB87] font-black text-xl mx-auto">
              ✓
            </div>
            <h3 className="text-lg font-bold text-[#F2F5F7]">Check your email</h3>
            <p className="text-sm text-[#C6D2E0] leading-relaxed">
              If an account is registered for <span className="text-[#F2F5F7] font-semibold">{email.trim().toLowerCase()}</span>, password reset instructions have been dispatched.
            </p>
            <div className="pt-2 space-y-2">
              <Link href="/reset" className="btn-primary w-full block">
                Enter reset token
              </Link>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="text-xs text-[#8FA3B8] hover:text-[#6AEB87] underline"
              >
                Use a different email address
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card-base space-y-4" noValidate>
            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-1.5" htmlFor="forgot-email">
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-base"
              />
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                {error}
              </div>
            )}

            <button type="submit" disabled={isLoading} className="btn-primary w-full shadow-lg shadow-[#6AEB87]/20">
              {isLoading ? 'Sending Link...' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="text-center text-sm text-[#8FA3B8]">
          <Link href="/login" className="text-[#6AEB87] font-semibold hover:underline">
            ← Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
