'use client';

import React, { useState, useEffect, Suspense, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppLayout } from '../../components/layout/AppLayout';
import { Icons } from '../../components/ui/Icons';
import { useApp } from '../../context/AppContext';
import { aiService } from '../../services/ai.service';
import { databaseService } from '../../services/database.service';
import { getAuthErrorMessage } from '../../services/auth.service';
import { normalizeProfileBattingType } from '../../utils/playerStats';
import {
  buildStructuredFeedback,
  interpretBiomechanicalMetric,
  resolveIndividualTargetVerification,
  selectBestSessionDelivery,
  summarizeSessionAnalyses,
} from '../../utils/cricketInterpretation';
import {
  computeFrameJointAngles,
  parsePoseLandmarksCsv,
  selectFrameLandmarks,
  type PoseLandmarkPoint,
} from '../../utils/landmarkAngles';
import { ShotReferenceWireframe } from '../../components/results/ShotReferenceWireframe';
import {
  ContactFramePoseInspector,
  type ContactViewMode,
} from '../../components/results/ContactFramePoseInspector';
import type { AnalysisResult, SessionDetail } from '../../types';

/**
 * Fetches a Bearer-protected media artifact into an object URL and revokes it cleanly.
 */
function useAuthorizedMediaUrl(sourceUrl?: string | null): {
  blobUrl: string | null;
  failed: boolean;
  loading: boolean;
} {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(Boolean(sourceUrl));

  useEffect(() => {
    if (!sourceUrl) {
      setBlobUrl(null);
      setFailed(false);
      setLoading(false);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setFailed(false);

    aiService.fetchAuthorizedArtifactBlobUrl(sourceUrl).then((url) => {
      if (!active) {
        if (url && typeof URL !== 'undefined') URL.revokeObjectURL(url);
        return;
      }
      if (url) {
        createdUrl = url;
        setBlobUrl(url);
        setFailed(false);
      } else {
        setBlobUrl(null);
        setFailed(true);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      if (createdUrl && typeof URL !== 'undefined') {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [sourceUrl]);

  return { blobUrl, failed, loading };
}

function extractBallNumberFromLabel(label: string): number | null {
  const match = label.match(/^Ball\s+(\d+)\s*:/i);
  return match ? Number(match[1]) : null;
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const analysisIdParam = searchParams?.get('id');
  const sessionIdParam = searchParams?.get('sessionId') || searchParams?.get('session_id');
  const ballParam = searchParams?.get('ball');
  const { user, authLoading } = useApp();

  const [analysisData, setAnalysisData] = useState<AnalysisResult | null>(null);
  const [sessionDetail, setSessionDetail] = useState<SessionDetail | null>(null);
  const [selectedBall, setSelectedBall] = useState<number | null>(() => {
    const parsed = ballParam ? Number(ballParam) : NaN;
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  });
  const [contactViewMode, setContactViewMode] =
    useState<ContactViewMode>('annotated_contact');
  const [handedness, setHandedness] = useState<'right' | 'left'>(() =>
    normalizeProfileBattingType(user?.battingType) === 'Left-hand' ? 'left' : 'right'
  );

  const [allLandmarks, setAllLandmarks] = useState<PoseLandmarkPoint[]>([]);
  const [landmarksLoading, setLandmarksLoading] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isEmpty, setIsEmpty] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [videoLoadError, setVideoLoadError] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const retryLoad = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const parsed = ballParam ? Number(ballParam) : NaN;
    setSelectedBall(Number.isInteger(parsed) && parsed > 0 ? parsed : null);
  }, [ballParam]);

  useEffect(() => {
    const norm = normalizeProfileBattingType(user?.battingType);
    if (norm === 'Left-hand') setHandedness('left');
    else if (norm === 'Right-hand') setHandedness('right');
  }, [user?.battingType]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setAnalysisData(null);
      setSessionDetail(null);
      setIsEmpty(false);
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    async function loadAnalysis() {
      setIsLoading(true);
      setLoadError(null);
      setIsEmpty(false);
      setVideoLoadError(false);

      const assertOwnership = (report: AnalysisResult) => {
        if (report.playerId && user && String(report.playerId) !== String(user.id)) {
          throw new Error('Access denied: this analysis belongs to a different Player account.');
        }
      };

      const fetchSessionContext = async (sid: number) => {
        try {
          const det = await databaseService.getSessionDetail(sid);
          if (isMounted) setSessionDetail(det);
        } catch {
          if (isMounted) setSessionDetail(null);
        }
      };

      // Case 1: Session ID provided (/results?sessionId=...)
      if (sessionIdParam && sessionIdParam.trim()) {
        const cleanSessionId = Number(sessionIdParam.trim());
        if (!isNaN(cleanSessionId) && cleanSessionId > 0) {
          try {
            const [report] = await Promise.all([
              databaseService.getSessionAnalysisReport(cleanSessionId),
              fetchSessionContext(cleanSessionId),
            ]);
            assertOwnership(report);
            if (isMounted) {
              setAnalysisData(report);
              setIsLoading(false);
            }
            return;
          } catch (err: unknown) {
            if (!analysisIdParam || !analysisIdParam.trim()) {
              if (isMounted) {
                setAnalysisData(null);
                setLoadError(
                  getAuthErrorMessage(
                    err,
                    `Failed to retrieve analysis report for session #${cleanSessionId}.`
                  )
                );
                setIsLoading(false);
              }
              return;
            }
          }
        } else {
          if (isMounted) {
            setAnalysisData(null);
            setLoadError('Invalid session ID requested.');
            setIsLoading(false);
          }
          return;
        }
      }

      // Case 2: Query param ID provided (/results?id=...)
      if (analysisIdParam && analysisIdParam.trim()) {
        const cleanId = analysisIdParam.trim();
        try {
          const report = await aiService.getAnalysisById(cleanId);
          assertOwnership(report);
          if (report.sessionId) {
            await fetchSessionContext(report.sessionId);
          } else if (isMounted) {
            setSessionDetail(null);
          }
          if (isMounted) {
            setAnalysisData(report);
            setIsLoading(false);
          }
        } catch (err: unknown) {
          if (isMounted) {
            setAnalysisData(null);
            setLoadError(
              getAuthErrorMessage(
                err,
                `Failed to retrieve analysis report for ID: ${cleanId}`
              )
            );
            setIsLoading(false);
          }
        }
        return;
      }

      // Case 3: No query ID -> fetch authenticated Player's own latest completed analysis
      try {
        const myAnalyses = await aiService.getMyAnalyses();
        const latestDone = myAnalyses.find((a) => a.status === 'done');
        if (!latestDone) {
          if (isMounted) {
            setAnalysisData(null);
            setSessionDetail(null);
            setIsEmpty(true);
            setIsLoading(false);
          }
          return;
        }

        const report =
          latestDone.sessionId !== null
            ? await databaseService.getSessionAnalysisReport(latestDone.sessionId)
            : await aiService.getAnalysisById(latestDone.analysisId);
        assertOwnership(report);
        if (latestDone.sessionId !== null) {
          await fetchSessionContext(latestDone.sessionId);
        } else if (isMounted) {
          setSessionDetail(null);
        }

        if (isMounted) {
          setAnalysisData(report);
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setAnalysisData(null);
          setLoadError(getAuthErrorMessage(err, 'Unable to load your analysis results.'));
          setIsLoading(false);
        }
      }
    }

    loadAnalysis();

    return () => {
      isMounted = false;
    };
  }, [analysisIdParam, sessionIdParam, authLoading, user, reloadTick]);

  const isSessionReport =
    analysisData?.sessionId !== undefined && analysisData?.sessionId !== null;
  const resolvedTargetShotName =
    analysisData?.targetShotVerification?.targetShot ||
    analysisData?.targetShot ||
    sessionDetail?.shot;

  const bestDeliverySelection = useMemo(() => {
    if (!analysisData || !isSessionReport) return null;
    return selectBestSessionDelivery(analysisData.shotWiseResults, {
      targetShot: resolvedTargetShotName,
      analysisStatus: analysisData.status,
      lifecycleStage: sessionDetail?.lifecycleStage,
    });
  }, [analysisData, isSessionReport, resolvedTargetShotName, sessionDetail?.lifecycleStage]);

  const hasNoTargetMatchDefault = Boolean(
    isSessionReport && selectedBall === null && bestDeliverySelection?.status === 'no_match'
  );
  const hasPendingBestDefault = Boolean(
    isSessionReport &&
      selectedBall === null &&
      (bestDeliverySelection?.status === 'pending' || bestDeliverySelection?.status === 'failed')
  );
  const withholdDefaultBestArtifacts = hasNoTargetMatchDefault || hasPendingBestDefault;

  const effectiveBallNumber = isSessionReport
    ? selectedBall ?? bestDeliverySelection?.bestBallNumber ?? null
    : null;

  const backendAlignedWithTargetMatch = Boolean(
    analysisData?.bestDeliveryStatus === 'no_match' ||
      (analysisData?.bestDeliveryStatus === 'matched' &&
        analysisData?.bestDelivery?.ball_number != null &&
        analysisData.bestDelivery.ball_number === bestDeliverySelection?.bestBallNumber)
  );

  const hasBackendBestMismatch = Boolean(
    isSessionReport &&
      bestDeliverySelection &&
      !backendAlignedWithTargetMatch &&
      (bestDeliverySelection.status === 'no_match' ||
        (bestDeliverySelection.status === 'matched' &&
          bestDeliverySelection.bestBallNumber !== null &&
          bestDeliverySelection.scoreLeaderBallNumber !== null &&
          bestDeliverySelection.bestBallNumber !== bestDeliverySelection.scoreLeaderBallNumber))
  );

  // Resolve artifact URLs (supports per-ball switching and target-matched best delivery in sessions)
  const perBallPrefix =
    !withholdDefaultBestArtifacts && analysisData?.sessionId && effectiveBallNumber
      ? `/api/analysis/session_${analysisData.sessionId}_ball_${effectiveBallNumber}`
      : null;

  const activeVideoUrl = withholdDefaultBestArtifacts
    ? null
    : perBallPrefix
    ? `${perBallPrefix}/video`
    : analysisData?.annotatedVideoUrl || null;

  const activeAnnotatedContactUrl = withholdDefaultBestArtifacts
    ? null
    : perBallPrefix
    ? `${perBallPrefix}/contact-frame-annotated`
    : analysisData?.contact?.annotated_image_url || null;

  const activeRawContactUrl = withholdDefaultBestArtifacts
    ? null
    : perBallPrefix
    ? `${perBallPrefix}/contact-frame`
    : analysisData?.contact?.image_url || null;

  const activeLandmarksCsvUrl = withholdDefaultBestArtifacts
    ? null
    : perBallPrefix
    ? `${perBallPrefix}/landmarks`
    : analysisData?.landmarksCsvUrl || null;

  const authorizedVideo = useAuthorizedMediaUrl(activeVideoUrl);
  const authorizedAnnotatedContact = useAuthorizedMediaUrl(activeAnnotatedContactUrl);
  const authorizedRawContact = useAuthorizedMediaUrl(activeRawContactUrl);

  // Fetch protected pose landmarks CSV when analysis or selected ball changes
  useEffect(() => {
    if (!activeLandmarksCsvUrl) {
      setAllLandmarks([]);
      setLandmarksLoading(false);
      return;
    }

    let active = true;
    setLandmarksLoading(true);
    aiService
      .fetchAuthorizedLandmarksCsv(activeLandmarksCsvUrl)
      .then((csvText) => {
        if (!active) return;
        setAllLandmarks(csvText ? parsePoseLandmarksCsv(csvText) : []);
      })
      .finally(() => {
        if (active) setLandmarksLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeLandmarksCsvUrl]);

  const activeBallRow = useMemo(() => {
    if (!isSessionReport || !analysisData?.shotWiseResults || effectiveBallNumber === null) {
      return null;
    }
    return (
      analysisData.shotWiseResults.find(
        (r) => extractBallNumberFromLabel(r.shot) === effectiveBallNumber
      ) || null
    );
  }, [analysisData, isSessionReport, effectiveBallNumber]);

  const effectiveContact = useMemo(() => {
    if (!analysisData) return undefined;
    if (!isSessionReport) return analysisData.contact;
    if (hasNoTargetMatchDefault) {
      return {
        status: 'not_detected' as const,
        explanation:
          'No target-matched delivery available yet. Click Inspect on an individual delivery below to review its contact frame.',
      };
    }
    if (hasPendingBestDefault) return undefined;
    if (activeBallRow?.contact) return activeBallRow.contact;
    if (
      selectedBall === null &&
      !hasBackendBestMismatch &&
      bestDeliverySelection?.status === 'matched'
    ) {
      return analysisData.contact;
    }
    return undefined;
  }, [
    analysisData,
    isSessionReport,
    hasNoTargetMatchDefault,
    hasPendingBestDefault,
    activeBallRow,
    selectedBall,
    hasBackendBestMismatch,
    bestDeliverySelection?.status,
  ]);

  const effectiveContactFrameNum = useMemo(() => {
    if (!analysisData || withholdDefaultBestArtifacts) return null;
    const rawFrame = effectiveContact?.frame_number;
    return typeof rawFrame === 'number' && Number.isInteger(rawFrame) && rawFrame >= 0
      ? rawFrame
      : null;
  }, [analysisData, withholdDefaultBestArtifacts, effectiveContact]);

  const contactFrameSelection = useMemo(
    () => selectFrameLandmarks(allLandmarks, effectiveContactFrameNum),
    [allLandmarks, effectiveContactFrameNum]
  );

  const jointAngles = useMemo(
    () =>
      contactFrameSelection.landmarks.length > 0
        ? computeFrameJointAngles(contactFrameSelection.landmarks, handedness)
        : [],
    [contactFrameSelection.landmarks, handedness]
  );

  // Loading State
  if (isLoading) {
    return (
      <div className="card-base text-center py-16 space-y-4 max-w-lg mx-auto animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-[#6AEB87]/15 border border-[#6AEB87]/30 flex items-center justify-center text-[#6AEB87] mx-auto animate-pulse">
          <Icons.Brain size={32} />
        </div>
        <div>
          <h3 className="text-xl font-bold text-[#F2F5F7]">Loading Analysis Results…</h3>
          <p className="text-xs text-[#8FA3B8] mt-1 font-mono">
            {analysisIdParam
              ? `Retrieving report for ID: ${analysisIdParam}`
              : sessionIdParam
              ? `Retrieving report for session #${sessionIdParam}`
              : 'Loading your latest completed analysis...'}
          </p>
        </div>
        <div className="w-full max-w-xs mx-auto h-2 bg-[#08172A] rounded-full overflow-hidden border border-[rgba(143,163,184,0.18)]">
          <div className="h-full bg-gradient-to-r from-[#2FA95C] to-[#6AEB87] rounded-full animate-pulse" />
        </div>
      </div>
    );
  }

  // Empty State
  if (isEmpty && !loadError) {
    return (
      <div className="card-base text-center py-16 px-6 space-y-5 max-w-lg mx-auto animate-fade-in">
        <div className="w-16 h-16 rounded-2xl bg-[#6AEB87]/10 border border-[#6AEB87]/25 flex items-center justify-center text-[#6AEB87] mx-auto">
          <Icons.Brain size={32} />
        </div>
        <div>
          <h3 className="text-xl font-bold text-[#F2F5F7]">No Analysis Results Yet</h3>
          <p className="text-xs text-[#8FA3B8] mt-2 max-w-md mx-auto leading-relaxed">
            You have not completed an AI batting analysis yet. Record or upload a batting clip—or create a practice session—to generate your first biomechanics scorecard.
          </p>
        </div>
        <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
          <Link href="/joined?new=1" className="btn-primary text-xs py-2 px-4 flex items-center gap-2">
            <Icons.Calendar size={16} />
            <span>Create Practice Session</span>
          </Link>
          <Link href="/analyze" className="btn-outline text-xs py-2 px-4 flex items-center gap-2">
            <Icons.Video size={16} />
            <span>Individual Analysis</span>
          </Link>
        </div>
      </div>
    );
  }

  // Error State
  if (loadError || !analysisData) {
    return (
      <div className="card-base text-center py-16 px-6 space-y-5 max-w-lg mx-auto animate-fade-in" role="alert">
        <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
          <Icons.AlertTriangle size={32} />
        </div>
        <div>
          <h3 className="text-xl font-bold text-[#F2F5F7]">Unable to Load Analysis</h3>
          <p className="text-xs text-red-400 mt-2 max-w-md mx-auto leading-relaxed">
            {loadError || 'The requested analysis report could not be found or the AI engine is unreachable.'}
          </p>
        </div>

        {analysisIdParam && (
          <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] text-xs text-[#8FA3B8] font-mono">
            Requested ID: <span className="text-[#C6D2E0]">{analysisIdParam}</span>
          </div>
        )}

        <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
          <Link href="/joined" className="btn-primary text-xs py-2 px-4">
            Practice Sessions
          </Link>
          <button
            type="button"
            onClick={retryLoad}
            className="btn-outline text-xs py-2 px-4"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const targetShotName = resolvedTargetShotName;
  const shotResults = analysisData.shotWiseResults || [];
  const inspectedRow =
    isSessionReport && selectedBall !== null
      ? shotResults.find((r) => extractBallNumberFromLabel(r.shot) === selectedBall) || null
      : null;

  const rawPredictedShotName =
    analysisData.targetShotVerification?.predictedShot ||
    analysisData.predictedShot ||
    analysisData.shotDetected;
  const rawMatchesTarget =
    analysisData.targetShotVerification?.matchesTarget ?? analysisData.targetShotMatch;
  const rawConfidence =
    analysisData.confidence !== undefined && analysisData.confidence !== null
      ? analysisData.confidence
      : null;

  const individualVerification = !isSessionReport
    ? resolveIndividualTargetVerification(analysisData)
    : null;

  const predictedShotName = isSessionReport
    ? inspectedRow
      ? inspectedRow.predictedShot || inspectedRow.shot
      : bestDeliverySelection?.status === 'matched' && bestDeliverySelection.bestDelivery
      ? bestDeliverySelection.bestDelivery.predictedShot || rawPredictedShotName
      : bestDeliverySelection?.status === 'no_match'
      ? 'No target-matched delivery available yet.'
      : bestDeliverySelection?.status === 'pending'
      ? 'Pending analysis'
      : rawPredictedShotName
    : individualVerification!.detectedShot;

  const matchesTarget = isSessionReport
    ? inspectedRow
      ? inspectedRow.matchesTarget
      : bestDeliverySelection?.status === 'matched'
      ? true
      : bestDeliverySelection?.status === 'no_match'
      ? false
      : rawMatchesTarget
    : individualVerification!.status === 'MATCHED'
    ? true
    : individualVerification!.status === 'MISMATCHED'
    ? false
    : undefined;

  const classificationConfidence = isSessionReport
    ? inspectedRow
      ? inspectedRow.match !== undefined && inspectedRow.match !== null
        ? inspectedRow.match / 100
        : null
      : bestDeliverySelection?.status === 'matched' && bestDeliverySelection.bestDelivery
      ? bestDeliverySelection.bestDelivery.match !== undefined &&
        bestDeliverySelection.bestDelivery.match !== null
        ? bestDeliverySelection.bestDelivery.match / 100
        : rawConfidence
      : bestDeliverySelection?.status === 'no_match'
      ? null
      : rawConfidence
    : rawConfidence;

  const interpretedMetrics = (analysisData.metrics || []).map(interpretBiomechanicalMetric);
  const structuredFeedback = buildStructuredFeedback(analysisData, targetShotName);
  const sessionSummary = isSessionReport
    ? summarizeSessionAnalyses(analysisData, sessionDetail)
    : null;
  const activeAnalysisId = analysisData.analysis_id || analysisData.id;

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
              {isSessionReport
                ? `${targetShotName || analysisData.shotDetected} Session Insights`
                : individualVerification && individualVerification.targetShot !== 'Not specified'
                ? `${individualVerification.targetShot} Analysis`
                : predictedShotName !== 'Unavailable'
                ? `${predictedShotName} Analysis`
                : 'Batting Shot Analysis'}
            </h2>
            <span className="badge-tag">{analysisData.status || 'done'}</span>
            {isSessionReport && classificationConfidence !== null && (
              <span className="badge-tag font-mono">
                {(classificationConfidence * 100).toFixed(0)}% Classifier Conf.
              </span>
            )}
          </div>
          <p className="text-sm text-[#8FA3B8] mt-1">
            {analysisData.date ? `Recorded ${analysisData.date} · ` : ''}
            {isSessionReport ? `Session #${analysisData.sessionId} · ` : ''}
            {activeAnalysisId ? (
              <>
                Analysis ID:{' '}
                <span className="font-mono text-[#C6D2E0] font-semibold">{activeAnalysisId}</span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {isSessionReport && (
            <Link href={`/upload/${analysisData.sessionId}`} className="btn-outline text-xs py-2 px-3">
              Session Deliveries
            </Link>
          )}
          <Link href="/analyze" className="btn-outline flex items-center gap-2 text-xs py-2 px-3">
            <Icons.Video size={16} />
            <span>New analysis</span>
          </Link>
        </div>
      </div>

      {/* Analysis Overview & Target-Shot Verification Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Shot Identification & Target Verification (2 cols) */}
        <div
          className={`lg:col-span-2 card-base space-y-3 ${
            matchesTarget === false
              ? 'border-amber-500/40 bg-amber-500/5'
              : matchesTarget === true
              ? 'border-[#2FA95C]/50'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#8FA3B8]">
              {isSessionReport && inspectedRow
                ? `Ball ${selectedBall} · Shot Identification & Target Verification`
                : 'Shot Identification & Target Verification'}
            </h3>
            {isSessionReport ? (
              selectedBall === null && bestDeliverySelection?.status === 'no_match' ? (
                <span className="text-xs px-3 py-1 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  No Target Match Yet
                </span>
              ) : matchesTarget === true ? (
                <span className="badge-tag">Match · Target Confirmed ✓</span>
              ) : matchesTarget === false ? (
                <span className="text-xs px-3 py-1 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Mismatch · Differs From Target
                </span>
              ) : (
                <span className="text-xs text-[#8FA3B8]">No target shot recorded</span>
              )
            ) : individualVerification?.status === 'MATCHED' ? (
              <span className="badge-tag">MATCHED ✓</span>
            ) : individualVerification?.status === 'MISMATCHED' ? (
              <span className="text-xs px-3 py-1 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                MISMATCHED
              </span>
            ) : (
              <span className="text-xs px-3 py-1 rounded-full font-bold bg-slate-500/15 text-[#C6D2E0] border border-[rgba(143,163,184,0.3)]">
                Unable to Verify
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.16)]">
              <div className="text-[11px] text-[#8FA3B8] uppercase">
                {isSessionReport ? 'Target Shot' : 'Selected Target Shot'}
              </div>
              <div className="text-base font-bold text-[#F2F5F7] mt-0.5">
                {isSessionReport
                  ? targetShotName || 'Not specified'
                  : individualVerification?.targetShot || 'Not specified'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.16)]">
              <div className="text-[11px] text-[#8FA3B8] uppercase">
                {isSessionReport && selectedBall === null
                  ? 'Best Target-Matched Delivery'
                  : 'AI-Detected Shot'}
              </div>
              <div
                className={`text-base font-bold mt-0.5 ${
                  hasNoTargetMatchDefault
                    ? 'text-amber-300 text-sm'
                    : !isSessionReport && individualVerification?.detectedShot === 'Unavailable'
                    ? 'text-[#C6D2E0]'
                    : 'text-[#6AEB87]'
                }`}
              >
                {predictedShotName}
              </div>
              {isSessionReport &&
                selectedBall === null &&
                bestDeliverySelection?.status === 'matched' &&
                bestDeliverySelection.bestBallNumber !== null && (
                  <div className="text-[11px] text-[#8FA3B8] mt-0.5">
                    Ball {bestDeliverySelection.bestBallNumber} · Score{' '}
                    {bestDeliverySelection.bestDelivery?.score}/100
                  </div>
                )}
            </div>
            {isSessionReport ? (
              <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.16)]">
                <div className="text-[11px] text-[#8FA3B8] uppercase">Classification Confidence</div>
                <div className="text-base font-bold text-[#F2F5F7] mt-0.5 font-mono">
                  {classificationConfidence !== null
                    ? `${(classificationConfidence * 100).toFixed(0)}%`
                    : 'Unavailable'}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.16)]">
                <div className="text-[11px] text-[#8FA3B8] uppercase">Verification Status</div>
                <div
                  className={`text-base font-extrabold mt-0.5 ${
                    individualVerification?.status === 'MATCHED'
                      ? 'text-[#6AEB87]'
                      : individualVerification?.status === 'MISMATCHED'
                      ? 'text-amber-300'
                      : 'text-[#C6D2E0]'
                  }`}
                >
                  {individualVerification?.status || 'Unable to Verify'}
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-[#C6D2E0] leading-relaxed">
            {!isSessionReport && individualVerification
              ? individualVerification.explanation
              : isSessionReport && selectedBall === null && bestDeliverySelection?.status === 'no_match'
              ? `No target-matched delivery available yet. Every analysed delivery in this session was classified as a shot other than "${targetShotName}", so no delivery is eligible for Best Delivery.`
              : isSessionReport && selectedBall === null && bestDeliverySelection?.status === 'pending'
              ? 'No deliveries have been analysed yet. Upload and analyse session videos to identify your best target-matched delivery.'
              : matchesTarget === false
              ? `The AI classified the observed swing pattern as "${predictedShotName}", whereas your practice target was "${targetShotName}". A mismatch suggests checking foot alignment, stance setup, and swing path against the target reference guide below.`
              : matchesTarget === true
              ? `The AI classified your stroke pattern as "${predictedShotName}", matching your target ("${targetShotName}"). Note: matching classification confirms stroke type—review the measured biomechanical indicators below to assess technical execution.`
              : `AI predicted shot: ${predictedShotName}. Confidence reflects pattern-classification certainty, not technical technique quality.`}
          </p>
        </div>

        {/* Overall Backend Analysis Card (1 col) */}
        <div className="card-base flex flex-col justify-between space-y-3">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#8FA3B8]">
              Overall Analysis Status
            </h3>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-xs text-[#C6D2E0]">Backend Technique Score</span>
              <span className="text-3xl font-black text-[#6AEB87]">
                {analysisData.overallScore !== null && analysisData.overallScore !== undefined
                  ? `${analysisData.overallScore}`
                  : 'N/A'}
              </span>
            </div>
            <p className="text-[11px] text-[#8FA3B8] mt-1">
              {isSessionReport && bestDeliverySelection?.status === 'matched' && bestDeliverySelection.bestDelivery
                ? `Best target-matched delivery: Ball ${bestDeliverySelection.bestBallNumber} (${bestDeliverySelection.bestDelivery.score}/100).`
                : isSessionReport && bestDeliverySelection?.status === 'no_match'
                ? 'No target-matched delivery available yet.'
                : analysisData.overallScore !== null && analysisData.overallScore !== undefined
                ? 'Out of 100 from backend class-aware biomechanical evaluator.'
                : 'Backend did not provide an overall numeric score for this run.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[rgba(143,163,184,0.15)] text-xs">
            <div>
              <span className="text-[#8FA3B8] block text-[11px]">Metrics Measured</span>
              <span className="font-bold text-[#F2F5F7]">{interpretedMetrics.length}</span>
            </div>
            <div>
              <span className="text-[#8FA3B8] block text-[11px]">Contact Detection</span>
              <span className="font-bold text-[#F2F5F7]">
                {(effectiveContact ?? analysisData.contact)?.status === 'likely_contact'
                  ? 'Likely'
                  : (effectiveContact ?? analysisData.contact)?.status === 'uncertain'
                  ? 'Uncertain'
                  : 'Not detected'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Session Summary Banner (When viewing a multi-ball session) */}
      {isSessionReport && sessionSummary && (
        <div className="card-base space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#F2F5F7]">
              Session Practice Summary
            </h3>
            <span className="text-xs text-[#8FA3B8]">
              Aggregated strictly from completed AI deliveries
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.14)]">
              <span className="text-[#8FA3B8] block">Session Size</span>
              <span className="text-lg font-extrabold text-[#F2F5F7]">
                {sessionSummary.totalBalls} balls
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.14)]">
              <span className="text-[#8FA3B8] block">Uploaded</span>
              <span className="text-lg font-extrabold text-[#F2F5F7]">
                {sessionSummary.uploadedBalls !== null
                  ? `${sessionSummary.uploadedBalls}/${sessionSummary.totalBalls}`
                  : 'N/A'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.14)]">
              <span className="text-[#8FA3B8] block">Analysed Balls</span>
              <span className="text-lg font-extrabold text-[#6AEB87]">
                {sessionSummary.analysedBalls}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.14)]">
              <span className="text-[#8FA3B8] block">Target Matches</span>
              <span className="text-lg font-extrabold text-[#6AEB87]">
                {sessionSummary.targetMatches}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.14)]">
              <span className="text-[#8FA3B8] block">Mismatches</span>
              <span className="text-lg font-extrabold text-amber-400">
                {sessionSummary.targetMismatches}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.14)]">
              <span className="text-[#8FA3B8] block">Incomplete / Failed</span>
              <span className="text-lg font-extrabold text-[#C6D2E0]">
                {sessionSummary.incompleteOrMissingBalls + sessionSummary.failedAnalysesCount}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)]">
              <span className="text-[11px] uppercase tracking-wider text-[#8FA3B8] block">
                Best Delivery (Target-Matched Only)
              </span>
              {sessionSummary.bestDelivery.status === 'matched' &&
              sessionSummary.bestDelivery.bestDelivery ? (
                <div className="mt-1 space-y-0.5">
                  <div className="text-sm font-bold text-[#6AEB87]">
                    Ball {sessionSummary.bestDelivery.bestBallNumber} ·{' '}
                    {sessionSummary.bestDelivery.bestDelivery.predictedShot || targetShotName} · Score{' '}
                    {sessionSummary.bestDelivery.bestDelivery.score}/100
                  </div>
                  <div className="text-[11px] text-[#8FA3B8]">
                    Selected strictly from target-matched deliveries ({sessionSummary.bestDelivery.bestDelivery.match}% conf.).
                  </div>
                </div>
              ) : (
                <div className="mt-1 text-xs font-semibold text-amber-300">
                  {sessionSummary.bestDelivery.status === 'no_match'
                    ? 'No target-matched delivery available yet.'
                    : sessionSummary.bestDelivery.statusMessage}
                </div>
              )}
            </div>

            {sessionSummary.bestDelivery.scoreLeader &&
              (sessionSummary.bestDelivery.status === 'no_match' ||
                sessionSummary.bestDelivery.scoreLeaderBallNumber !==
                  sessionSummary.bestDelivery.bestBallNumber) && (
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/25">
                  <span className="text-[11px] uppercase tracking-wider text-amber-300 block">
                    Overall Score Leader (Mismatched Target)
                  </span>
                  <div className="text-sm font-bold text-[#F2F5F7] mt-1">
                    Ball {sessionSummary.bestDelivery.scoreLeaderBallNumber} ·{' '}
                    {sessionSummary.bestDelivery.scoreLeader.predictedShot ||
                      sessionSummary.bestDelivery.scoreLeader.shot}{' '}
                    · Score {sessionSummary.bestDelivery.scoreLeader.score}/100
                  </div>
                  <div className="text-[11px] text-[#8FA3B8] mt-0.5">
                    Excluded from Best Delivery because its predicted shot does not match {targetShotName}.
                  </div>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Visual Comparison: Predefined Target Reference Wireframe vs Actual Player Contact Frame */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ShotReferenceWireframe
          shotName={targetShotName || (predictedShotName !== 'Unavailable' ? predictedShotName : undefined)}
          handedness={handedness}
        />

        <ContactFramePoseInspector
          contact={effectiveContact}
          selectedBall={effectiveBallNumber}
          activeViewMode={contactViewMode}
          onChangeViewMode={setContactViewMode}
          annotatedContactBlobUrl={authorizedAnnotatedContact.blobUrl}
          annotatedContactLoading={authorizedAnnotatedContact.loading}
          rawFrameBlobUrl={authorizedRawContact.blobUrl}
          rawFrameLoading={authorizedRawContact.loading}
          frameLandmarks={contactFrameSelection.landmarks}
          landmarksLoading={landmarksLoading}
          landmarksFrameNumber={contactFrameSelection.frameNumber}
          isExactLandmarksFrame={contactFrameSelection.isExactMatch}
          landmarksSelectionMode={contactFrameSelection.selectionMode}
          landmarksNote={contactFrameSelection.note}
          jointAngles={jointAngles}
          handedness={handedness}
          onChangeHandedness={setHandedness}
        />
      </div>

      {/* Annotated Video & Ball-by-Ball / Shot Classification Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Annotated Video Card (2 cols) */}
        <div className="lg:col-span-2 card-base space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#F2F5F7]">
              {selectedBall
                ? `Ball ${selectedBall}: Annotated Pose Video`
                : isSessionReport
                ? bestDeliverySelection?.status === 'matched' && bestDeliverySelection.bestBallNumber
                  ? `Best Target-Matched Delivery (Ball ${bestDeliverySelection.bestBallNumber}): Annotated Pose Video`
                  : bestDeliverySelection?.status === 'no_match'
                  ? 'Best Target-Matched Delivery: Annotated Pose Video'
                  : 'Session Deliveries: Annotated Pose Video'
                : 'Annotated Pose Tracking Video'}
            </h3>
            {selectedBall !== null && isSessionReport && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBall(null);
                  setVideoLoadError(false);
                }}
                className="text-xs text-[#6AEB87] hover:underline"
              >
                {bestDeliverySelection?.status === 'matched'
                  ? 'Reset to best target-matched delivery'
                  : 'Back to session overview'}
              </button>
            )}
          </div>

          {hasNoTargetMatchDefault ? (
            <div className="p-6 rounded-xl bg-[#08172A] border border-amber-500/30 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 mx-auto">
                <Icons.AlertTriangle size={20} />
              </div>
              <p className="text-xs font-semibold text-amber-300">
                No target-matched delivery available yet.
              </p>
              <p className="text-[11px] text-[#8FA3B8] max-w-md mx-auto">
                Select Inspect on any delivery below to review its individual annotated pose video.
              </p>
            </div>
          ) : authorizedVideo.loading ? (
            <div className="aspect-video rounded-xl border border-[rgba(143,163,184,0.18)] bg-[#040C16] flex items-center justify-center text-xs text-[#8FA3B8] animate-pulse">
              Loading annotated pose overlay video...
            </div>
          ) : authorizedVideo.blobUrl && !videoLoadError ? (
            <div className="relative rounded-xl overflow-hidden border border-[rgba(143,163,184,0.18)] bg-[#040C16]">
              <video
                src={authorizedVideo.blobUrl}
                controls
                playsInline
                onError={() => setVideoLoadError(true)}
                className="w-full max-h-[380px] object-contain mx-auto"
              />
              <div className="absolute bottom-2 left-2 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded text-[11px] text-[#8FA3B8]">
                MediaPipe 33 Landmark HUD Overlay
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-[#0A192C] border border-[rgba(143,163,184,0.2)] flex items-center justify-center text-[#8FA3B8] mx-auto">
                <Icons.Video size={20} />
              </div>
              <p className="text-xs font-semibold text-[#C6D2E0]">
                Annotated video stream unavailable
              </p>
              <p className="text-[11px] text-[#8FA3B8] max-w-md mx-auto">
                The annotated overlay video for this delivery could not be streamed or has not been generated.
              </p>
            </div>
          )}

          {/* Ball-by-Ball (Session) OR Target Shot Verification (Individual) */}
          {isSessionReport ? (
            <div className="pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#8FA3B8] mb-2">
                Ball-by-Ball Results & Target Verification
              </h4>
              {shotResults.length === 0 ? (
                <p className="text-xs text-[#8FA3B8] p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.12)]">
                  Detailed per-ball breakdown is unavailable for this analysis.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-xs text-[#8FA3B8] uppercase border-b border-[rgba(143,163,184,0.18)]">
                        <th className="pb-2.5">Ball / Predicted</th>
                        <th className="pb-2.5">Target Match</th>
                        <th className="pb-2.5">Confidence</th>
                        <th className="pb-2.5 text-right">Score</th>
                        <th className="pb-2.5 text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(143,163,184,0.1)]">
                      {shotResults.map((r, idx) => {
                        const rowBallNum = extractBallNumberFromLabel(r.shot);
                        const isSelected =
                          rowBallNum !== null && selectedBall === rowBallNum;
                        const isScoreLeaderMismatch =
                          !r.isBest &&
                          rowBallNum !== null &&
                          bestDeliverySelection?.scoreLeaderBallNumber === rowBallNum &&
                          r.matchesTarget !== true;
                        return (
                          <tr
                            key={idx}
                            className={
                              isSelected
                                ? 'bg-[#6AEB87]/15'
                                : r.isBest
                                ? 'bg-[#6AEB87]/5 hover:bg-[#6AEB87]/10'
                                : 'hover:bg-white/[0.02]'
                            }
                          >
                            <td
                              className={`py-2.5 font-semibold ${
                                r.isBest ? 'text-[#6AEB87] font-bold' : 'text-[#C6D2E0]'
                              }`}
                            >
                              {r.shot}{' '}
                              {r.isBest
                                ? '(Best Target Match)'
                                : isScoreLeaderMismatch
                                ? '(Score Leader · Mismatch)'
                                : ''}
                            </td>
                            <td className="py-2.5">
                              {r.matchesTarget === true ? (
                                <span className="text-xs font-semibold text-[#6AEB87]">
                                  ✓ Match ({r.targetShot || targetShotName})
                                </span>
                              ) : r.matchesTarget === false ? (
                                <span className="text-xs font-semibold text-amber-400">
                                  ⚠ Mismatch (Target: {r.targetShot || targetShotName})
                                </span>
                              ) : (
                                <span className="text-xs text-[#C6D2E0]">{r.detected}</span>
                              )}
                            </td>
                            <td className="py-2.5 text-[#8FA3B8]">{r.match}%</td>
                            <td className="py-2.5 text-right">
                              {r.isBest ? (
                                <span className="badge-tag">{r.score}</span>
                              ) : (
                                <span className="font-bold text-[#8FA3B8]">{r.score}</span>
                              )}
                            </td>
                            <td className="py-2.5 text-right">
                              {rowBallNum !== null ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedBall(rowBallNum);
                                    setVideoLoadError(false);
                                  }}
                                  className={`text-xs font-semibold hover:underline ${
                                    isSelected ? 'text-[#F2F5F7]' : 'text-[#6AEB87]'
                                  }`}
                                >
                                  {isSelected ? 'Viewing' : 'Inspect'}
                                </button>
                              ) : (
                                <span className="text-xs text-[#8FA3B8]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            individualVerification && (
              <div className="pt-2 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#8FA3B8]">
                    Target Shot Verification
                  </h4>
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-bold border ${
                      individualVerification.status === 'MATCHED'
                        ? 'bg-[#6AEB87]/15 text-[#6AEB87] border-[#6AEB87]/35'
                        : individualVerification.status === 'MISMATCHED'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        : 'bg-slate-500/15 text-[#C6D2E0] border-[rgba(143,163,184,0.3)]'
                    }`}
                  >
                    {individualVerification.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.16)]">
                    <span className="text-[11px] uppercase tracking-wider text-[#8FA3B8] block">
                      Selected Target Shot
                    </span>
                    <span className="text-sm font-bold text-[#F2F5F7] mt-1 block">
                      {individualVerification.targetShot}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.16)]">
                    <span className="text-[11px] uppercase tracking-wider text-[#8FA3B8] block">
                      AI-Detected Shot
                    </span>
                    <span
                      className={`text-sm font-bold mt-1 block ${
                        individualVerification.detectedShot === 'Unavailable'
                          ? 'text-[#C6D2E0]'
                          : 'text-[#6AEB87]'
                      }`}
                    >
                      {individualVerification.detectedShot}
                    </span>
                  </div>

                  <div
                    className={`p-3 rounded-xl border ${
                      individualVerification.status === 'MATCHED'
                        ? 'bg-[#6AEB87]/10 border-[#6AEB87]/35'
                        : individualVerification.status === 'MISMATCHED'
                        ? 'bg-amber-500/10 border-amber-500/35'
                        : 'bg-[#08172A] border-[rgba(143,163,184,0.2)]'
                    }`}
                  >
                    <span className="text-[11px] uppercase tracking-wider text-[#8FA3B8] block">
                      Verification Status
                    </span>
                    <span
                      className={`text-sm font-extrabold mt-1 block ${
                        individualVerification.status === 'MATCHED'
                          ? 'text-[#6AEB87]'
                          : individualVerification.status === 'MISMATCHED'
                          ? 'text-amber-300'
                          : 'text-[#C6D2E0]'
                      }`}
                    >
                      {individualVerification.status}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#C6D2E0] leading-relaxed">
                  {individualVerification.explanation}
                </p>
              </div>
            )
          )}
        </div>

        {/* Cricket-Specific Biomechanical Interpretation Card (1 col) */}
        <div className="card-base space-y-4">
          <div className="pb-3 border-b border-[rgba(143,163,184,0.15)]">
            <h3 className="text-base font-bold text-[#F2F5F7]">
              Cricket Biomechanics Breakdown
            </h3>
            <p className="text-xs text-[#8FA3B8] mt-0.5">
              {isSessionReport
                ? hasBackendBestMismatch
                  ? `Backend summary metrics were recorded on Ball ${bestDeliverySelection?.scoreLeaderBallNumber} (a target mismatch). Review Ball-by-Ball pose landmarks above to inspect target-matched deliveries.`
                  : bestDeliverySelection?.status === 'matched' && bestDeliverySelection.bestBallNumber
                  ? `Measured on the best target-matched delivery (Ball ${bestDeliverySelection.bestBallNumber}).`
                  : 'No target-matched delivery available yet.'
                : 'Every indicator below maps directly to measured MediaPipe body kinematics.'}
            </p>
          </div>

          {interpretedMetrics.length > 0 ? (
            <div className="space-y-4">
              {interpretedMetrics.map((m) => (
                <div
                  key={m.name}
                  className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.15)] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#F2F5F7]">{m.name}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-semibold shrink-0 ${
                        m.statusLabel.startsWith('Optimal')
                          ? 'bg-[#6AEB87]/20 text-[#6AEB87]'
                          : m.statusLabel.startsWith('Acceptable')
                          ? 'bg-[#F5B84B]/20 text-[#F5B84B]'
                          : 'bg-red-500/20 text-red-400'
                      }`}
                    >
                      {m.statusLabel}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between text-xs">
                    <span className="font-mono font-bold text-[#6AEB87]">
                      {m.measuredDisplay}
                    </span>
                    <span className="text-[10px] text-[#8FA3B8]">{m.unitLabel}</span>
                  </div>

                  {m.score !== null && (
                    <div className="w-full h-2 bg-[#01101E] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#2FA95C] to-[#6AEB87] rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, m.score))}%` }}
                      />
                    </div>
                  )}

                  <p className="text-[11px] text-[#C6D2E0] leading-relaxed">
                    <b className="text-[#F2F5F7]">Measures:</b> {m.whatItMeasures}
                  </p>
                  <p className="text-[11px] text-[#8FA3B8] leading-relaxed">
                    <b className="text-[#C6D2E0]">Why it matters:</b> {m.cricketRelevance}
                  </p>
                  {m.guidance && (
                    <p className="text-[11px] text-[#6AEB87]/90 leading-relaxed">
                      <b>Note:</b> {m.guidance}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#8FA3B8] p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.12)]">
              No biomechanical metrics were recorded for this analysis. Missing metrics are not treated as poor performance.
            </p>
          )}
        </div>
      </div>

      {/* Structured Cricket Feedback: Strengths, Areas to Improve, Unavailable Observations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Strengths */}
        <div className="card-base space-y-3">
          <h3 className="text-base font-bold text-[#F2F5F7] flex items-center gap-2">
            <Icons.Check size={18} className="text-[#6AEB87]" />
            Strengths
          </h3>
          {structuredFeedback.strengths.length > 0 ? (
            <ul className="space-y-3 text-xs">
              {structuredFeedback.strengths.map((s, idx) => (
                <li
                  key={idx}
                  className="p-2.5 rounded-xl bg-[#08172A] border border-[#6AEB87]/20 space-y-1"
                >
                  <div className="font-semibold text-[#F2F5F7]">{s.text}</div>
                  <div className="text-[#8FA3B8] leading-relaxed">{s.rationale}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#8FA3B8]">
              No specific measured strengths were confirmed from this output.
            </p>
          )}
        </div>

        {/* Areas to Improve */}
        <div className="card-base space-y-3">
          <h3 className="text-base font-bold text-[#F2F5F7] flex items-center gap-2">
            <Icons.AlertTriangle size={18} className="text-[#F5B84B]" />
            Areas to Improve
          </h3>
          {structuredFeedback.improvements.length > 0 ? (
            <ul className="space-y-3 text-xs">
              {structuredFeedback.improvements.map((imp, idx) => (
                <li
                  key={idx}
                  className="p-2.5 rounded-xl bg-[#08172A] border border-[#F5B84B]/25 space-y-1"
                >
                  <div className="font-semibold text-[#F2F5F7]">{imp.text}</div>
                  <div className="text-[#C6D2E0] leading-relaxed">
                    <b className="text-[#6AEB87]">Practice drill:</b> {imp.suggestion}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#8FA3B8]">
              No specific measurable technique issues were flagged in the available outputs.
            </p>
          )}
        </div>

        {/* Unavailable / Scope Limitations */}
        <div className="card-base space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-[#F2F5F7] flex items-center gap-2">
              <Icons.Info size={18} className="text-[#8FA3B8]" />
              Unavailable & Scope Limits
            </h3>
            <ul className="space-y-2 text-xs text-[#8FA3B8]">
              {structuredFeedback.unavailableObservations.map((obs, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#8FA3B8] font-bold">•</span>
                  <span className="leading-relaxed">{obs}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link href="/shots" className="btn-outline text-xs py-1.5 px-3 w-fit">
            Review shot checkpoints →
          </Link>
        </div>
      </div>

      {/* Practice Drill Summary & Scientific Disclaimer */}
      <div className="card-base space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#6AEB87]">
          Recommended Practice Focus
        </h3>
        <p className="text-xs sm:text-sm text-[#C6D2E0] leading-relaxed">
          {analysisData.improvementPlan ||
            'No automated practice drill plan was generated for this analysis.'}
        </p>
        {analysisData.disclaimer && (
          <p className="text-[11px] text-[#8FA3B8] pt-2 border-t border-[rgba(143,163,184,0.15)] leading-relaxed">
            {analysisData.disclaimer}
          </p>
        )}
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <AppLayout title="Analysis results">
      <Suspense
        fallback={
          <div className="card-base text-center py-16 space-y-3 max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#6AEB87]/15 border border-[#6AEB87]/30 flex items-center justify-center text-[#6AEB87] mx-auto animate-pulse">
              <Icons.Brain size={28} />
            </div>
            <h3 className="text-base font-bold text-[#F2F5F7]">Loading Analysis Results…</h3>
            <p className="text-xs text-[#8FA3B8]">Retrieving scorecard and biomechanics from AI engine.</p>
          </div>
        }
      >
        <ResultsContent />
      </Suspense>
    </AppLayout>
  );
}
