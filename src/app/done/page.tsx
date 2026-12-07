'use client';

import React from 'react';
import Link from 'next/link';

export default function PasswordDonePage() {
  return (
    <div className="min-h-screen bg-[#01101E] flex items-center justify-center p-6 text-[#F2F5F7]">
      <div className="w-full max-w-md card-base text-center space-y-5 p-8">
        <div className="w-14 h-14 rounded-2xl bg-[#6AEB87]/15 border border-[#6AEB87]/30 flex items-center justify-center text-[#6AEB87] font-black text-2xl mx-auto shadow-lg shadow-[#6AEB87]/20">
          ✓
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7]">Password updated</h2>
        <p className="text-sm text-[#8FA3B8] leading-relaxed">
          Your password was successfully changed. You can now sign in using your new credentials.
        </p>

        <div className="pt-2">
          <Link href="/login" className="btn-primary w-full shadow-lg shadow-[#6AEB87]/20">
            Go to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
