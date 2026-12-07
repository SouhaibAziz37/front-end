'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authService, getAuthErrorMessage } from '../../services/auth.service';
import { Icons } from '../../components/ui/Icons';

export default function SignupPlayerPage() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [battingType, setBattingType] = useState('Right-hand batsman');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Live password rules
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

    if (!name.trim() || name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isPasswordValid) {
      setError('Password does not satisfy all security requirements.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const createdPlayer = await authService.signup({
        name,
        email,
        password,
        role: 'player',
        battingType,
      });

      const targetEmail = createdPlayer.email || email.trim().toLowerCase();
      router.push(`/verify?email=${encodeURIComponent(targetEmail)}&registered=1`);
    } catch (err: unknown) {
      setError(
        getAuthErrorMessage(err, 'Failed to create Player account. Please try again.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#01101E] flex items-center justify-center p-6 text-[#F2F5F7]">
      <div className="w-full max-w-md space-y-6">
        <div>
          <Link href="/login" className="text-xs font-semibold text-[#6AEB87] hover:underline mb-2 inline-block">
            ← Back to sign in
          </Link>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">Create Player Account</h2>
          <p className="mt-1 text-sm text-[#8FA3B8]">Tell us about your batting.</p>
        </div>

        <form onSubmit={handleSubmit} className="card-base space-y-4" noValidate>
          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="p-name">
              Full Name
            </label>
            <input
              id="p-name"
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-base"
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="p-email">
              Email Address
            </label>
            <input
              id="p-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-base"
            />
          </div>

          {/* Batting Type */}
          <div>
            <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="p-bat">
              Batting Stance / Type
            </label>
            <select
              id="p-bat"
              value={battingType}
              onChange={(e) => setBattingType(e.target.value)}
              className="input-base"
            >
              <option value="Right-hand batsman">Right-hand batsman</option>
              <option value="Left-hand batsman">Left-hand batsman</option>
            </select>
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="p-pass">
              Password
            </label>
            <div className="relative">
              <input
                id="p-pass"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Choose a strong password"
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

          {/* Real-time Password Rules Checklist */}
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

          {/* Confirm Password */}
          <div>
            <label className="block text-xs font-semibold text-[#C6D2E0] mb-1" htmlFor="p-conf">
              Confirm Password
            </label>
            <input
              id="p-conf"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-type password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-base"
            />
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full shadow-lg shadow-[#6AEB87]/20"
          >
            {isLoading ? 'Creating Account...' : 'Create Player Account'}
          </button>
        </form>

        <p className="text-center text-sm text-[#8FA3B8]">
          Already have an account?{' '}
          <Link href="/login" className="text-[#6AEB87] font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
