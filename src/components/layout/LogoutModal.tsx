'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '../../context/AppContext';
import { Icons } from '../ui/Icons';

interface LogoutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LogoutModal: React.FC<LogoutModalProps> = ({ isOpen, onClose }) => {
  const router = useRouter();
  const { logout, showToast } = useApp();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  if (!isOpen) return null;

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
      onClose();
      showToast('Logged out of Batting Craft');
      router.replace('/login');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Log out"
    >
      <div className="w-full max-w-sm bg-[#0A192C] border border-[rgba(143,163,184,0.18)] rounded-2xl p-6 text-[#F2F5F7] shadow-2xl">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
            <Icons.LogOut size={20} />
          </div>
          <h3 className="text-lg font-bold">Log out of Batting Craft?</h3>
        </div>
        <p className="text-sm text-[#8FA3B8] mb-6">
          You will need to sign in again to access your practice sessions and AI batting analysis.
        </p>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl border border-[#2FA95C] text-[#6AEB87] font-semibold text-sm hover:bg-[#6AEB87]/10 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 py-2.5 px-4 rounded-xl bg-red-500/90 hover:bg-red-500 text-white font-bold text-sm transition-colors shadow-lg shadow-red-500/20"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
};
