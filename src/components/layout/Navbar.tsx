'use client';

import React from 'react';
import { useApp } from '../../context/AppContext';
import { Icons } from '../ui/Icons';

interface NavbarProps {
  pageTitle: string;
  onToggleSidebar: () => void;
  onOpenLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  pageTitle,
  onToggleSidebar,
}) => {
  const { user } = useApp();

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'BC';

  return (
    <header className="h-[60px] flex items-center justify-between px-4 sm:px-6 bg-[#08172A] border-b border-[rgba(143,163,184,0.18)] sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-lg text-[#C6D2E0] hover:text-[#F2F5F7] hover:bg-[#0A192C] transition-colors"
          aria-label="Toggle menu"
        >
          <Icons.Menu size={20} />
        </button>
        <h1 className="text-base sm:text-lg font-bold text-[#F2F5F7] tracking-tight truncate max-w-[200px] sm:max-w-none">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <span className="badge-tag uppercase">Player</span>

        {/* User Name */}
        <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[rgba(143,163,184,0.18)]">
          <span className="text-xs text-[#8FA3B8] font-medium truncate max-w-[140px]">
            {user?.name || 'Player'}
          </span>
        </div>

        {/* User Initials Avatar */}
        <div
          title={user?.name || 'Account'}
          className="w-8 h-8 rounded-full bg-[#0A192C] border-2 border-[#2FA95C] text-[#6AEB87] flex items-center justify-center font-bold text-xs tracking-wider shadow-sm flex-shrink-0"
        >
          {initials}
        </div>
      </div>
    </header>
  );
};
