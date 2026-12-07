/**
 * MediaPipe 33-Landmark Parser & Visibility-Gated 2D Joint-Angle Inspector
 * Computes strictly 2D image-plane projected angles from real pose_landmarks.csv data
 * when constituent landmarks meet visibility >= 0.5. Never fabricates angles or unvalidated grading.
 */

export interface PoseLandmarkPoint {
  frameNumber: number;
  timestampMs: number;
  id: number;
  name: string;
  x: number;
  y: number;
  z: number;
  visibility: number;
  presence: number;
}

export type DeviationCategory = 'green' | 'amber' | 'red' | 'grey' | 'ungraded';

export interface ValidatedReferenceTolerance {
  idealMin: number;
  idealMax: number;
  acceptableMin: number;
  acceptableMax: number;
  sourceLabel: string;
}

export interface JointAngleMeasurement {
  key: string;
  label: string;
  sideLabel: 'Lead' | 'Trail' | 'Center';
  measuredAngleDeg: number | null;
  unit: 'deg' | 'ratio';
  measurable: boolean;
  minVisibility: number;
  deviationCategory: DeviationCategory;
  referenceRangeDisplay: string | null;
  angularDifferenceDeg: number | null;
  statusNote: string;
  vertexLandmarkId?: number;
  segmentLandmarkIds: number[];
}

export const MIN_LANDMARK_VISIBILITY = 0.5;

/** Exact connections matching ai-engine/config/config.py POSE_CONNECTIONS */
export const MEDIAPIPE_POSE_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  // Torso
  [11, 12], [11, 23], [12, 24], [23, 24],
  // Left Arm
  [11, 13], [13, 15],
  // Right Arm
  [12, 14], [14, 16],
  // Left Leg
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
  // Right Leg
  [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
  // Head / Face
  [0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [9, 10],
];

/**
 * Parses MediaPipe pose_landmarks.csv produced by infer_video.py.
 */
export function parsePoseLandmarksCsv(csvText: string): PoseLandmarkPoint[] {
  if (!csvText || !csvText.trim()) return [];
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = {
    frame: header.indexOf('frame_number'),
    ts: header.indexOf('timestamp_ms'),
    id: header.indexOf('landmark_id'),
    name: header.indexOf('landmark_name'),
    x: header.indexOf('x'),
    y: header.indexOf('y'),
    z: header.indexOf('z'),
    vis: header.indexOf('visibility'),
    pres: header.indexOf('presence'),
  };

  if (idx.frame === -1 || idx.id === -1 || idx.x === -1 || idx.y === -1) {
    return [];
  }

  const points: PoseLandmarkPoint[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (cols.length <= Math.max(idx.frame, idx.id, idx.x, idx.y)) continue;
    const rawFrame = (cols[idx.frame] || '').trim();
    const rawId = (cols[idx.id] || '').trim();
    const rawX = (cols[idx.x] || '').trim();
    const rawY = (cols[idx.y] || '').trim();
    if (!rawFrame || !rawId || !rawX || !rawY) continue;

    const frameNumber = Number(rawFrame);
    const id = Number(rawId);
    const x = Number(rawX);
    const y = Number(rawY);
    if (
      !Number.isInteger(frameNumber) ||
      frameNumber < 0 ||
      !Number.isInteger(id) ||
      id < 0 ||
      Number.isNaN(x) ||
      Number.isNaN(y)
    ) {
      continue;
    }

    const rawVis = idx.vis >= 0 ? (cols[idx.vis] || '').trim() : '';
    const rawPres = idx.pres >= 0 ? (cols[idx.pres] || '').trim() : '';
    const parsedVis = rawVis ? Number(rawVis) : 1.0;
    const parsedPres = rawPres ? Number(rawPres) : 1.0;

    points.push({
      frameNumber,
      timestampMs: idx.ts >= 0 ? Number(cols[idx.ts]) || 0 : 0,
      id,
      name: idx.name >= 0 ? String(cols[idx.name] || '').trim() : `landmark_${id}`,
      x,
      y,
      z: idx.z >= 0 ? Number(cols[idx.z]) || 0 : 0,
      visibility: Number.isNaN(parsedVis) ? 0 : parsedVis,
      presence: Number.isNaN(parsedPres) ? 0 : parsedPres,
    });
  }

  return points;
}

export type FrameSelectionMode = 'exact' | 'nearest' | 'representative' | 'unavailable';

export interface FrameLandmarksSelection {
  frameNumber: number | null;
  isExactMatch: boolean;
  selectionMode: FrameSelectionMode;
  landmarks: PoseLandmarkPoint[];
  note: string | null;
}

/**
 * Selects pose landmarks for a delivery's verified 0-based contact frame number when available,
 * falling back cleanly to a nearby (+-2 frame) skeleton or deterministic Representative Pose Frame
 * from the delivery's own CSV so valid landmarks never collapse to #N/A.
 */
export function selectFrameLandmarks(
  allPoints: PoseLandmarkPoint[],
  targetFrameNumber: number | null | undefined
): FrameLandmarksSelection {
  if (!Array.isArray(allPoints) || allPoints.length === 0) {
    return {
      frameNumber: null,
      isExactMatch: false,
      selectionMode: 'unavailable',
      landmarks: [],
      note: null,
    };
  }

  const byFrame = new Map<number, PoseLandmarkPoint[]>();
  for (const p of allPoints) {
    if (!Number.isInteger(p.frameNumber) || p.frameNumber < 0) continue;
    const list = byFrame.get(p.frameNumber);
    if (list) list.push(p);
    else byFrame.set(p.frameNumber, [p]);
  }

  if (byFrame.size === 0) {
    return {
      frameNumber: null,
      isExactMatch: false,
      selectionMode: 'unavailable',
      landmarks: [],
      note: null,
    };
  }

  const sortedFrames = Array.from(byFrame.keys()).sort((a, b) => a - b);
  const hasValidTargetFrame =
    typeof targetFrameNumber === 'number' &&
    Number.isInteger(targetFrameNumber) &&
    targetFrameNumber >= 0;

  if (hasValidTargetFrame) {
    const exact = byFrame.get(targetFrameNumber!);
    if (exact && exact.length > 0) {
      return {
        frameNumber: targetFrameNumber!,
        isExactMatch: true,
        selectionMode: 'exact',
        landmarks: exact,
        note: null,
      };
    }

    // Check nearest available pose frame within +-2 frames, explicitly flagged as nearest
    let bestFrame: number | null = null;
    let minDiff = Infinity;
    for (const f of sortedFrames) {
      const diff = Math.abs(f - targetFrameNumber!);
      if (diff < minDiff) {
        minDiff = diff;
        bestFrame = f;
      }
    }
    if (bestFrame !== null && minDiff <= 2) {
      return {
        frameNumber: bestFrame,
        isExactMatch: false,
        selectionMode: 'nearest',
        landmarks: byFrame.get(bestFrame)!,
        note: `No skeleton was detected on exact contact frame #${targetFrameNumber}; displaying nearest detected pose frame #${bestFrame}.`,
      };
    }
  }

  // Deterministic Representative Pose Frame fallback:
  // Choose the median frame among those with the highest visible-landmark completeness (>= 0.5).
  let maxVisibleCount = -1;
  const visibleCountByFrame = new Map<number, number>();
  for (const f of sortedFrames) {
    const pts = byFrame.get(f)!;
    const visibleCount = pts.filter((p) => p.visibility >= MIN_LANDMARK_VISIBILITY).length;
    visibleCountByFrame.set(f, visibleCount);
    if (visibleCount > maxVisibleCount) {
      maxVisibleCount = visibleCount;
    }
  }

  const bestCandidateFrames = sortedFrames.filter(
    (f) => visibleCountByFrame.get(f) === maxVisibleCount
  );
  const repFrame = bestCandidateFrames[Math.floor(bestCandidateFrames.length / 2)];

  return {
    frameNumber: repFrame,
    isExactMatch: false,
    selectionMode: 'representative',
    landmarks: byFrame.get(repFrame)!,
    note: hasValidTargetFrame
      ? `Exact contact frame #${targetFrameNumber} has no detected pose skeleton in this delivery's CSV; showing Representative Pose Frame #${repFrame} instead (not confirmed as the bat-ball contact moment).`
      : `Exact contact-frame number is unavailable for this delivery; showing Representative Pose Frame #${repFrame} from this delivery's landmark CSV (not confirmed as the bat-ball contact moment).`,
  };
}

/**
 * Calculates strictly 2D image-plane angle in degrees at vertex B formed by rays BA and BC.
 */
export function calculate2DAngleDeg(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
): number | null {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;

  const normBA = Math.hypot(bax, bay);
  const normBC = Math.hypot(bcx, bcy);
  if (normBA < 1e-6 || normBC < 1e-6) return null;

  const cosTheta = Math.max(-1, Math.min(1, (bax * bcx + bay * bcy) / (normBA * normBC)));
  return Number(((Math.acos(cosTheta) * 180) / Math.PI).toFixed(1));
}

function classifyWithValidatedReference(
  measured: number,
  ref?: ValidatedReferenceTolerance
): {
  category: DeviationCategory;
  referenceRangeDisplay: string | null;
  angularDifferenceDeg: number | null;
} {
  if (!ref) {
    return {
      category: 'ungraded',
      referenceRangeDisplay: null,
      angularDifferenceDeg: null,
    };
  }

  const refDisplay = `${ref.idealMin}° – ${ref.idealMax}° (${ref.sourceLabel})`;
  if (measured >= ref.idealMin && measured <= ref.idealMax) {
    return { category: 'green', referenceRangeDisplay: refDisplay, angularDifferenceDeg: 0 };
  }

  const diff = Number(
    Math.min(Math.abs(measured - ref.idealMin), Math.abs(measured - ref.idealMax)).toFixed(1)
  );
  if (measured >= ref.acceptableMin && measured <= ref.acceptableMax) {
    return { category: 'amber', referenceRangeDisplay: refDisplay, angularDifferenceDeg: diff };
  }
  return { category: 'red', referenceRangeDisplay: refDisplay, angularDifferenceDeg: diff };
}

/**
 * Computes visibility-gated 2D joint angles from MediaPipe landmarks at a single frame.
 * Defaults to ungraded unless a validated optical-mocap reference map is passed explicitly.
 */
export function computeFrameJointAngles(
  frameLandmarks: PoseLandmarkPoint[],
  handedness: 'right' | 'left' = 'right',
  validatedReferences?: Partial<Record<string, ValidatedReferenceTolerance>>
): JointAngleMeasurement[] {
  const byId = new Map(frameLandmarks.map((lm) => [lm.id, lm]));
  const isLeftHanded = handedness === 'left';

  const leadIds = isLeftHanded
    ? { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 }
    : { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 };

  const trailIds = isLeftHanded
    ? { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 }
    : { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 };

  const measureThreePoint = (
    key: string,
    label: string,
    sideLabel: 'Lead' | 'Trail',
    ids: [number, number, number]
  ): JointAngleMeasurement => {
    const pts = ids.map((id) => byId.get(id));
    if (pts.some((p) => !p)) {
      return {
        key,
        label,
        sideLabel,
        measuredAngleDeg: null,
        unit: 'deg',
        measurable: false,
        minVisibility: 0,
        deviationCategory: 'grey',
        referenceRangeDisplay: null,
        angularDifferenceDeg: null,
        statusNote: 'Required landmarks not detected in this frame.',
        vertexLandmarkId: ids[1],
        segmentLandmarkIds: ids,
      };
    }
    const [a, b, c] = pts as PoseLandmarkPoint[];
    const minVis = Math.min(a.visibility, b.visibility, c.visibility);
    if (minVis < MIN_LANDMARK_VISIBILITY) {
      return {
        key,
        label,
        sideLabel,
        measuredAngleDeg: null,
        unit: 'deg',
        measurable: false,
        minVisibility: Number(minVis.toFixed(2)),
        deviationCategory: 'grey',
        referenceRangeDisplay: null,
        angularDifferenceDeg: null,
        statusNote: `Low landmark visibility (${Math.round(minVis * 100)}% < 50%). Angle withheld.`,
        vertexLandmarkId: ids[1],
        segmentLandmarkIds: ids,
      };
    }

    const deg = calculate2DAngleDeg(a, b, c);
    if (deg === null) {
      return {
        key,
        label,
        sideLabel,
        measuredAngleDeg: null,
        unit: 'deg',
        measurable: false,
        minVisibility: Number(minVis.toFixed(2)),
        deviationCategory: 'grey',
        referenceRangeDisplay: null,
        angularDifferenceDeg: null,
        statusNote: 'Degenerate segment geometry in 2D projection.',
        vertexLandmarkId: ids[1],
        segmentLandmarkIds: ids,
      };
    }

    const graded = classifyWithValidatedReference(deg, validatedReferences?.[key]);
    return {
      key,
      label,
      sideLabel,
      measuredAngleDeg: deg,
      unit: 'deg',
      measurable: true,
      minVisibility: Number(minVis.toFixed(2)),
      deviationCategory: graded.category,
      referenceRangeDisplay: graded.referenceRangeDisplay,
      angularDifferenceDeg: graded.angularDifferenceDeg,
      statusNote: graded.referenceRangeDisplay
        ? '2D projected angle compared against validated reference.'
        : '2D projected angle measured (ungraded — no validated 2D mocap reference).',
      vertexLandmarkId: ids[1],
      segmentLandmarkIds: ids,
    };
  };

  const measureLineTilt = (
    key: string,
    label: string,
    sideLabel: 'Center',
    ids: [number, number],
    mode: 'horizontal' | 'vertical_midpoint'
  ): JointAngleMeasurement => {
    const pts =
      mode === 'vertical_midpoint'
        ? [11, 12, 23, 24].map((id) => byId.get(id))
        : ids.map((id) => byId.get(id));

    if (pts.some((p) => !p)) {
      return {
        key,
        label,
        sideLabel,
        measuredAngleDeg: null,
        unit: 'deg',
        measurable: false,
        minVisibility: 0,
        deviationCategory: 'grey',
        referenceRangeDisplay: null,
        angularDifferenceDeg: null,
        statusNote: 'Required torso/alignment landmarks missing.',
        segmentLandmarkIds: mode === 'vertical_midpoint' ? [11, 12, 23, 24] : ids,
      };
    }

    const validPts = pts as PoseLandmarkPoint[];
    const minVis = Math.min(...validPts.map((p) => p.visibility));
    if (minVis < MIN_LANDMARK_VISIBILITY) {
      return {
        key,
        label,
        sideLabel,
        measuredAngleDeg: null,
        unit: 'deg',
        measurable: false,
        minVisibility: Number(minVis.toFixed(2)),
        deviationCategory: 'grey',
        referenceRangeDisplay: null,
        angularDifferenceDeg: null,
        statusNote: `Low landmark visibility (${Math.round(minVis * 100)}% < 50%). Angle withheld.`,
        segmentLandmarkIds: mode === 'vertical_midpoint' ? [11, 12, 23, 24] : ids,
      };
    }

    let deg: number;
    if (mode === 'vertical_midpoint') {
      const [ls, rs, lh, rh] = validPts;
      const midShX = (ls.x + rs.x) / 2;
      const midShY = (ls.y + rs.y) / 2;
      const midHipX = (lh.x + rh.x) / 2;
      const midHipY = (lh.y + rh.y) / 2;
      deg = Number(
        Math.abs((Math.atan2(midShX - midHipX, -(midShY - midHipY)) * 180) / Math.PI).toFixed(1)
      );
    } else {
      const [p1, p2] = validPts;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const rawDeg = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
      deg = Number((rawDeg > 90 ? 180 - rawDeg : rawDeg).toFixed(1));
    }

    const graded = classifyWithValidatedReference(deg, validatedReferences?.[key]);
    return {
      key,
      label,
      sideLabel,
      measuredAngleDeg: deg,
      unit: 'deg',
      measurable: true,
      minVisibility: Number(minVis.toFixed(2)),
      deviationCategory: graded.category,
      referenceRangeDisplay: graded.referenceRangeDisplay,
      angularDifferenceDeg: graded.angularDifferenceDeg,
      statusNote: graded.referenceRangeDisplay
        ? '2D projected tilt compared against validated reference.'
        : '2D projected alignment measured (ungraded — camera-perspective dependent).',
      segmentLandmarkIds: mode === 'vertical_midpoint' ? [11, 12, 23, 24] : ids,
    };
  };

  // Head alignment (lateral nose offset relative to lead knee normalized by torso height)
  const measureHeadAlignment = (): JointAngleMeasurement => {
    const reqIds = [0, leadIds.knee, 11, 12, 23, 24];
    const pts = reqIds.map((id) => byId.get(id));
    if (pts.some((p) => !p)) {
      return {
        key: 'head_alignment',
        label: 'Head Over Lead Knee Offset',
        sideLabel: 'Center',
        measuredAngleDeg: null,
        unit: 'ratio',
        measurable: false,
        minVisibility: 0,
        deviationCategory: 'grey',
        referenceRangeDisplay: null,
        angularDifferenceDeg: null,
        statusNote: 'Nose, lead knee, or torso landmarks missing.',
        vertexLandmarkId: 0,
        segmentLandmarkIds: [0, leadIds.knee],
      };
    }
    const valid = pts as PoseLandmarkPoint[];
    const minVis = Math.min(...valid.map((p) => p.visibility));
    if (minVis < MIN_LANDMARK_VISIBILITY) {
      return {
        key: 'head_alignment',
        label: 'Head Over Lead Knee Offset',
        sideLabel: 'Center',
        measuredAngleDeg: null,
        unit: 'ratio',
        measurable: false,
        minVisibility: Number(minVis.toFixed(2)),
        deviationCategory: 'grey',
        referenceRangeDisplay: null,
        angularDifferenceDeg: null,
        statusNote: `Low landmark visibility (${Math.round(minVis * 100)}% < 50%). Measurement withheld.`,
        vertexLandmarkId: 0,
        segmentLandmarkIds: [0, leadIds.knee],
      };
    }

    const [nose, leadKnee, ls, rs, lh, rh] = valid;
    const midSh = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
    const midHip = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
    const torsoScale = Math.max(Math.hypot(midSh.x - midHip.x, midSh.y - midHip.y), 0.05);
    const ratio = Number((Math.abs(nose.x - leadKnee.x) / torsoScale).toFixed(2));

    return {
      key: 'head_alignment',
      label: 'Head Over Lead Knee Offset',
      sideLabel: 'Center',
      measuredAngleDeg: ratio,
      unit: 'ratio',
      measurable: true,
      minVisibility: Number(minVis.toFixed(2)),
      deviationCategory: 'ungraded',
      referenceRangeDisplay: null,
      angularDifferenceDeg: null,
      statusNote: '2D lateral torso-normalized offset (depends on camera angle).',
      vertexLandmarkId: 0,
      segmentLandmarkIds: [0, leadIds.knee],
    };
  };

  return [
    measureThreePoint('front_elbow', 'Front (Lead) Elbow Angle', 'Lead', [
      leadIds.shoulder,
      leadIds.elbow,
      leadIds.wrist,
    ]),
    measureThreePoint('back_elbow', 'Back (Trail) Elbow Angle', 'Trail', [
      trailIds.shoulder,
      trailIds.elbow,
      trailIds.wrist,
    ]),
    measureThreePoint('front_knee', 'Front Knee Angle', 'Lead', [
      leadIds.hip,
      leadIds.knee,
      leadIds.ankle,
    ]),
    measureThreePoint('back_knee', 'Back Knee Angle', 'Trail', [
      trailIds.hip,
      trailIds.knee,
      trailIds.ankle,
    ]),
    measureLineTilt('shoulder_alignment', 'Shoulder Alignment Tilt', 'Center', [11, 12], 'horizontal'),
    measureLineTilt('hip_alignment', 'Hip Alignment Tilt', 'Center', [23, 24], 'horizontal'),
    measureLineTilt('torso_inclination', 'Torso Spine Inclination', 'Center', [11, 23], 'vertical_midpoint'),
    measureHeadAlignment(),
  ];
}
