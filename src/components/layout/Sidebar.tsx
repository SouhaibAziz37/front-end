'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icons } from '../ui/Icons';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, onOpenLogout }) => {
  const pathname = usePathname();

  const playerNav = [
    { href: '/dashboard', label: 'Dashboard', icon: Icons.Home },
    { href: '/shots', label: 'Shot library', icon: Icons.Shots },
    { href: '/analyze', label: 'Individual analysis', icon: Icons.Video },
    { href: '/joined', label: 'Practice sessions', icon: Icons.Calendar },
    { href: '/history', label: 'History', icon: Icons.Clock },
    { href: '/progress', label: 'Progress', icon: Icons.Chart },
  ];

  const accountNav = [
    { href: '/profile', label: 'Profile & security', icon: Icons.User },
    { href: '/help', label: 'Help & support', icon: Icons.Help },
    { href: '/about', label: 'About', icon: Icons.Info },
  ];

  const currentNav = playerNav;

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    if (path === '/joined') {
      return pathname.startsWith('/joined') || pathname.startsWith('/sessions');
    }
    return pathname.startsWith(path);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-[#08172A] border-r border-[rgba(143,163,184,0.18)] p-4 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:h-screen lg:overflow-y-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* App Logo */}
        <div className="flex items-center justify-between pb-4 mb-2 border-b border-[rgba(143,163,184,0.15)]">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6AEB87] to-[#2FA95C] flex items-center justify-center text-[#01101E] font-black text-lg shadow-md shadow-[#6AEB87]/20">
              BC
            </div>
            <div>
              <span className="text-base font-extrabold text-[#F2F5F7] tracking-tight block leading-tight">
                Batting Craft
              </span>
              <span className="text-[10px] uppercase font-bold text-[#6AEB87] tracking-wider block">
                AI Batting Engine
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-[#8FA3B8] hover:text-[#F2F5F7] hover:bg-[#0A192C]"
            aria-label="Close sidebar"
          >
            <Icons.X size={18} />
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 space-y-1 py-2" aria-label="Main Navigation">
          <div className="text-[11px] font-bold tracking-wider uppercase text-[#8FA3B8] px-3 py-1">
            Player Training
          </div>

          {currentNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-[#6AEB87]/15 text-[#6AEB87] font-semibold border border-[#6AEB87]/30 shadow-sm'
                    : 'text-[#C6D2E0] hover:text-[#F2F5F7] hover:bg-[#0A192C]'
                }`}
              >
                <Icon size={18} className={active ? 'text-[#6AEB87]' : 'text-[#8FA3B8]'} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="text-[11px] font-bold tracking-wider uppercase text-[#8FA3B8] px-3 pt-5 pb-1">
            Account & System
          </div>

          {accountNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-[#6AEB87]/15 text-[#6AEB87] font-semibold border border-[#6AEB87]/30'
                    : 'text-[#C6D2E0] hover:text-[#F2F5F7] hover:bg-[#0A192C]'
                }`}
              >
                <Icon size={18} className={active ? 'text-[#6AEB87]' : 'text-[#8FA3B8]'} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout Action */}
        <div className="pt-3 border-t border-[rgba(143,163,184,0.15)] mt-auto">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) onClose();
              onOpenLogout();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
          >
            <Icons.LogOut size={18} />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
