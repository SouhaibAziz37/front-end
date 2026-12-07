'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { AppLayout } from '../../components/layout/AppLayout';
import { useApp } from '../../context/AppContext';
import { databaseService } from '../../services/database.service';
import { getAuthErrorMessage } from '../../services/auth.service';
import { Icons } from '../../components/ui/Icons';
import type { HistoryItem } from '../../types';

export default function HistoryPage() {
  const { user, historySegment, setHistorySegment } = useApp();

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!user) {
      setItems([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const records = await databaseService.getHistory(historySegment);
      setItems(records);
    } catch (err: unknown) {
      setItems([]);
      setError(getAuthErrorMessage(err, 'Failed to load practice history.'));
    } finally {
      setIsLoading(false);
    }
  }, [user, historySegment]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setItems([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    databaseService
      .getHistory(historySegment)
      .then((records) => {
        if (active) setItems(records);
      })
      .catch((err: unknown) => {
        if (active) {
          setItems([]);
          setError(getAuthErrorMessage(err, 'Failed to load practice history.'));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id, historySegment, user]);

  return (
    <AppLayout title="History">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Session History
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Review your analysed practice sessions and individual video recordings.
          </p>
        </div>

        {/* Tab Filter Chips */}
        <div className="flex gap-2">
          {(['Sessions', 'Individual'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setHistorySegment(tab)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${
                historySegment === tab
                  ? 'bg-[#6AEB87] text-[#01101E] border-[#6AEB87]'
                  : 'bg-[#08172A] text-[#8FA3B8] border-[rgba(143,163,184,0.18)] hover:text-[#F2F5F7]'
              }`}
            >
              {tab === 'Sessions' ? 'Practice Sessions' : 'Individual Practice'}
            </button>
          ))}
        </div>

        {/* Content Card */}
        <div className="card-base">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-[#8FA3B8] animate-pulse">
              Loading your {historySegment === 'Sessions' ? 'practice sessions' : 'individual analyses'}...
            </div>
          ) : error ? (
            <div className="py-10 text-center space-y-3" role="alert">
              <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
                <Icons.AlertTriangle size={22} />
              </div>
              <p className="text-sm font-semibold text-[#F2F5F7]">Unable to load history</p>
              <p className="text-xs text-red-400 max-w-md mx-auto">{error}</p>
              <button
                type="button"
                onClick={fetchHistory}
                className="btn-outline text-xs py-1.5 px-4"
              >
                Retry
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#6AEB87]/10 border border-[#6AEB87]/20 text-[#6AEB87] flex items-center justify-center mx-auto">
                <Icons.Clock size={22} />
              </div>
              <h3 className="text-lg font-bold text-[#F2F5F7]">
                {historySegment === 'Sessions'
                  ? 'No completed practice sessions yet'
                  : 'No individual analyses yet'}
              </h3>
              <p className="text-xs text-[#8FA3B8] max-w-sm mx-auto leading-relaxed">
                {historySegment === 'Sessions'
                  ? 'Completed multi-ball practice sessions will appear here after AI analysis finishes.'
                  : 'Upload a batting clip in Individual Analysis to start building your practice history.'}
              </p>
              <Link
                href={historySegment === 'Sessions' ? '/joined' : '/analyze'}
                className="btn-primary text-xs py-2 px-4 inline-block"
              >
                {historySegment === 'Sessions' ? 'View joined sessions' : 'Start individual analysis'}
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-xs text-[#8FA3B8] uppercase border-b border-[rgba(143,163,184,0.18)]">
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Shot</th>
                    {historySegment === 'Sessions' && <th className="pb-3">Deliveries</th>}
                    <th className="pb-3">Score</th>
                    <th className="pb-3 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(143,163,184,0.1)]">
                  {items.map((item) => {
                    const targetHref =
                      item.resultUrl || `/results?id=${encodeURIComponent(String(item.id))}`;
                    return (
                      <tr key={`${item.type}-${item.id}`} className="hover:bg-white/[0.02]">
                        <td className="py-3 text-[#C6D2E0] font-medium whitespace-nowrap">
                          {item.date || '—'}
                        </td>
                        <td className="py-3 font-semibold text-[#F2F5F7]">
                          {item.shotName || 'Batting Shot'}
                        </td>
                        {historySegment === 'Sessions' && (
                          <td className="py-3 text-[#8FA3B8]">{item.balls} balls</td>
                        )}
                        <td className="py-3">
                          {item.score !== null && item.score !== undefined ? (
                            <span className={`badge-tag ${item.score < 70 ? 'badge-warning' : ''}`}>
                              {item.score}
                            </span>
                          ) : (
                            <span className="text-xs text-[#8FA3B8]">N/A</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            href={targetHref}
                            className="text-xs font-semibold text-[#6AEB87] hover:underline"
                          >
                            {historySegment === 'Sessions' ? 'View scorecard →' : 'View analysis →'}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
