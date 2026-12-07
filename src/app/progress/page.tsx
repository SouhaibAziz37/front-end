'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { AppLayout } from '../../components/layout/AppLayout';
import { useApp } from '../../context/AppContext';
import { databaseService } from '../../services/database.service';
import { getAuthErrorMessage } from '../../services/auth.service';
import { Icons } from '../../components/ui/Icons';
import type { ProgressData } from '../../types';

export default function ProgressPage() {
  const { user } = useApp();

  const [progress, setProgress] = useState<ProgressData>({
    shotProgress: [],
    biomechanicalMetrics: [],
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProgress = useCallback(async () => {
    if (!user) {
      setProgress({ shotProgress: [], biomechanicalMetrics: [] });
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await databaseService.getProgress();
      setProgress(data);
    } catch (err: unknown) {
      setProgress({ shotProgress: [], biomechanicalMetrics: [] });
      setError(getAuthErrorMessage(err, 'Failed to load batting technique progress.'));
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setProgress({ shotProgress: [], biomechanicalMetrics: [] });
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    databaseService
      .getProgress()
      .then((data) => {
        if (active) setProgress(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setProgress({ shotProgress: [], biomechanicalMetrics: [] });
          setError(getAuthErrorMessage(err, 'Failed to load batting technique progress.'));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id, user]);

  const hasAnyProgress =
    progress.shotProgress.length > 0 || progress.biomechanicalMetrics.length > 0;

  return (
    <AppLayout title="Progress" allowedRole="player">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Batting Technique Progress
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Tracking your score evolution per shot and biomechanical strengths over time.
          </p>
        </div>

        {isLoading ? (
          <div className="card-base py-12 text-center text-xs text-[#8FA3B8] animate-pulse">
            Calculating your shot progression and biomechanics...
          </div>
        ) : error ? (
          <div className="card-base py-10 text-center space-y-3" role="alert">
            <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
              <Icons.AlertTriangle size={22} />
            </div>
            <p className="text-sm font-semibold text-[#F2F5F7]">Unable to load progress</p>
            <p className="text-xs text-red-400 max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={fetchProgress}
              className="btn-outline text-xs py-1.5 px-4"
            >
              Retry
            </button>
          </div>
        ) : !hasAnyProgress ? (
          <div className="card-base py-12 px-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#6AEB87]/10 border border-[#6AEB87]/20 text-[#6AEB87] flex items-center justify-center mx-auto">
              <Icons.Chart size={24} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#F2F5F7]">No progress data yet</h3>
              <p className="text-xs text-[#8FA3B8] mt-1 max-w-md mx-auto leading-relaxed">
                Complete your first AI batting analysis or practice session to track shot score changes and biomechanical trends over time.
              </p>
            </div>
            <Link href="/analyze" className="btn-primary text-xs py-2 px-4 inline-block">
              Start practising
            </Link>
          </div>
        ) : (
          <>
            {/* Shot Evolution Grid */}
            {progress.shotProgress.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {progress.shotProgress.map((item) => {
                  const gainText =
                    item.gain > 0 ? `+${item.gain}` : `${item.gain}`;
                  return (
                    <div key={item.name} className="card-base flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="text-base font-bold text-[#F2F5F7]">{item.name}</h3>
                          <span
                            className={`badge-tag ${item.gain < 0 ? 'badge-warning' : ''}`}
                          >
                            {gainText} pts
                          </span>
                        </div>
                        <div className="text-3xl font-black text-[#6AEB87] mt-2 mb-1">
                          {item.latestScore}
                        </div>
                        <p className="text-xs text-[#8FA3B8]">
                          First recorded {item.firstScore} → latest {item.latestScore}
                        </p>
                      </div>

                      <div className="w-full h-2 bg-[#08172A] rounded-full overflow-hidden mt-4 border border-[rgba(143,163,184,0.1)]">
                        <div
                          className="h-full bg-gradient-to-r from-[#2FA95C] to-[#6AEB87] rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, item.latestScore))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Strengths & Gaps Breakdown */}
            <div className="card-base space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#F2F5F7]">
                  Biomechanical Strengths & Gaps
                </h3>
                <p className="text-xs text-[#8FA3B8] mt-0.5">
                  Cumulative metrics evaluated by the AI pose model across your analysed clips:
                </p>
              </div>

              {progress.biomechanicalMetrics.length === 0 ? (
                <p className="text-xs text-[#8FA3B8]">
                  No biomechanical breakdown metrics are available yet for your completed analyses.
                </p>
              ) : (
                <div className="space-y-3">
                  {progress.biomechanicalMetrics.map((m) => (
                    <div key={m.name}>
                      <div className="flex justify-between text-xs text-[#C6D2E0] mb-1 font-medium">
                        <span>{m.name}</span>
                        <span className="font-bold text-[#6AEB87]">{m.score}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-[#08172A] rounded-full overflow-hidden border border-[rgba(143,163,184,0.1)]">
                        <div
                          className="h-full bg-gradient-to-r from-[#2FA95C] to-[#6AEB87] rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, m.score))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
