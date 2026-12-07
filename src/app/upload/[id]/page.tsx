'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AppLayout } from '../../../components/layout/AppLayout';
import { useApp } from '../../../context/AppContext';
import { databaseService } from '../../../services/database.service';
import { getAuthErrorMessage, isAuthApiError } from '../../../services/auth.service';
import { Icons } from '../../../components/ui/Icons';
import {
  isSessionAnalysed,
  isSessionLegacyUnavailable,
  isSessionReadyForAnalysis,
  formatShortDate,
} from '../../../utils/playerStats';
import { selectBestSessionDelivery } from '../../../utils/cricketInterpretation';
import {
  ALLOWED_VIDEO_EXTENSIONS,
  MAX_SESSION_VIDEO_MB,
} from '../../../utils/sessionValidation';
import type { AnalysisResult, SessionDetail, ShotResultRow } from '../../../types';

function findBallAnalysisRow(
  shotWiseResults: ShotResultRow[] | undefined,
  ballNumber: number
): ShotResultRow | undefined {
  if (!shotWiseResults || shotWiseResults.length === 0) return undefined;
  const prefix = `ball ${ballNumber}:`;
  return shotWiseResults.find((row) =>
    row.shot.trim().toLowerCase().startsWith(prefix)
  );
}

export default function SessionBallUploadPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = Number(params?.id);
  const { user, authLoading, refreshData, showToast } = useApp();

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [sessionReport, setSessionReport] = useState<AnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [uploadingBalls, setUploadingBalls] = useState<Record<number, boolean>>({});
  const [ballErrors, setBallErrors] = useState<Record<number, string>>({});
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);

  const uploadingRef = useRef<Set<number>>(new Set());
  const analyzingRef = useRef<boolean>(false);

  const loadSessionDetail = useCallback(async () => {
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      setSession(null);
      setSessionReport(null);
      setLoadError('Invalid practice session ID.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const detail = await databaseService.getSessionDetail(sessionId);
      setSession(detail);

      if (isSessionAnalysed(detail)) {
        try {
          const report = await databaseService.getSessionAnalysisReport(sessionId);
          setSessionReport(report);
        } catch {
          setSessionReport(null);
        }
      } else {
        setSessionReport(null);
      }
    } catch (err: unknown) {
      setSession(null);
      setSessionReport(null);
      setLoadError(
        getAuthErrorMessage(err, `Failed to load practice session #${sessionId}.`)
      );
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setIsLoading(false);
      return;
    }
    loadSessionDetail();
  }, [authLoading, user, loadSessionDetail]);

  const handleFileUpload = async (
    ballNumber: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !session) return;

    if (uploadingRef.current.has(ballNumber)) return;
    uploadingRef.current.add(ballNumber);
    setUploadingBalls((prev) => ({ ...prev, [ballNumber]: true }));
    setBallErrors((prev) => {
      const next = { ...prev };
      delete next[ballNumber];
      return next;
    });

    try {
      await databaseService.uploadBallVideo(session.id, ballNumber, file);
      await loadSessionDetail();
      await refreshData();
      showToast(`Ball ${ballNumber} uploaded`);
    } catch (err: unknown) {
      const msg = getAuthErrorMessage(
        err,
        `Upload failed for Ball ${ballNumber}. Please retry with a valid video under ${MAX_SESSION_VIDEO_MB} MB.`
      );
      setBallErrors((prev) => ({ ...prev, [ballNumber]: msg }));
    } finally {
      uploadingRef.current.delete(ballNumber);
      setUploadingBalls((prev) => {
        const next = { ...prev };
        delete next[ballNumber];
        return next;
      });
    }
  };

  const handleTriggerAnalysis = async () => {
    if (!session || analyzingRef.current || isAnalyzing) return;

    analyzingRef.current = true;
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      await databaseService.analyzeSession(session.id);
      await loadSessionDetail();
      await refreshData();
      showToast('Session AI analysis completed!');
    } catch (err: unknown) {
      if (
        (isAuthApiError(err) && err.status === 409) ||
        getAuthErrorMessage(err, '').toLowerCase().includes('already in progress')
      ) {
        setAnalysisError('AI analysis is already in progress for this session. Please refresh shortly.');
        await loadSessionDetail();
      } else {
        setAnalysisError(
          getAuthErrorMessage(err, 'Session AI analysis failed. You can retry without re-uploading videos.')
        );
        await loadSessionDetail();
      }
    } finally {
      analyzingRef.current = false;
      setIsAnalyzing(false);
    }
  };

  const handleCancelSession = async () => {
    if (!session || isCancelling) return;
    setIsCancelling(true);
    try {
      await databaseService.cancelSession(session.id);
      await refreshData();
      showToast(`Session #${session.id} cancelled`);
      router.replace('/joined');
    } catch (err: unknown) {
      setAnalysisError(
        getAuthErrorMessage(err, `Could not cancel session #${session.id}.`)
      );
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <AppLayout title="Session detail">
        <div className="card-base text-center py-12 text-xs text-[#8FA3B8] animate-pulse">
          Loading practice session details...
        </div>
      </AppLayout>
    );
  }

  if (loadError || !session) {
    return (
      <AppLayout title="Session unavailable">
        <div className="card-base text-center py-12 px-6 space-y-4 max-w-lg mx-auto" role="alert">
          <div className="w-12 h-12 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
            <Icons.AlertTriangle size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#F2F5F7]">Unable to Open Session</h3>
            <p className="text-xs text-red-400 mt-1">
              {loadError || 'This practice session was not found or belongs to another Player.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <Link href="/joined" className="btn-primary text-xs py-2 px-4">
              ← Back to Practice Sessions
            </Link>
            <button
              type="button"
              onClick={loadSessionDetail}
              className="btn-outline text-xs py-2 px-4"
            >
              Retry
            </button>
          </div>
        </div>
      </AppLayout>
    );
  }

  const uploadedByBall = new Map(
    session.ballVideos.map((bv) => [bv.ballNumber, bv])
  );
  const uploadedCount = session.ballVideos.length;
  const totalBalls = session.balls;
  const isComplete = totalBalls > 0 && uploadedCount >= totalBalls;
  const isLegacyUnavailable = isSessionLegacyUnavailable(session);
  const isAnalysed = isSessionAnalysed(session);
  const isBackendAnalysing =
    !isLegacyUnavailable && (session.lifecycleStage === 'analysing' || isAnalyzing);
  const isAnalysisFailed =
    !isLegacyUnavailable && session.lifecycleStage === 'analysis_failed' && !isAnalysed;
  const isReadyForAnalysis = isSessionReadyForAnalysis(session) && !isBackendAnalysing;

  const progressPercent =
    totalBalls > 0 ? Math.min(100, Math.round((uploadedCount / totalBalls) * 100)) : 0;
  const displayScore =
    session.score ?? sessionReport?.overallScore ?? session.analysisReport?.overallScore ?? null;
  const canCancel =
    !isLegacyUnavailable &&
    !isAnalysed &&
    !isBackendAnalysing &&
    uploadedCount === 0 &&
    !session.analysisId;

  const targetMatchCount = sessionReport?.shotWiseResults
    ? sessionReport.shotWiseResults.filter((r) => r.matchesTarget === true).length
    : null;
  const bestDeliverySelection = sessionReport
    ? selectBestSessionDelivery(sessionReport.shotWiseResults, {
        targetShot: session.shot,
        analysisStatus: sessionReport.status,
        lifecycleStage: session.lifecycleStage,
      })
    : null;

  return (
    <AppLayout title={`Session · ${session.shot}`}>
      <div className="space-y-6">
        <div>
          <Link
            href="/joined"
            className="text-xs font-semibold text-[#6AEB87] hover:underline mb-2 inline-flex items-center gap-1"
          >
            ← Back to practice sessions
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-1">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
                {session.shot} Session #{session.id}
              </h2>
              <p className="text-sm text-[#8FA3B8] mt-1">
                Target Shot: <span className="text-[#F2F5F7] font-semibold">{session.shot}</span>
                {' · '}
                {totalBalls} deliveries
                {session.date ? ` · ${session.date}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {isLegacyUnavailable ? (
                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Legacy Unavailable
                </span>
              ) : isAnalysed ? (
                <span className="badge-tag">
                  Analysed{displayScore !== null ? ` · ${displayScore}/100` : ''}
                </span>
              ) : isBackendAnalysing ? (
                <span className="badge-tag badge-warning">Analysing...</span>
              ) : isAnalysisFailed ? (
                <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-red-500/15 text-red-400 border border-red-500/30">
                  Analysis Failed
                </span>
              ) : isComplete ? (
                <span className="badge-tag badge-warning">Ready for AI</span>
              ) : (
                <span className="badge-tag badge-warning">Needs Uploads</span>
              )}

              {canCancel && (
                <button
                  type="button"
                  onClick={handleCancelSession}
                  disabled={isCancelling}
                  className="text-xs text-red-400 hover:text-red-300 px-3 py-1 rounded-lg border border-red-500/30 hover:bg-red-500/10 disabled:opacity-50"
                >
                  {isCancelling ? 'Cancelling...' : 'Cancel session'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Upload Constraints Info */}
        {!isAnalysed && !isLegacyUnavailable && (
          <div className="p-3.5 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] text-xs text-[#C6D2E0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              Upload one front-facing batting clip per delivery ({ALLOWED_VIDEO_EXTENSIONS.join(', ')}, max{' '}
              <b className="text-[#6AEB87]">{MAX_SESSION_VIDEO_MB} MB</b> per clip).
            </span>
            <span className="text-[#8FA3B8]">
              {uploadedCount}/{totalBalls} balls uploaded
            </span>
          </div>
        )}

        {/* Progress & Ball Slots Card */}
        <div className="card-base space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-bold text-[#F2F5F7]">
              {uploadedCount} of {totalBalls} deliveries uploaded
            </span>
            <span className="text-xs text-[#6AEB87] font-semibold">{progressPercent}%</span>
          </div>

          <div className="w-full h-2.5 bg-[#08172A] rounded-full overflow-hidden border border-[rgba(143,163,184,0.18)]">
            <div
              className="h-full bg-gradient-to-r from-[#2FA95C] to-[#6AEB87] rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Ball Slots 1..totalBalls */}
          <div className="divide-y divide-[rgba(143,163,184,0.1)] pt-2">
            {Array.from({ length: totalBalls }, (_, i) => {
              const ballNumber = i + 1;
              const bv = uploadedByBall.get(ballNumber);
              const isUploadingThis = Boolean(uploadingBalls[ballNumber]);
              const slotError = ballErrors[ballNumber];
              const ballReport = findBallAnalysisRow(
                sessionReport?.shotWiseResults,
                ballNumber
              );

              return (
                <div key={ballNumber} className="py-3.5 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                          isAnalysed && ballReport
                            ? ballReport.matchesTarget === false
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-[#6AEB87]/20 text-[#6AEB87]'
                            : bv
                            ? 'bg-[#6AEB87]/20 text-[#6AEB87]'
                            : slotError
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-[#08172A] text-[#8FA3B8] border border-[rgba(143,163,184,0.18)]'
                        }`}
                      >
                        {ballNumber}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[#F2F5F7]">
                            Ball {ballNumber}
                          </span>
                          {ballReport?.isBest ? (
                            <span className="badge-tag text-[10px]">Best Target Match</span>
                          ) : (
                            bestDeliverySelection?.scoreLeaderBallNumber === ballNumber &&
                            ballReport?.matchesTarget !== true && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                                Score Leader · Mismatch
                              </span>
                            )
                          )}
                        </div>

                        {isAnalysed && ballReport ? (
                          <div className="text-xs text-[#C6D2E0] mt-0.5 flex flex-wrap items-center gap-2">
                            <span>
                              Predicted:{' '}
                              <b className="text-[#F2F5F7]">
                                {ballReport.predictedShot || session.shot}
                              </b>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                ballReport.matchesTarget === true
                                  ? 'bg-[#6AEB87]/15 text-[#6AEB87]'
                                  : ballReport.matchesTarget === false
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'bg-[#08172A] text-[#8FA3B8]'
                              }`}
                            >
                              {ballReport.matchesTarget === true
                                ? 'Matches target'
                                : ballReport.matchesTarget === false
                                ? `Target mismatch (Target: ${ballReport.targetShot || session.shot})`
                                : 'Evaluated'}
                            </span>
                            <span className="text-[#8FA3B8]">
                              Score: <b className="text-[#6AEB87]">{ballReport.score}</b> · Match{' '}
                              {ballReport.match}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[#8FA3B8] block">
                            {isUploadingThis
                              ? 'Uploading and validating delivery video...'
                              : bv
                              ? `Uploaded${bv.uploadedAt ? ` · ${formatShortDate(bv.uploadedAt)}` : ''}`
                              : slotError
                              ? 'Upload failed — please retry'
                              : 'Awaiting delivery video'}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      {isLegacyUnavailable ? (
                        <span className="text-xs text-amber-300/90 px-2.5 py-1 rounded border border-amber-500/25 bg-amber-500/10">
                          Artifacts unavailable
                        </span>
                      ) : isAnalysed ? (
                        <Link
                          href={`/results?sessionId=${session.id}&ball=${ballNumber}`}
                          className="btn-outline text-xs py-1.5 px-3"
                        >
                          Inspect Ball {ballNumber} →
                        </Link>
                      ) : isBackendAnalysing ? (
                        <span className="badge-tag badge-warning">
                          {bv ? 'Analysing...' : 'Pending'}
                        </span>
                      ) : bv ? (
                        <>
                          <span className="badge-tag">Uploaded ✓</span>
                          <label className="text-xs text-[#8FA3B8] hover:text-[#6AEB87] cursor-pointer px-2 py-1 rounded border border-[rgba(143,163,184,0.2)]">
                            <span>{isUploadingThis ? 'Replacing...' : 'Replace'}</span>
                            <input
                              type="file"
                              accept=".mp4,.mov,.avi,.mkv,.webm,video/*"
                              disabled={isUploadingThis}
                              onChange={(e) => handleFileUpload(ballNumber, e)}
                              className="hidden"
                            />
                          </label>
                        </>
                      ) : (
                        <label className="btn-primary text-xs py-1.5 px-3 cursor-pointer shadow-md shadow-[#6AEB87]/10 flex items-center gap-1.5">
                          <Icons.Upload size={14} />
                          <span>
                            {isUploadingThis
                              ? 'Uploading...'
                              : slotError
                              ? 'Retry upload'
                              : 'Choose video'}
                          </span>
                          <input
                            type="file"
                            accept=".mp4,.mov,.avi,.mkv,.webm,video/*"
                            disabled={isUploadingThis}
                            onChange={(e) => handleFileUpload(ballNumber, e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  {slotError && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300"
                    >
                      {slotError}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Lifecycle Action Banner */}
        <div className="card-base border-[#2FA95C] bg-[#0A192C] p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#6AEB87]/20 text-[#6AEB87] flex items-center justify-center flex-shrink-0">
                {isLegacyUnavailable ? (
                  <Icons.AlertTriangle size={20} className="text-amber-400" />
                ) : isAnalysed ? (
                  <Icons.Check size={20} />
                ) : isAnalysisFailed ? (
                  <Icons.AlertTriangle size={20} className="text-red-400" />
                ) : (
                  <Icons.Brain size={20} />
                )}
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#F2F5F7]">
                  {isLegacyUnavailable
                    ? 'Legacy Session Report Unavailable'
                    : isAnalysed
                    ? displayScore !== null
                      ? `Session Analysed · Overall Score ${displayScore}/100`
                      : 'Session Analysed'
                    : isBackendAnalysing
                    ? 'AI Analysis In Progress'
                    : isAnalysisFailed
                    ? 'Previous AI Analysis Failed'
                    : isReadyForAnalysis
                    ? 'All deliveries uploaded — Ready for AI Analysis'
                    : `Upload ${totalBalls - uploadedCount} more ${totalBalls - uploadedCount === 1 ? 'delivery' : 'deliveries'} to analyse`}
                </h4>
                <p className="text-xs text-[#8FA3B8]">
                  {isLegacyUnavailable
                    ? 'This historical session was recorded with an incomplete analysis and its original delivery video files are unavailable.'
                    : isAnalysed
                    ? bestDeliverySelection?.status === 'no_match'
                      ? `No target-matched delivery available yet. 0 of ${sessionReport?.shotWiseResults?.length ?? totalBalls} deliveries matched ${session.shot}.`
                      : bestDeliverySelection?.status === 'matched' &&
                        bestDeliverySelection.bestBallNumber !== null
                      ? `${targetMatchCount ?? 0} of ${sessionReport?.shotWiseResults?.length ?? totalBalls} deliveries matched ${session.shot}. Best target-matched delivery: Ball ${bestDeliverySelection.bestBallNumber} (${bestDeliverySelection.bestDelivery?.score}/100).`
                      : targetMatchCount !== null && sessionReport?.shotWiseResults
                      ? `${targetMatchCount} of ${sessionReport.shotWiseResults.length} deliveries matched your target shot (${session.shot}).`
                      : 'View full shot verification, biomechanics metrics, and contact-frame overlays.'
                    : isBackendAnalysing
                    ? 'The backend runs pose estimation and shot classification across every uploaded delivery.'
                    : isAnalysisFailed
                    ? 'All uploaded delivery clips remain saved. Click Retry AI Analysis to try again.'
                    : isReadyForAnalysis
                    ? `Run AI pose tracking and verify each delivery against your target shot (${session.shot}).`
                    : 'Backend analysis evaluates the full completed session once all deliveries are uploaded.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {(isReadyForAnalysis || isAnalysisFailed) && (
                <button
                  type="button"
                  onClick={handleTriggerAnalysis}
                  disabled={isAnalyzing}
                  className="btn-primary text-xs py-2 px-4 shadow-lg shadow-[#6AEB87]/20 flex items-center gap-2 disabled:opacity-50"
                >
                  {isAnalyzing ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-[#01101E] border-t-transparent rounded-full animate-spin" />
                      <span>Running AI Analysis...</span>
                    </>
                  ) : (
                    <span>{isAnalysisFailed ? 'Retry AI Analysis' : 'Run AI Analysis'}</span>
                  )}
                </button>
              )}

              {isBackendAnalysing && !isAnalyzing && (
                <button
                  type="button"
                  onClick={loadSessionDetail}
                  className="btn-outline text-xs py-2 px-4"
                >
                  Refresh Status
                </button>
              )}

              {isAnalysed && (
                <Link
                  href={`/results?sessionId=${session.id}`}
                  className="btn-primary text-xs py-2 px-4"
                >
                  View Full Session Scorecard →
                </Link>
              )}
            </div>
          </div>

          {analysisError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-3 flex-wrap"
            >
              <span>{analysisError}</span>
              {(isComplete && !isAnalysed) && (
                <button
                  type="button"
                  onClick={handleTriggerAnalysis}
                  disabled={isAnalyzing}
                  className="btn-outline text-xs py-1 px-3 border-red-500 text-red-300 hover:bg-red-500/20"
                >
                  Retry Analysis
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
