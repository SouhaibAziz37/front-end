'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppLayout } from '../../components/layout/AppLayout';
import { useApp } from '../../context/AppContext';
import { Icons } from '../../components/ui/Icons';
import { CreateSessionPanel } from '../../components/sessions/CreateSessionPanel';
import { databaseService } from '../../services/database.service';
import { getAuthErrorMessage } from '../../services/auth.service';
import {
  isSessionAnalysed,
  isSessionLegacyUnavailable,
  isSessionReadyForAnalysis,
} from '../../utils/playerStats';

function PracticeSessionsContent() {
  const searchParams = useSearchParams();
  const presetShotParam = searchParams?.get('shot') || undefined;
  const openCreateParam = searchParams?.get('new') === '1';

  const { user, sessions, dataLoading, dataError, refreshData, showToast } = useApp();

  const [showCreate, setShowCreate] = useState<boolean>(
    Boolean(presetShotParam || openCreateParam)
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'analysed'>('all');
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (presetShotParam || openCreateParam) {
      setShowCreate(true);
    }
  }, [presetShotParam, openCreateParam]);

  // Strictly show sessions belonging to the authenticated Player
  const playerSessions = sessions.filter(
    (s) => !user?.username || !s.userId || s.userId === user.username
  );

  const filteredSessions = playerSessions.filter((s) => {
    const analysed = isSessionAnalysed(s);
    if (statusFilter === 'analysed') return analysed;
    if (statusFilter === 'pending') return !analysed;
    return true;
  });

  const handleCancelSession = async (sessionId: number) => {
    if (cancellingId !== null) return;
    setActionError(null);
    setCancellingId(sessionId);

    try {
      await databaseService.cancelSession(sessionId);
      await refreshData();
      showToast(`Session #${sessionId} cancelled`);
    } catch (err: unknown) {
      setActionError(
        getAuthErrorMessage(err, `Failed to cancel session #${sessionId}.`)
      );
    } finally {
      setCancellingId(null);
    }
  };

  const renderLifecycleBadge = (s: (typeof playerSessions)[number]) => {
    if (isSessionLegacyUnavailable(s)) {
      return (
        <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
          Unavailable
        </span>
      );
    }
    if (isSessionAnalysed(s)) {
      return (
        <span className="badge-tag">
          Analysed{s.score !== undefined ? ` · ${s.score}` : ''}
        </span>
      );
    }
    if (s.lifecycleStage === 'analysing') {
      return <span className="badge-tag badge-warning">Analysing...</span>;
    }
    if (s.lifecycleStage === 'analysis_failed') {
      return (
        <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-red-500/15 text-red-400 border border-red-500/30">
          Analysis Failed
        </span>
      );
    }
    if (isSessionReadyForAnalysis(s)) {
      return <span className="badge-tag badge-warning">Ready for AI</span>;
    }
    return (
      <span className="badge-tag badge-warning">
        Pending · {s.uploadedBalls}/{s.balls}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header with New Session CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Practice Sessions
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Create 6- or 12-ball net sessions, upload delivery clips, and track AI technique analysis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="btn-primary shadow-lg shadow-[#6AEB87]/20 self-start sm:self-auto"
        >
          {showCreate ? 'Close session form' : '+ New practice session'}
        </button>
      </div>

      {/* Session Creator */}
      {showCreate && (
        <CreateSessionPanel
          presetShotName={presetShotParam}
          onCancel={() => setShowCreate(false)}
        />
      )}

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All (${playerSessions.length})` },
            {
              id: 'pending',
              label: `In Progress (${playerSessions.filter((s) => !isSessionAnalysed(s)).length})`,
            },
            {
              id: 'analysed',
              label: `Analysed (${playerSessions.filter(isSessionAnalysed).length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all border ${
              statusFilter === tab.id
                ? 'bg-[#6AEB87] text-[#01101E] border-[#6AEB87]'
                : 'bg-[#08172A] text-[#8FA3B8] border-[rgba(143,163,184,0.18)] hover:text-[#F2F5F7]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400"
        >
          {actionError}
        </div>
      )}

      {dataLoading ? (
        <div className="card-base py-12 text-center text-xs text-[#8FA3B8] animate-pulse">
          Loading your practice sessions...
        </div>
      ) : dataError ? (
        <div className="card-base py-10 text-center space-y-3" role="alert">
          <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
            <Icons.AlertTriangle size={22} />
          </div>
          <p className="text-sm font-semibold text-[#F2F5F7]">Unable to load sessions</p>
          <p className="text-xs text-red-400 max-w-md mx-auto">{dataError}</p>
          <button
            type="button"
            onClick={() => refreshData()}
            className="btn-outline text-xs py-1.5 px-4"
          >
            Retry
          </button>
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="card-base text-center py-12 px-4 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#6AEB87]/10 text-[#6AEB87] flex items-center justify-center mx-auto">
            <Icons.Calendar size={24} />
          </div>
          <h3 className="text-lg font-bold text-[#F2F5F7]">
            {playerSessions.length === 0
              ? 'No practice sessions yet'
              : 'No sessions match this filter'}
          </h3>
          <p className="text-xs text-[#8FA3B8] max-w-sm mx-auto">
            {playerSessions.length === 0
              ? 'Pick one of the 5 approved batting shots and create a 6- or 12-ball practice session to get started.'
              : 'Switch tabs or create a new practice session above.'}
          </p>
          {playerSessions.length === 0 && !showCreate && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="btn-primary text-xs py-2 px-4 inline-block"
            >
              Create your first session
            </button>
          )}
        </div>
      ) : (
        <div className="card-base">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs text-[#8FA3B8] uppercase border-b border-[rgba(143,163,184,0.18)]">
                  <th className="pb-3">Date</th>
                  <th className="pb-3">Target Shot</th>
                  <th className="pb-3">Deliveries</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(143,163,184,0.1)]">
                {filteredSessions.map((s) => {
                  const legacyUnavailable = isSessionLegacyUnavailable(s);
                  const analysed = isSessionAnalysed(s);
                  const ready = isSessionReadyForAnalysis(s);
                  const isFailed = s.lifecycleStage === 'analysis_failed';
                  const isAnalysing = s.lifecycleStage === 'analysing';
                  const canCancel =
                    !legacyUnavailable &&
                    !analysed &&
                    !isAnalysing &&
                    s.uploadedBalls === 0 &&
                    !s.analysisId;

                  return (
                    <tr key={s.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 text-[#C6D2E0] font-medium whitespace-nowrap">
                        {s.date || '—'}
                      </td>
                      <td className="py-3 font-semibold text-[#F2F5F7]">
                        <Link href={`/upload/${s.id}`} className="hover:text-[#6AEB87] transition-colors">
                          {s.shot}
                        </Link>
                      </td>
                      <td className="py-3 text-[#8FA3B8] whitespace-nowrap">
                        {s.uploadedBalls}/{s.balls} uploaded
                      </td>
                      <td className="py-3 whitespace-nowrap">{renderLifecycleBadge(s)}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {legacyUnavailable ? (
                            <Link
                              href={`/upload/${s.id}`}
                              className="text-xs text-amber-300 hover:underline"
                            >
                              Details
                            </Link>
                          ) : analysed ? (
                            <>
                              <Link
                                href={`/results?sessionId=${s.id}`}
                                className="text-xs font-semibold text-[#6AEB87] hover:underline"
                              >
                                View result →
                              </Link>
                              <Link
                                href={`/upload/${s.id}`}
                                className="text-xs text-[#8FA3B8] hover:text-[#F2F5F7]"
                              >
                                Details
                              </Link>
                            </>
                          ) : isAnalysing ? (
                            <Link href={`/upload/${s.id}`} className="btn-outline text-xs py-1 px-3">
                              Check status
                            </Link>
                          ) : isFailed ? (
                            <Link href={`/upload/${s.id}`} className="btn-primary text-xs py-1 px-3">
                              Retry analysis
                            </Link>
                          ) : ready ? (
                            <Link href={`/upload/${s.id}`} className="btn-primary text-xs py-1 px-3">
                              Run AI analysis
                            </Link>
                          ) : (
                            <Link href={`/upload/${s.id}`} className="btn-primary text-xs py-1 px-3">
                              Upload videos
                            </Link>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => handleCancelSession(s.id)}
                              disabled={cancellingId === s.id}
                              className="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded border border-red-500/20 hover:bg-red-500/10 disabled:opacity-50"
                            >
                              {cancellingId === s.id ? 'Cancelling...' : 'Cancel'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-[#8FA3B8] mt-4 pt-3 border-t border-[rgba(143,163,184,0.12)]">
            Upload all planned delivery videos for a session, then trigger AI analysis to verify each attempt against your target shot.
          </p>
        </div>
      )}
    </div>
  );
}

export default function JoinedSessionsPage() {
  return (
    <AppLayout title="Practice sessions" allowedRole="player">
      <Suspense
        fallback={
          <div className="card-base py-12 text-center text-xs text-[#8FA3B8]">
            Loading practice sessions...
          </div>
        }
      >
        <PracticeSessionsContent />
      </Suspense>
    </AppLayout>
  );
}
