/**
 * Shared pure helpers for computing Player-only statistics, session lifecycle state,
 * and recent activity without fabricated fallback values.
 */

import type { AnalysisSummary, Session } from '../types';

export function normalizeProfileBattingType(raw?: string | null): string {
  if (!raw) return '';
  const lower = raw.toLowerCase();
  if (lower.includes('left')) return 'Left-hand';
  if (lower.includes('right')) return 'Right-hand';
  return '';
}

export function isSessionLegacyUnavailable(
  session: Pick<Session, 'status' | 'lifecycleStage' | 'analysisStatus'>
): boolean {
  if (session.lifecycleStage === 'legacy_unavailable') return true;
  return (
    session.status === 'analysed' &&
    session.analysisStatus !== undefined &&
    session.analysisStatus !== null &&
    session.analysisStatus !== 'done'
  );
}

export function isSessionAnalysed(
  session: Pick<Session, 'status' | 'lifecycleStage' | 'analysisStatus'>
): boolean {
  if (isSessionLegacyUnavailable(session)) return false;
  return session.status === 'analysed' || session.lifecycleStage === 'analysed';
}

export function isSessionReadyForAnalysis(
  session: Pick<Session, 'status' | 'lifecycleStage' | 'analysisStatus' | 'balls' | 'uploadedBalls'>
): boolean {
  if (isSessionLegacyUnavailable(session) || isSessionAnalysed(session)) return false;
  if (session.lifecycleStage === 'ready_for_analysis') return true;
  return session.balls > 0 && session.uploadedBalls >= session.balls;
}

export function formatShortDate(isoOrDate?: string | null): string {
  if (!isoOrDate) return '—';
  try {
    const d = new Date(isoOrDate);
    if (isNaN(d.getTime())) return isoOrDate;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return isoOrDate;
  }
}

export interface DashboardStats {
  totalCount: number;
  sessionCount: number;
  individualCount: number;
  analysedCount: number;
  pendingCount: number;
}

export function computeDashboardStats(
  sessions: Session[],
  analyses: AnalysisSummary[]
): DashboardStats {
  const individualAnalyses = analyses.filter((a) => a.sourceType === 'individual');
  const analysedSessionsCount = sessions.filter(isSessionAnalysed).length;
  const completedIndividualCount = individualAnalyses.filter((a) => a.status === 'done').length;
  const pendingSessionsCount = sessions.filter(
    (s) => !isSessionAnalysed(s) && !isSessionLegacyUnavailable(s)
  ).length;
  const pendingIndividualCount = individualAnalyses.filter(
    (a) => a.status === 'queued' || a.status === 'processing'
  ).length;

  return {
    totalCount: sessions.length + individualAnalyses.length,
    sessionCount: sessions.length,
    individualCount: individualAnalyses.length,
    analysedCount: analysedSessionsCount + completedIndividualCount,
    pendingCount: pendingSessionsCount + pendingIndividualCount,
  };
}

export interface RecentActivityRow {
  key: string;
  date: string;
  shot: string;
  sourceLabel: 'Session' | 'Individual';
  score: number | null;
  statusLabel: string;
  href: string;
}

export function buildRecentActivity(
  sessions: Session[],
  analyses: AnalysisSummary[],
  limit: number = 5
): RecentActivityRow[] {
  const rows: RecentActivityRow[] = [];
  const seenSessionIds = new Set<number>();

  for (const a of analyses) {
    if (a.sessionId !== null) {
      seenSessionIds.add(a.sessionId);
    }

    const shotLabel = a.predictedShot || a.targetShot || 'Batting Shot';
    const isSession = a.sourceType === 'session' && a.sessionId !== null;
    const isDone = a.status === 'done';

    rows.push({
      key: `analysis-${a.analysisId}`,
      date: formatShortDate(a.createdAt),
      shot: shotLabel,
      sourceLabel: isSession ? 'Session' : 'Individual',
      score: isDone ? a.overallScore : null,
      statusLabel: isDone ? 'Analysed' : a.status || 'Pending',
      href: isSession
        ? isDone
          ? `/results?sessionId=${a.sessionId}`
          : `/upload/${a.sessionId}`
        : isDone
        ? `/results?id=${encodeURIComponent(a.analysisId)}`
        : '/analyze',
    });
  }

  for (const s of sessions) {
    if (seenSessionIds.has(s.id)) continue;
    const legacyUnavailable = isSessionLegacyUnavailable(s);
    const analysed = isSessionAnalysed(s);
    const ready = isSessionReadyForAnalysis(s);

    rows.push({
      key: `session-${s.id}`,
      date: s.date || '—',
      shot: s.shot,
      sourceLabel: 'Session',
      score: analysed && s.score !== undefined ? s.score : null,
      statusLabel: legacyUnavailable
        ? 'Unavailable'
        : analysed
        ? 'Analysed'
        : ready
        ? 'Ready for AI'
        : `Pending ${s.uploadedBalls}/${s.balls}`,
      href: analysed ? `/results?sessionId=${s.id}` : `/upload/${s.id}`,
    });
  }

  return rows.slice(0, limit);
}
