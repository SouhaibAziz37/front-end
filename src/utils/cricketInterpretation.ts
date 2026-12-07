/**
 * Cricket-Specific Biomechanical Interpretation & Feedback Utilities
 * Translates genuine AI pipeline measurements into understandable cricket coaching concepts
 * while preserving scientific honesty (zero fabricated scores, ranges, or observations).
 */

import type {
  AnalysisResult,
  Metric,
  SessionDetail,
  ShotResultRow,
} from '../types';

export type BestDeliveryStatus = 'matched' | 'no_match' | 'pending' | 'failed';

export interface SessionBestDeliverySelection {
  status: BestDeliveryStatus;
  bestDelivery: ShotResultRow | null;
  bestBallNumber: number | null;
  scoreLeader: ShotResultRow | null;
  scoreLeaderBallNumber: number | null;
  statusMessage: string;
}

export function extractBallNumberFromShotLabel(label?: string | null): number | null {
  if (!label) return null;
  const match = label.match(/^Ball\s+(\d+)\s*:/i);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function normalizeShotComparisonKey(shot?: string | null): string {
  const s = (shot || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!s) return '';
  if (s.includes('cover')) return 'cover_drive';
  if (s.includes('straight')) return 'straight_drive';
  if (s.includes('pull')) return 'pull_shot';
  if (s.includes('sweep')) return 'sweep_shot';
  if (s.includes('defen') || s.includes('block')) return 'defensive_shot';
  return s;
}

function isRowSuccessfullyAnalysed(row: ShotResultRow): boolean {
  const det = (row.detected || '').trim().toLowerCase();
  if (det === 'no' || det === 'failed' || det === 'incomplete' || det === 'pending') {
    return false;
  }
  return typeof row.score === 'number' && !Number.isNaN(row.score);
}

/**
 * Selects the authoritative Best Delivery for a Player practice session.
 * Rules:
 * 1. Only successfully analysed deliveries whose authoritative `matchesTarget === true` are eligible.
 * 2. Mismatched, missing, unknown (`undefined`/`null`), failed, or incomplete deliveries are excluded.
 * 3. Highest score wins; ties break deterministically by higher confidence (`match`), then lower ball number.
 * 4. If no target-matched deliveries exist, returns `bestDelivery: null` with status `'no_match'`.
 */
export function selectBestSessionDelivery(
  shotWiseResults: ShotResultRow[] | undefined,
  options: {
    targetShot?: string | null;
    analysisStatus?: string | null;
    lifecycleStage?: string | null;
  } = {}
): SessionBestDeliverySelection {
  const rows = Array.isArray(shotWiseResults) ? shotWiseResults : [];
  const isFailed =
    options.analysisStatus === 'failed' || options.lifecycleStage === 'analysis_failed';
  const isPending =
    options.analysisStatus === 'queued' ||
    options.analysisStatus === 'processing' ||
    options.lifecycleStage === 'needs_uploads' ||
    options.lifecycleStage === 'ready_for_analysis' ||
    options.lifecycleStage === 'analysing';

  if (isFailed) {
    return {
      status: 'failed',
      bestDelivery: null,
      bestBallNumber: null,
      scoreLeader: null,
      scoreLeaderBallNumber: null,
      statusMessage: 'Session analysis failed. Retry analysis to evaluate deliveries.',
    };
  }

  const analysedRows = rows
    .map((row, index) => ({
      row,
      index,
      ballNum: extractBallNumberFromShotLabel(row.shot),
    }))
    .filter(({ row }) => isRowSuccessfullyAnalysed(row));

  if (analysedRows.length === 0 || isPending) {
    return {
      status: 'pending',
      bestDelivery: null,
      bestBallNumber: null,
      scoreLeader: null,
      scoreLeaderBallNumber: null,
      statusMessage: 'No deliveries have been analysed yet.',
    };
  }

  // Deterministic comparator: higher score -> higher confidence (match) -> lower ball number -> earlier index
  const compareEntries = (
    a: { row: ShotResultRow; index: number; ballNum: number | null },
    b: { row: ShotResultRow; index: number; ballNum: number | null }
  ) => {
    if (b.row.score !== a.row.score) return b.row.score - a.row.score;
    const confA = typeof a.row.match === 'number' && !Number.isNaN(a.row.match) ? a.row.match : -1;
    const confB = typeof b.row.match === 'number' && !Number.isNaN(b.row.match) ? b.row.match : -1;
    if (confB !== confA) return confB - confA;
    const ballA = a.ballNum ?? Number.MAX_SAFE_INTEGER;
    const ballB = b.ballNum ?? Number.MAX_SAFE_INTEGER;
    if (ballA !== ballB) return ballA - ballB;
    return a.index - b.index;
  };

  // Compute overall score leader separately (never labeled as Best Delivery)
  const sortedAll = [...analysedRows].sort(compareEntries);
  const leaderEntry = sortedAll[0] || null;

  const sessionTargetKey = normalizeShotComparisonKey(options.targetShot);

  // Strict target-match eligibility filter
  const eligible = analysedRows.filter(({ row }) => {
    if (row.matchesTarget !== true) return false;
    if (sessionTargetKey && row.targetShot) {
      const rowTargetKey = normalizeShotComparisonKey(row.targetShot);
      if (rowTargetKey && rowTargetKey !== sessionTargetKey) return false;
    }
    return true;
  });

  if (eligible.length === 0) {
    return {
      status: 'no_match',
      bestDelivery: null,
      bestBallNumber: null,
      scoreLeader: leaderEntry ? leaderEntry.row : null,
      scoreLeaderBallNumber: leaderEntry ? leaderEntry.ballNum : null,
      statusMessage: 'No target-matched delivery available yet.',
    };
  }

  const sortedEligible = [...eligible].sort(compareEntries);
  const bestEntry = sortedEligible[0];

  return {
    status: 'matched',
    bestDelivery: bestEntry.row,
    bestBallNumber: bestEntry.ballNum,
    scoreLeader: leaderEntry ? leaderEntry.row : null,
    scoreLeaderBallNumber: leaderEntry ? leaderEntry.ballNum : null,
    statusMessage: `Best target-matched delivery: ${bestEntry.row.shot}`,
  };
}

export interface InterpretedMetric {
  name: string;
  measuredDisplay: string;
  unitLabel: string;
  score: number | null;
  statusLabel: string;
  whatItMeasures: string;
  cricketRelevance: string;
  guidance: string | null;
  measurementKind: 'angle_or_ratio' | 'normalized_score';
}

export interface StructuredFeedback {
  strengths: Array<{ text: string; rationale: string }>;
  improvements: Array<{ text: string; suggestion: string }>;
  unavailableObservations: string[];
}

export interface SessionAggregateSummary {
  totalBalls: number;
  uploadedBalls: number | null;
  analysedBalls: number;
  incompleteOrMissingBalls: number;
  failedAnalysesCount: number;
  targetMatches: number;
  targetMismatches: number;
  unverifiedCount: number;
  reportedSessionScore: number | null;
  availableMetricsCount: number;
  repeatedImprovements: string[];
  bestDelivery: SessionBestDeliverySelection;
}

interface MetricKnowledgeEntry {
  matchPatterns: string[];
  unitHint: string;
  whatItMeasures: string;
  cricketRelevance: string;
  whenOptimal: string;
  whenNeedsImprovement: string;
}

const METRIC_KNOWLEDGE_BASE: MetricKnowledgeEntry[] = [
  {
    matchPatterns: ['front knee', 'deep knee bend', 'crouch'],
    unitHint: 'degrees (°)',
    whatItMeasures:
      'Bend at the front knee joint (hip-knee-ankle) near bat-ball impact.',
    cricketRelevance:
      'Proper knee flexion lowers your centre of gravity into the front-foot stride, supports balance, and stabilizes your head over the ball during follow-through.',
    whenOptimal:
      'Your measured front knee flexion supports strong balance and forward weight transfer into the stroke.',
    whenNeedsImprovement:
      'Practise stepping forward into a balanced lunge so the front knee flexes smoothly without stiffening upright or collapsing.',
  },
  {
    matchPatterns: ['back leg', 'back knee', 'rear leg', 'grounded rear knee'],
    unitHint: 'degrees (°)',
    whatItMeasures:
      'Extension and bracing angle of the back knee joint supporting your rear leg.',
    cricketRelevance:
      'A stable back-foot base anchors your stance and powers weight transfer—keeping rear balance firm for front-foot drives or supporting a controlled crouch for back-foot pulls and sweeps.',
    whenOptimal:
      'Your rear-leg knee angle indicates a steady back-foot anchor throughout execution.',
    whenNeedsImprovement:
      'Focus on keeping your back-foot base planted and engaged rather than letting the rear leg collapse or drift prematurely.',
  },
  {
    matchPatterns: ['elbow', 'soft hands'],
    unitHint: 'degrees (°)',
    whatItMeasures:
      'Angle at the lead elbow (shoulder-elbow-wrist) near impact.',
    cricketRelevance:
      'Lead-elbow position shapes bat swing plane and shoulder alignment—higher controlled flexion keeps straight/cover drives along the ground, while controlled extension powers cross-bat pull and sweep arcs.',
    whenOptimal:
      'Your measured lead-elbow angle supports controlled swing alignment for the evaluated stroke.',
    whenNeedsImprovement:
      'Rehearse shadow swings leading with the top shoulder and front elbow so the bottom hand does not take over early.',
  },
  {
    matchPatterns: ['head'],
    unitHint: 'torso-normalized ratio',
    whatItMeasures:
      'Horizontal offset between your head/nose landmark and lead knee divided by torso length.',
    cricketRelevance:
      'Keeping your head position aligned over your front-foot positioning keeps your eyes level, delays premature opening of shoulder alignment, and aids crisp timing.',
    whenOptimal:
      'Your head remained closely aligned over the lead knee at the evaluated contact point.',
    whenNeedsImprovement:
      'Lead with your head toward the line of the ball on front-foot movements so your body weight stays over impact rather than falling backward.',
  },
  {
    matchPatterns: ['spine', 'torso lean', 'compact spine', 'rotational axis'],
    unitHint: 'degrees (°) from vertical',
    whatItMeasures:
      'Forward or upright tilt angle of your torso/spine line from mid-hip to mid-shoulder.',
    cricketRelevance:
      'Controlled batting posture lets you move smoothly into front-foot drives, stay compact in defence, or maintain an upright rotational axis during pull shots without losing balance.',
    whenOptimal:
      'Your torso inclination stayed well balanced relative to your base during the stroke.',
    whenNeedsImprovement:
      'Practise holding your batting posture briefly after contact so your chest leans cleanly into front-foot shots without overbalancing.',
  },
  {
    matchPatterns: ['twist', 'rotational', 'swivel'],
    unitHint: 'degrees (°)',
    whatItMeasures:
      '2D angular separation between your shoulder line and hip line.',
    cricketRelevance:
      'Controlled hip rotation followed by shoulder alignment unwinds torso power in horizontal strokes like the pull shot and sweep without losing sight of the delivery.',
    whenOptimal:
      'Shoulder-to-hip separation indicates coordinated rotational timing through impact.',
    whenNeedsImprovement:
      'Start back-foot rotation from your hips before unwinding your shoulders through the shot arc.',
  },
  {
    matchPatterns: ['back foot stability', 'back foot anchor'],
    unitHint: 'torso-normalized drift',
    whatItMeasures:
      'Frame-to-frame movement of the rear ankle during stroke execution.',
    cricketRelevance:
      'Minimizing unwanted back-foot drift preserves stance alignment, balance, and a clean follow-through.',
    whenOptimal:
      'Your rear ankle stayed settled, providing a quiet base into follow-through.',
    whenNeedsImprovement:
      'Focus on keeping the inside of your back foot anchored during front-foot transfers before releasing into follow-through.',
  },
];

function matchMetricKnowledge(metricName: string): MetricKnowledgeEntry | null {
  const lower = metricName.toLowerCase();
  return (
    METRIC_KNOWLEDGE_BASE.find((entry) =>
      entry.matchPatterns.some((pat) => lower.includes(pat))
    ) || null
  );
}

/**
 * Translates a single backend biomechanical Metric into a transparent cricket explanation.
 */
export function interpretBiomechanicalMetric(metric: Metric): InterpretedMetric {
  const knowledge = matchMetricKnowledge(metric.name || '');
  const score =
    typeof metric.score === 'number' && !isNaN(metric.score) ? metric.score : null;

  const raw = (metric.rawValue || '').trim();
  const hasDegreeOrRatio =
    raw.includes('°') || raw.toLowerCase().includes('ratio');
  const measurementKind: InterpretedMetric['measurementKind'] = hasDegreeOrRatio
    ? 'angle_or_ratio'
    : 'normalized_score';

  const measuredDisplay = raw
    ? raw
    : score !== null
    ? `${score}%`
    : 'Unavailable';

  const unitLabel = hasDegreeOrRatio
    ? raw.includes('°')
      ? 'Degrees (°)'
      : 'Torso-normalized ratio'
    : score !== null
    ? 'Normalized backend score (%) — raw physical units not stored in DB summary'
    : 'Not measured';

  const statusLabel =
    metric.status ||
    (score === null
      ? 'Unrated'
      : score >= 85
      ? 'Optimal (Backend Indicator)'
      : score >= 60
      ? 'Acceptable (Backend Indicator)'
      : 'Needs Attention');

  const isStrong =
    metric.status === 'Optimal' || (score !== null && score >= 85);

  const whatItMeasures =
    knowledge?.whatItMeasures ||
    `Biomechanical posture indicator (${metric.name}) computed from detected MediaPipe skeletal landmarks.`;

  const cricketRelevance =
    knowledge?.cricketRelevance ||
    'Contributes to coordinated stance, balance, and body alignment during shot execution.';

  let guidance: string | null = null;
  if (score === null && !raw) {
    guidance = null;
  } else if (isStrong) {
    guidance =
      knowledge?.whenOptimal ||
      'Measured indicator aligns comfortably with the backend model threshold for this stroke.';
  } else {
    guidance =
      knowledge?.whenNeedsImprovement ||
      'Review the annotated contact frame posture and repeat shadow drills focusing on this body segment.';
  }

  return {
    name: metric.name,
    measuredDisplay,
    unitLabel,
    score,
    statusLabel,
    whatItMeasures,
    cricketRelevance,
    guidance,
    measurementKind,
  };
}

/**
 * Produces Strengths, Areas to Improve, and Unavailable Observations traceable strictly
 * to actual measurements and backend feedback—never inventing unmeasured claims.
 */
export function buildStructuredFeedback(
  report: AnalysisResult,
  targetShotName?: string
): StructuredFeedback {
  const strengths: StructuredFeedback['strengths'] = [];
  const improvements: StructuredFeedback['improvements'] = [];
  const unavailableObservations: string[] = [];

  const interpretedMetrics = (report.metrics || []).map(interpretBiomechanicalMetric);
  const seenStrengths = new Set<string>();
  const seenImprovements = new Set<string>();

  // 1. Parse backend feedback entries faithfully
  for (const rawFb of report.coachingFeedback || []) {
    const clean = rawFb.trim();
    if (!clean) continue;

    if (clean.startsWith('[Attention]')) {
      const stripped = clean.replace(/^\[Attention\]\s*/, '').trim();
      if (stripped && !seenImprovements.has(stripped.toLowerCase())) {
        seenImprovements.add(stripped.toLowerCase());
        improvements.push({
          text: stripped,
          suggestion:
            report.improvementPlan ||
            'Focus on controlled net repetitions emphasizing balanced head position and posture.',
        });
      }
    } else {
      const stripped = clean.replace(/^\[Strength\]\s*/, '').trim();
      if (stripped && !seenStrengths.has(stripped.toLowerCase())) {
        seenStrengths.add(stripped.toLowerCase());
        strengths.push({
          text: stripped,
          rationale:
            'Observed from detected pose landmarks during stroke execution.',
        });
      }
    }
  }

  // 2. Supplement strictly from measured backend metrics
  for (const m of interpretedMetrics) {
    const isOptimal =
      m.statusLabel.startsWith('Optimal') || (m.score !== null && m.score >= 85);
    const needsAttention =
      m.statusLabel.startsWith('Needs') ||
      m.statusLabel.startsWith('Acceptable') ||
      (m.score !== null && m.score < 85);

    if (isOptimal && m.guidance) {
      const label = `${m.name} measured at ${m.measuredDisplay}`;
      if (!seenStrengths.has(label.toLowerCase())) {
        seenStrengths.add(label.toLowerCase());
        strengths.push({
          text: label,
          rationale: m.guidance,
        });
      }
    } else if (needsAttention && m.guidance) {
      const label = `${m.name} (${m.measuredDisplay}) — ${m.statusLabel}`;
      if (!seenImprovements.has(label.toLowerCase())) {
        seenImprovements.add(label.toLowerCase());
        improvements.push({
          text: label,
          suggestion: m.guidance,
        });
      }
    }
  }

  // 3. Account for target-shot mismatch honestly as a practice focus
  const target = targetShotName || report.targetShotVerification?.targetShot || report.targetShot;
  const predicted =
    report.targetShotVerification?.predictedShot ||
    report.predictedShot ||
    report.shotDetected;
  const matchesTarget =
    report.targetShotVerification?.matchesTarget ?? report.targetShotMatch;

  if (target && matchesTarget === false && !isPredictionUnavailable(predicted)) {
    const mismatchNote = `Shot pattern classified as ${predicted} instead of your selected target (${target}).`;
    if (!seenImprovements.has(mismatchNote.toLowerCase())) {
      seenImprovements.add(mismatchNote.toLowerCase());
      improvements.unshift({
        text: mismatchNote,
        suggestion:
          'Review the predefined reference wireframe for foot alignment and swing plane before re-recording.',
      });
    }
  }

  // 4. Document unavailable / unconfirmed observations honestly
  if (!report.metrics || report.metrics.length === 0) {
    unavailableObservations.push(
      'Biomechanical pose metrics were not recorded or returned for this analysis.'
    );
  }
  if (!report.contact || report.contact.status === 'not_detected') {
    unavailableObservations.push(
      'Bat-ball contact moment could not be confirmed from ball trajectory or bat proximity.'
    );
  } else if (report.contact.status === 'uncertain') {
    unavailableObservations.push(
      'Physical bat-ball contact is unconfirmed (estimated from downswing culmination due to blur/occlusion).'
    );
  }
  if (report.confidence === undefined || report.confidence === null) {
    unavailableObservations.push(
      'Shot classification confidence percentage was not provided in this response.'
    );
  }
  unavailableObservations.push(
    'Bat blade speed, bat-face angle, ball exit velocity, and 3D depth angles are not measured by 2D pose landmarks alone.'
  );

  return { strengths, improvements, unavailableObservations };
}

export type IndividualVerificationStatus = 'MATCHED' | 'MISMATCHED' | 'Unable to Verify';

export interface IndividualTargetVerificationSummary {
  targetShot: string;
  detectedShot: string;
  status: IndividualVerificationStatus;
  explanation: string;
}

const UNKNOWN_PREDICTION_VALUES = new Set([
  '',
  'unknown',
  'unknown shot',
  'unavailable',
  'uncertain',
  'pending',
  'none',
  'n/a',
  'unable to verify',
  'not detected',
  'failed',
]);

function isPredictionUnavailable(value?: string | null): boolean {
  const cleaned = (value || '').trim().toLowerCase();
  return UNKNOWN_PREDICTION_VALUES.has(cleaned);
}

/**
 * Resolves Player-facing Target Shot Verification for an individual shot analysis.
 * Uses authoritative backend target-verification booleans rather than guessing from labels,
 * and ensures unknown/unavailable predictions or missing verifications become "Unable to Verify".
 */
export function resolveIndividualTargetVerification(
  analysisData: AnalysisResult
): IndividualTargetVerificationSummary {
  const rawTarget = (
    analysisData.targetShotVerification?.targetShot ||
    analysisData.targetShot ||
    ''
  ).trim();
  const targetShot = rawTarget || 'Not specified';

  const rawDetected = (
    analysisData.targetShotVerification?.predictedShot ||
    analysisData.predictedShot ||
    analysisData.shotDetected ||
    ''
  ).trim();

  const statusLower = (analysisData.status || '').trim().toLowerCase();
  const isIncompleteStatus =
    statusLower === 'failed' ||
    statusLower === 'queued' ||
    statusLower === 'processing' ||
    statusLower === 'pending';

  if (isIncompleteStatus || isPredictionUnavailable(rawDetected)) {
    return {
      targetShot,
      detectedShot: 'Unavailable',
      status: 'Unable to Verify',
      explanation:
        'Unable to verify whether the performed stroke matched your selected target because the shot classification result was unavailable or incomplete.',
    };
  }

  if (!rawTarget) {
    return {
      targetShot: 'Not specified',
      detectedShot: rawDetected,
      status: 'Unable to Verify',
      explanation: `AI detected "${rawDetected}", but no selected target shot was recorded for verification.`,
    };
  }

  const authoritativeMatch =
    analysisData.targetShotVerification?.matchesTarget !== undefined
      ? analysisData.targetShotVerification.matchesTarget
      : analysisData.targetShotMatch;

  if (authoritativeMatch === true) {
    return {
      targetShot,
      detectedShot: rawDetected,
      status: 'MATCHED',
      explanation: `The AI-detected shot (${rawDetected}) matched your selected target shot (${targetShot}).`,
    };
  }

  if (authoritativeMatch === false) {
    return {
      targetShot,
      detectedShot: rawDetected,
      status: 'MISMATCHED',
      explanation: `The AI detected "${rawDetected}", which differs from your selected target shot ("${targetShot}").`,
    };
  }

  return {
    targetShot,
    detectedShot: rawDetected,
    status: 'Unable to Verify',
    explanation: `AI detected "${rawDetected}" for target "${targetShot}", but the backend target verification flag was unavailable.`,
  };
}

/**
 * Summarizes genuine aggregate counts across session deliveries without treating missing
 * values as zeros or synthesizing overall scores.
 */
export function summarizeSessionAnalyses(
  analysisData: AnalysisResult,
  sessionDetail?: SessionDetail | null
): SessionAggregateSummary {
  const rows = analysisData.shotWiseResults || [];
  const totalBalls = sessionDetail?.balls ?? rows.length;
  const uploadedBalls = sessionDetail
    ? sessionDetail.ballVideos.length
    : null;

  const isFailed = analysisData.status === 'failed' || sessionDetail?.lifecycleStage === 'analysis_failed';
  const analysedRows = rows.filter(
    (r) => !isFailed && (r.detected === 'Yes' || r.score !== undefined)
  );
  const analysedBalls = analysedRows.length;

  let targetMatches = 0;
  let targetMismatches = 0;
  let unverifiedCount = 0;

  for (const r of analysedRows) {
    if (r.matchesTarget === true) {
      targetMatches += 1;
    } else if (r.matchesTarget === false) {
      targetMismatches += 1;
    } else {
      unverifiedCount += 1;
    }
  }

  const repeatedImprovements: string[] = [];
  for (const fb of analysisData.coachingFeedback || []) {
    if (fb.startsWith('[Attention]')) {
      repeatedImprovements.push(fb.replace(/^\[Attention\]\s*/, '').trim());
    }
  }
  if (repeatedImprovements.length === 0 && analysisData.improvementPlan) {
    repeatedImprovements.push(analysisData.improvementPlan);
  }

  const resolvedTargetShot =
    analysisData.targetShotVerification?.targetShot ||
    analysisData.targetShot ||
    sessionDetail?.shot;
  const bestDelivery = selectBestSessionDelivery(rows, {
    targetShot: resolvedTargetShot,
    analysisStatus: analysisData.status,
    lifecycleStage: sessionDetail?.lifecycleStage,
  });

  return {
    totalBalls,
    uploadedBalls,
    analysedBalls,
    incompleteOrMissingBalls: Math.max(0, totalBalls - analysedBalls),
    failedAnalysesCount: isFailed ? Math.max(1, totalBalls) : 0,
    targetMatches,
    targetMismatches,
    unverifiedCount,
    reportedSessionScore:
      analysisData.overallScore !== null && analysisData.overallScore !== undefined
        ? analysisData.overallScore
        : null,
    availableMetricsCount: (analysisData.metrics || []).length,
    repeatedImprovements,
    bestDelivery,
  };
}
