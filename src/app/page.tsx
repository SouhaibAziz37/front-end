'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '../context/AppContext';

export default function HomePage() {
  const router = useRouter();
  const { user, authLoading } = useApp();

  useEffect(() => {
    if (authLoading) return;

    if (user) {
      router.replace('/dashboard');
    } else {
      router.replace('/login');
    }
  }, [user, authLoading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#01101E]">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#6AEB87] to-[#2FA95C] flex items-center justify-center text-[#01101E] font-black text-xl shadow-lg shadow-[#6AEB87]/30 animate-pulse">
          BC
        </div>
        <p className="text-sm font-semibold text-[#8FA3B8]">Loading Batting Craft...</p>
      </div>
    </div>
  );
}
