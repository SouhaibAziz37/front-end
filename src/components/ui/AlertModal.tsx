'use client';

import React from 'react';
import { Icons } from './Icons';

interface AlertModalProps {
  isOpen: boolean;
  title: string;
  message?: string;
  service?: 'database' | 'ai';
  onClose: () => void;
  onPreviewAction?: () => void;
}

export const AlertModal: React.FC<AlertModalProps> = ({
  isOpen,
  title,
  message,
  service,
  onClose,
  onPreviewAction,
}) => {
  if (!isOpen) return null;

  const isDb = service === 'database' || title.toLowerCase().includes('database');
  const isAi = service === 'ai' || title.toLowerCase().includes('ai') || title.toLowerCase().includes('model');

  const defaultDescription = isDb
    ? 'The database service is currently acting as a placeholder and not connected to an active database. Once the database connection string and queries are implemented in database.service.ts, this screen will seamlessly execute live data operations without any screen changes.'
    : isAi
    ? 'The AI pose detection and shot recognition service is currently offline or acting as a placeholder. Once your computer vision / gesture model is configured in ai.service.ts, analysis will execute automatically.'
    : 'A service operation failed or returned unavailable status.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-dialog-title"
    >
      <div className="relative w-full max-w-md bg-[#0A192C] border border-[#F5B84B]/40 rounded-2xl shadow-2xl p-6 text-[#F2F5F7] overflow-hidden">
        {/* Glow accent */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-[#F5B84B]/10 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-[#F5B84B]/15 border border-[#F5B84B]/30 flex items-center justify-center text-[#F5B84B]">
            {isDb ? (
              <Icons.Database size={24} />
            ) : isAi ? (
              <Icons.Brain size={24} />
            ) : (
              <Icons.AlertTriangle size={24} />
            )}
          </div>

          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="inline-block px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider rounded-full bg-[#F5B84B]/20 text-[#F5B84B] mb-1">
                {isDb ? 'Database Service' : isAi ? 'AI Engine' : 'System Notice'}
              </span>
              <button
                onClick={onClose}
                className="text-[#8FA3B8] hover:text-[#F2F5F7] p-1 rounded-lg transition-colors"
                aria-label="Close dialog"
              >
                <Icons.X size={18} />
              </button>
            </div>
            <h3 id="alert-dialog-title" className="text-xl font-bold text-[#F2F5F7] tracking-tight">
              {title}
            </h3>
            <p className="mt-2 text-sm text-[#C6D2E0] leading-relaxed">
              {message || defaultDescription}
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[rgba(143,163,184,0.18)] flex items-center justify-end gap-3">
          {onPreviewAction && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreviewAction();
              }}
              className="px-4 py-2 text-sm font-semibold rounded-xl border border-[#2FA95C] text-[#6AEB87] hover:bg-[#6AEB87]/10 transition-colors"
            >
              Simulate Screen Demo
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-bold rounded-xl bg-[#6AEB87] text-[#01101E] hover:bg-[#8af5a2] transition-colors shadow-lg shadow-[#6AEB87]/20"
          >
            Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
};
