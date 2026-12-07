'use client';

import React from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { Icons } from '../../components/ui/Icons';

export default function AboutPage() {
  return (
    <AppLayout title="About Batting Craft" requireAuth={false}>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            About Batting Craft
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Next-generation cricket batting analysis using gesture biomechanics and computer vision.
          </p>
        </div>

        <div className="card-base space-y-4 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#6AEB87] to-[#2FA95C] flex items-center justify-center text-[#01101E] font-black text-xl shadow-lg shadow-[#6AEB87]/20">
              BC
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#F2F5F7]">Batting Craft Core Architecture</h3>
              <span className="text-xs text-[#6AEB87] font-semibold">Gesture-Based Cricket Batting Platform</span>
            </div>
          </div>

          <p className="text-sm text-[#C6D2E0] leading-relaxed">
            Batting Craft tracks your body pose in net-practice video, recognises the specific shot you played (Cover Drive, Straight Drive, Pull Shot, Sweep, or Forward Defence), and evaluates your technique against reference biomechanics to deliver clear, actionable feedback.
          </p>

          <p className="text-sm text-[#C6D2E0] leading-relaxed">
            The platform is built on a clean, modular Next.js Core architecture where all user-facing presentation layers, navigation hierarchies, and interactive layouts are strictly decoupled from the backend and AI inference logic:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)]">
              <span className="text-xs font-bold text-[#6AEB87] block mb-1">
                Modular Database Service (database.service.ts)
              </span>
              <p className="text-xs text-[#8FA3B8]">
                Centralized data abstraction layer managing player authentication, practice sessions, and analysis records.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)]">
              <span className="text-xs font-bold text-[#6AEB87] block mb-1">
                Decoupled AI Engine (ai.service.ts)
              </span>
              <p className="text-xs text-[#8FA3B8]">
                Computer vision & gesture inference service handling 33-point pose landmark extraction, trajectory analysis, and similarity scoring.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[rgba(143,163,184,0.15)] flex flex-col sm:flex-row items-center justify-between text-xs text-[#8FA3B8] gap-2">
            <span>Batting Craft Web Edition · Version 1.0.0</span>
            <span>Architecture: Next.js App Router (React 18 / TypeScript)</span>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
