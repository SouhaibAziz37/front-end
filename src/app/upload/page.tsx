'use client';

import React from 'react';
import Link from 'next/link';
import { AppLayout } from '../../components/layout/AppLayout';
import { useApp } from '../../context/AppContext';
import { isSessionAnalysed, isSessionReadyForAnalysis } from '../../utils/playerStats';

export default function UploadLandingPage() {
  const { sessions, dataLoading, dataError, refreshData } = useApp();
  const activeSessions = sessions.filter((s) => !isSessionAnalysed(s));

  return (
    <AppLayout title="Upload videos">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Upload Ball Videos
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Select an incomplete practice session to continue uploading clips or run AI analysis.
          </p>
        </div>

        <div className="card-base max-w-lg space-y-4">
          <h3 className="text-base font-bold text-[#F2F5F7]">Select Active Session</h3>
          <div className="space-y-2">
            {dataLoading ? (
              <div className="p-4 rounded-xl bg-[#08172A] text-xs text-[#8FA3B8] text-center animate-pulse">
                Loading your practice sessions...
              </div>
            ) : dataError ? (
              <div
                className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 text-center space-y-2"
                role="alert"
              >
                <p>{dataError}</p>
                <button
                  type="button"
                  onClick={() => refreshData()}
                  className="btn-outline text-xs py-1 px-3"
                >
                  Retry
                </button>
              </div>
            ) : activeSessions.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#08172A] text-xs text-[#8FA3B8] text-center space-y-3">
                <p>
                  {sessions.length === 0
                    ? 'You do not have any practice sessions yet.'
                    : 'All your practice sessions have been analysed.'}
                </p>
                <Link href="/joined?new=1" className="btn-primary text-xs py-1.5 px-3 inline-block">
                  Create practice session
                </Link>
              </div>
            ) : (
              activeSessions.map((s) => {
                const ready = isSessionReadyForAnalysis(s);
                return (
                  <Link
                    key={s.id}
                    href={`/upload/${s.id}`}
                    className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] hover:border-[#6AEB87] flex items-center justify-between transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-sm text-[#F2F5F7]">{s.shot}</div>
                      <div className="text-xs text-[#8FA3B8]">
                        {s.date || '—'} · {s.uploadedBalls}/{s.balls} uploaded
                      </div>
                    </div>
                    <span className="btn-primary text-xs py-1 px-3">
                      {ready ? 'Run AI →' : 'Upload →'}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
