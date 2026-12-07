'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '../../context/AppContext';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { LogoutModal } from './LogoutModal';

interface AppLayoutProps {
  children: React.ReactNode;
  title: string;
  requireAuth?: boolean;
  allowedRole?: 'player';
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  title,
  requireAuth = true,
  allowedRole,
}) => {
  const router = useRouter();
  const { user, authLoading, showToast } = useApp();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (requireAuth && !user) {
      router.replace('/login');
      return;
    }

    if (requireAuth && user && allowedRole && user.role !== allowedRole) {
      showToast(`Access restricted: ${allowedRole} portal only.`);
      router.replace('/dashboard');
      return;
    }
  }, [authLoading, user, requireAuth, allowedRole, router, showToast]);

  // Loading state while verifying authentication
  if (requireAuth && authLoading) {
    return (
      <div className="min-h-screen bg-[#01101E] text-[#F2F5F7] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#6AEB87] to-[#2FA95C] flex items-center justify-center text-[#01101E] font-black text-xl shadow-lg shadow-[#6AEB87]/30 animate-pulse">
            BC
          </div>
          <p className="text-sm font-semibold text-[#8FA3B8]">Verifying session...</p>
        </div>
      </div>
    );
  }

  // Block rendering protected content when unauthenticated
  if (requireAuth && !user) {
    return null;
  }

  // Block rendering when user role does not match page requirement
  if (requireAuth && user && allowedRole && user.role !== allowedRole) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#01101E] text-[#F2F5F7] flex flex-col lg:flex-row">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenLogout={() => setLogoutOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          pageTitle={title}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onOpenLogout={() => setLogoutOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>

      <LogoutModal isOpen={logoutOpen} onClose={() => setLogoutOpen(false)} />
    </div>
  );
};
