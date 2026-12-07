'use client';

import React from 'react';
import { Icons } from './Icons';

interface ToastProps {
  message: string;
  visible: boolean;
  type?: 'success' | 'error' | 'info';
}

export const Toast: React.FC<ToastProps> = ({ message, visible, type = 'success' }) => {
  if (!visible || !message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-5 py-3 rounded-xl bg-[#6AEB87] text-[#01101E] font-bold text-sm shadow-xl shadow-[#6AEB87]/25 animate-bounce-short transition-all"
    >
      <Icons.Check size={18} className="text-[#01101E]" />
      <span>{message}</span>
    </div>
  );
};
