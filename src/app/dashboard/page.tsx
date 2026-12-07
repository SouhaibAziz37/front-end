'use client';

import React from 'react';
import Link from 'next/link';
import { useApp } from '../../context/AppContext';
import { AppLayout } from '../../components/layout/AppLayout';
import { Icons } from '../../components/ui/Icons';
import { buildRecentActivity, computeDashboardStats } from '../../utils/playerStats';

export default function DashboardPage() {
  const {
    user,
    sessions,
    analyses,
    latestAnalysisReport,
    dataLoading,
    dataError,
    refreshData,
  } = useApp();

  const rawName = user?.name || 'Player';
  const firstName = rawName.split(' ')[0] || rawName;

  const stats = computeDashboardStats(sessions, analyses);
  const recentActivity = buildRecentActivity(sessions, analyses, 4);

  const latestHref = latestAnalysisReport
    ? latestAnalysisReport.sessionId
      ? `/results?sessionId=${latestAnalysisReport.sessionId}`
      : `/results?id=${encodeURIComponent(latestAnalysisReport.analysis_id || latestAnalysisReport.id)}`
    : '/results';

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
              Hi, {firstName}
            </h2>
            <p className="text-sm text-[#8FA3B8] mt-1">
              Here is where your cricket training stands today.
            </p>
          </div>
          <span className="badge-tag self-start sm:self-auto uppercase">
            Player View
          </span>
        </div>

        {/* Hero Banner */}
        <div className="card-base border-[#2FA95C] bg-gradient-to-r from-[#08172A] via-[#0A192C] to-[#08172A] p-6 relative overflow-hidden shadow-xl">
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#6AEB87]/5 rounded-full blur-3xl pointer-events-none" />
          <span className="badge-tag mb-2 font-mono">
            AI BATTING ASSISTANT
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-[#F2F5F7] tracking-tight mt-1 mb-2">
            Improve your <span className="text-[#6AEB87]">batting craft</span>
          </h2>
          <p className="text-sm sm:text-base text-[#C6D2E0] max-w-xl leading-relaxed mb-5">
            Track your practice sessions, upload ball-by-ball net videos, and review AI gesture analysis and technique feedback.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/joined"
              className="btn-primary shadow-lg shadow-[#6AEB87]/20"
            >
              View Joined Sessions
            </Link>
            <Link href="/analyze" className="btn-outline">
              Individual Practice
            </Link>
          </div>
        </div>

        {/* Error Banner if API sync failed */}
        {dataError && (
          <div
            role="alert"
            className="card-base border-red-500/30 bg-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-red-300">
              <Icons.AlertTriangle size={16} className="text-red-400 shrink-0" />
              <span>Could not load your latest activity: {dataError}</span>
            </div>
            <button
              type="button"
              onClick={() => refreshData()}
              className="btn-outline text-xs py-1 px-3 border-red-500/40 text-red-300 hover:bg-red-500/20 self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card-base">
            <div className="text-3xl font-extrabold text-[#6AEB87]">
              {dataLoading ? '—' : stats.totalCount}
            </div>
            <div className="text-sm font-semibold text-[#F2F5F7] mt-1">Total activity</div>
            <div className="text-xs text-[#8FA3B8] mt-0.5">
              {stats.sessionCount} practice · {stats.individualCount} individual
            </div>
          </div>
          <div className="card-base">
            <div className="text-3xl font-extrabold text-[#6AEB87]">
              {dataLoading ? '—' : stats.analysedCount}
            </div>
            <div className="text-sm font-semibold text-[#F2F5F7] mt-1">Analysed</div>
            <div className="text-xs text-[#8FA3B8] mt-0.5">Completed AI evaluations</div>
          </div>
          <div className="card-base">
            <div className="text-3xl font-extrabold text-[#F5B84B]">
              {dataLoading ? '—' : stats.pendingCount}
            </div>
            <div className="text-sm font-semibold text-[#F2F5F7] mt-1">Pending</div>
            <div className="text-xs text-[#8FA3B8] mt-0.5">Awaiting deliveries or AI run</div>
          </div>
        </div>

        {/* Quick Menus Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/joined" className="card-base hover:border-[#2FA95C] transition-all transform hover:-translate-y-0.5 group">
            <div className="text-[#6AEB87] mb-2"><Icons.Calendar size={22} /></div>
            <h3 className="text-base font-bold text-[#F2F5F7] group-hover:text-[#6AEB87] transition-colors">Joined sessions</h3>
            <p className="text-xs text-[#8FA3B8] mt-1">View your practice sessions and uploads</p>
          </Link>
          <Link href="/analyze" className="card-base hover:border-[#2FA95C] transition-all transform hover:-translate-y-0.5 group">
            <div className="text-[#6AEB87] mb-2"><Icons.Video size={22} /></div>
            <h3 className="text-base font-bold text-[#F2F5F7] group-hover:text-[#6AEB87] transition-colors">Individual analysis</h3>
            <p className="text-xs text-[#8FA3B8] mt-1">Practise on your own and get AI feedback</p>
          </Link>
          <Link href="/shots" className="card-base hover:border-[#2FA95C] transition-all transform hover:-translate-y-0.5 group">
            <div className="text-[#6AEB87] mb-2"><Icons.Shots size={22} /></div>
            <h3 className="text-base font-bold text-[#F2F5F7] group-hover:text-[#6AEB87] transition-colors">Shot library</h3>
            <p className="text-xs text-[#8FA3B8] mt-1">Reference guides for all 5 approved shots</p>
          </Link>
          <Link href="/progress" className="card-base hover:border-[#2FA95C] transition-all transform hover:-translate-y-0.5 group">
            <div className="text-[#6AEB87] mb-2"><Icons.Chart size={22} /></div>
            <h3 className="text-base font-bold text-[#F2F5F7] group-hover:text-[#6AEB87] transition-colors">My progress</h3>
            <p className="text-xs text-[#8FA3B8] mt-1">Score trend from analysed sessions</p>
          </Link>
        </div>

        {/* Lower Content Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Latest Result Card */}
          <div className="card-base flex flex-col justify-between">
            {dataLoading && !latestAnalysisReport ? (
              <div className="py-8 text-center text-xs text-[#8FA3B8] animate-pulse">
                Loading your latest AI result...
              </div>
            ) : latestAnalysisReport ? (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-lg font-bold text-[#F2F5F7]">Latest AI result</h3>
                  <span className="badge-tag font-bold text-sm">
                    {latestAnalysisReport.overallScore !== null &&
                    latestAnalysisReport.overallScore !== undefined
                      ? `${latestAnalysisReport.overallScore} / 100`
                      : 'Analysed'}
                  </span>
                </div>
                <p className="text-sm text-[#C6D2E0] mb-4">
                  {latestAnalysisReport.shotDetected}
                  {latestAnalysisReport.date ? ` · ${latestAnalysisReport.date}` : ''}
                </p>

                {latestAnalysisReport.metrics.length > 0 ? (
                  <div className="space-y-3 mb-5">
                    {latestAnalysisReport.metrics.slice(0, 3).map((m) => (
                      <div key={m.name}>
                        <div className="flex justify-between text-xs text-[#C6D2E0] mb-1">
                          <span>{m.name}</span>
                          <span className="font-bold text-[#6AEB87]">{m.score}%</span>
                        </div>
                        <div className="w-full h-2 bg-[#08172A] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#2FA95C] rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, m.score))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#8FA3B8] mb-5">
                    No biomechanical sub-metrics recorded for this analysis.
                  </p>
                )}

                <Link href={latestHref} className="btn-outline text-xs py-1.5 px-3 inline-block">
                  View full analysis & drill plan →
                </Link>
              </div>
            ) : (
              <div className="py-6 text-center space-y-3 my-auto">
                <div className="w-11 h-11 rounded-xl bg-[#6AEB87]/10 border border-[#6AEB87]/20 flex items-center justify-center text-[#6AEB87] mx-auto">
                  <Icons.Brain size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F2F5F7]">No analyses yet</h3>
                  <p className="text-xs text-[#8FA3B8] mt-1 max-w-xs mx-auto leading-relaxed">
                    Record or upload a batting video to receive your first AI shot classification and technique score.
                  </p>
                </div>
                <Link href="/analyze" className="btn-primary text-xs py-2 px-4 inline-block">
                  Start individual analysis
                </Link>
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div className="card-base">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-[#F2F5F7]">Recent activity</h3>
              <Link href="/history" className="text-xs text-[#6AEB87] hover:underline font-semibold">
                View all →
              </Link>
            </div>

            {dataLoading && recentActivity.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#8FA3B8] animate-pulse">
                Loading your recent practice activity...
              </div>
            ) : recentActivity.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <div className="w-11 h-11 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] flex items-center justify-center text-[#8FA3B8] mx-auto">
                  <Icons.Clock size={20} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F2F5F7]">No practice history yet</p>
                  <p className="text-xs text-[#8FA3B8] mt-1 max-w-xs mx-auto">
                    Your analysed sessions and individual practice clips will appear here once completed.
                  </p>
                </div>
                <Link href="/shots" className="btn-outline text-xs py-1.5 px-3 inline-block">
                  Explore shot library
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-[#8FA3B8] uppercase border-b border-[rgba(143,163,184,0.18)]">
                      <th className="pb-3">Date</th>
                      <th className="pb-3">Shot</th>
                      <th className="pb-3 text-right">Status / Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(143,163,184,0.1)]">
                    {recentActivity.map((item) => (
                      <tr key={item.key} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 text-[#C6D2E0] whitespace-nowrap">{item.date}</td>
                        <td className="py-2.5 font-semibold text-[#F2F5F7]">
                          <Link href={item.href} className="hover:text-[#6AEB87] transition-colors">
                            {item.shot}
                          </Link>
                        </td>
                        <td className="py-2.5 text-right font-bold">
                          {item.score !== null ? (
                            <span className="text-[#6AEB87]">{item.score}</span>
                          ) : (
                            <span className="text-xs text-[#F5B84B]">{item.statusLabel}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
