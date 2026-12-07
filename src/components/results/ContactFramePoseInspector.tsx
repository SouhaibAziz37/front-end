'use client';

import React, { useState } from 'react';
import { Icons } from '../ui/Icons';
import {
  MEDIAPIPE_POSE_CONNECTIONS,
  MIN_LANDMARK_VISIBILITY,
  type DeviationCategory,
  type FrameSelectionMode,
  type JointAngleMeasurement,
  type PoseLandmarkPoint,
} from '../../utils/landmarkAngles';
import type { ContactMoment } from '../../types';

export type ContactViewMode = 'annotated_contact' | 'pose_angles' | 'original';

interface ContactFramePoseInspectorProps {
  contact?: ContactMoment;
  selectedBall?: number | null;
  activeViewMode: ContactViewMode;
  onChangeViewMode: (mode: ContactViewMode) => void;
  annotatedContactBlobUrl: string | null;
  annotatedContactLoading: boolean;
  rawFrameBlobUrl: string | null;
  rawFrameLoading: boolean;
  frameLandmarks: PoseLandmarkPoint[];
  landmarksLoading: boolean;
  landmarksFrameNumber: number | null;
  isExactLandmarksFrame: boolean;
  landmarksSelectionMode?: FrameSelectionMode;
  landmarksNote?: string | null;
  jointAngles: JointAngleMeasurement[];
  handedness: 'right' | 'left';
  onChangeHandedness?: (h: 'right' | 'left') => void;
}

const LEAD_LANDMARK_IDS = new Set([11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31]);
const TORSO_IDS = new Set([11, 12, 23, 24]);

function getCategoryColor(cat: DeviationCategory, defaultColor: string): string {
  if (cat === 'green') return '#6AEB87';
  if (cat === 'amber') return '#F5B84B';
  if (cat === 'red') return '#FF7A7A';
  if (cat === 'grey') return '#64748B';
  return defaultColor;
}

function getCategoryBadgeClass(cat: DeviationCategory): string {
  if (cat === 'green') return 'bg-[#6AEB87]/15 text-[#6AEB87] border-[#6AEB87]/30';
  if (cat === 'amber') return 'bg-[#F5B84B]/15 text-[#F5B84B] border-[#F5B84B]/30';
  if (cat === 'red') return 'bg-red-500/15 text-red-400 border-red-500/30';
  if (cat === 'grey') return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
  return 'bg-[#08172A] text-[#C6D2E0] border-[rgba(143,163,184,0.25)]';
}

function getCategoryLabel(cat: DeviationCategory): string {
  if (cat === 'green') return 'Within Reference';
  if (cat === 'amber') return 'Moderate Deviation';
  if (cat === 'red') return 'Significant Deviation';
  if (cat === 'grey') return 'Not Measurable';
  return '2D Measured (Ungraded)';
}

export const ContactFramePoseInspector: React.FC<ContactFramePoseInspectorProps> = ({
  contact,
  selectedBall,
  activeViewMode,
  onChangeViewMode,
  annotatedContactBlobUrl,
  annotatedContactLoading,
  rawFrameBlobUrl,
  rawFrameLoading,
  frameLandmarks,
  landmarksLoading,
  landmarksFrameNumber,
  isExactLandmarksFrame,
  landmarksSelectionMode,
  landmarksNote,
  jointAngles,
  handedness,
  onChangeHandedness,
}) => {
  const [focusedAngleKey, setFocusedAngleKey] = useState<string | null>(null);

  const byId = new Map(frameLandmarks.map((p) => [p.id, p]));
  const isLeftHanded = handedness === 'left';

  const getSideColor = (idA: number, idB: number): string => {
    if (TORSO_IDS.has(idA) && TORSO_IDS.has(idB)) return '#F5B84B';
    const isLeftSeg = LEAD_LANDMARK_IDS.has(idA) && LEAD_LANDMARK_IDS.has(idB);
    const isRightSeg = !LEAD_LANDMARK_IDS.has(idA) && !LEAD_LANDMARK_IDS.has(idB);
    if (isLeftHanded) {
      if (isRightSeg) return '#6AEB87'; // Lead for LHB
      if (isLeftSeg) return '#38BDF8';  // Trail for LHB
    } else {
      if (isLeftSeg) return '#6AEB87';  // Lead for RHB
      if (isRightSeg) return '#38BDF8'; // Trail for RHB
    }
    return '#C6D2E0';
  };

  // Determine segment override color if an angle row has explicit green/amber/red/grey category
  const getSegmentHighlightColor = (idA: number, idB: number, minVis: number): string => {
    if (minVis < MIN_LANDMARK_VISIBILITY) return '#64748B';
    const base = getSideColor(idA, idB);

    const matchingAngle = jointAngles.find(
      (ang) =>
        (focusedAngleKey === null || ang.key === focusedAngleKey) &&
        ang.segmentLandmarkIds.includes(idA) &&
        ang.segmentLandmarkIds.includes(idB)
    );
    if (!matchingAngle) return base;
    return getCategoryColor(matchingAngle.deviationCategory, base);
  };

  const getContactBadge = (status?: string) => {
    if (status === 'likely_contact') {
      return {
        label: 'Likely Contact',
        bg: 'bg-[#6AEB87]/15 text-[#6AEB87] border-[#6AEB87]/30',
      };
    }
    if (status === 'uncertain') {
      return {
        label: 'Estimated (Uncertain)',
        bg: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      };
    }
    return {
      label: 'Not Detected',
      bg: 'bg-red-500/15 text-red-400 border-red-500/30',
    };
  };

  const contactBadge = getContactBadge(contact?.status);
  const activeImgUrl =
    activeViewMode === 'annotated_contact' ? annotatedContactBlobUrl : rawFrameBlobUrl;
  const activeImgLoading =
    activeViewMode === 'annotated_contact' ? annotatedContactLoading : rawFrameLoading;

  const hasContactImageSource = Boolean(
    contact?.image_url || contact?.annotated_image_url || selectedBall
  );

  return (
    <div className="card-base space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[rgba(143,163,184,0.15)]">
        <div>
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#6AEB87]/15 text-[#6AEB87] border border-[#6AEB87]/30 mb-1">
            Actual Player Video Frame
          </span>
          <h3 className="text-base font-bold text-[#F2F5F7] flex items-center gap-2">
            <Icons.CricketBat size={18} className="text-[#6AEB87]" />
            <span>
              {selectedBall
                ? `Ball ${selectedBall} · Contact & Pose Frame`
                : 'Detected / Estimated Contact Frame'}
            </span>
          </h3>
        </div>
        {contact && (
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2.5 py-1 rounded-full font-bold border ${contactBadge.bg}`}>
              {contactBadge.label}
            </span>
            {contact?.confidence !== null && contact?.confidence !== undefined && (
              <span className="text-xs text-[#8FA3B8] font-mono">
                {(contact.confidence * 100).toFixed(0)}% conf
              </span>
            )}
          </div>
        )}
      </div>

      {hasContactImageSource ? (
        <div className="space-y-4">
          {/* View Mode Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 bg-[#08172A] p-1 rounded-xl border border-[rgba(143,163,184,0.2)] text-xs">
              {(
                [
                  { id: 'annotated_contact', label: 'AI Bat/Ball Overlay' },
                  { id: 'pose_angles', label: 'Pose & 2D Angles' },
                  { id: 'original', label: 'Original Frame' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeViewMode(tab.id)}
                  className={`px-2.5 py-1 rounded-lg transition-colors font-semibold ${
                    activeViewMode === tab.id
                      ? 'bg-[#6AEB87] text-[#01101E]'
                      : 'text-[#8FA3B8] hover:text-[#F2F5F7]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeViewMode === 'pose_angles' && onChangeHandedness && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[#8FA3B8]">Stance:</span>
                {(['right', 'left'] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => onChangeHandedness(h)}
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                      handedness === h
                        ? 'bg-[#6AEB87]/20 text-[#6AEB87] border-[#6AEB87]/40'
                        : 'bg-[#08172A] text-[#8FA3B8] border-[rgba(143,163,184,0.2)]'
                    }`}
                  >
                    {h === 'right' ? 'RHB' : 'LHB'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Image + SVG Pose/Angle Overlay Stage */}
          <div className="relative rounded-xl overflow-hidden border border-[rgba(143,163,184,0.2)] bg-[#040C16] min-h-[200px] flex items-center justify-center">
            {activeImgLoading ? (
              <span className="text-xs text-[#8FA3B8] animate-pulse py-12">
                Loading actual video frame...
              </span>
            ) : activeImgUrl ? (
              <div className="relative w-full">
                <img
                  src={activeImgUrl}
                  alt="Player Bat-Ball Contact Moment Frame"
                  className="w-full h-auto block max-h-[380px] object-contain mx-auto"
                />

                {/* Live 33-Landmark SVG Skeleton & 2D Angle Callout Overlay */}
                {activeViewMode === 'pose_angles' && frameLandmarks.length > 0 && (
                  <svg
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-label="MediaPipe 33-landmark skeleton overlay"
                  >
                    {/* Connections */}
                    {MEDIAPIPE_POSE_CONNECTIONS.map(([idA, idB], idx) => {
                      const pA = byId.get(idA);
                      const pB = byId.get(idB);
                      if (!pA || !pB) return null;
                      const minVis = Math.min(pA.visibility, pB.visibility);
                      const color = getSegmentHighlightColor(idA, idB, minVis);
                      const isDashed = minVis < MIN_LANDMARK_VISIBILITY;

                      return (
                        <line
                          key={`conn-${idx}`}
                          x1={pA.x * 1000}
                          y1={pA.y * 1000}
                          x2={pB.x * 1000}
                          y2={pB.y * 1000}
                          stroke={color}
                          strokeWidth={isDashed ? 2.5 : 4}
                          strokeDasharray={isDashed ? '6 5' : undefined}
                          strokeOpacity={isDashed ? 0.65 : 0.92}
                        />
                      );
                    })}

                    {/* Landmarks */}
                    {frameLandmarks.map((lm) => {
                      const visible = lm.visibility >= MIN_LANDMARK_VISIBILITY;
                      const color = visible ? getSideColor(lm.id, lm.id) : '#64748B';
                      return (
                        <circle
                          key={`lm-${lm.id}`}
                          cx={lm.x * 1000}
                          cy={lm.y * 1000}
                          r={visible ? 6 : 4}
                          fill={color}
                          stroke="#01101E"
                          strokeWidth={1.5}
                          fillOpacity={visible ? 0.95 : 0.65}
                        />
                      );
                    })}

                    {/* Non-overlapping joint angle pill labels (only measurable joints) */}
                    {jointAngles
                      .filter(
                        (ang) =>
                          ang.measurable &&
                          ang.measuredAngleDeg !== null &&
                          ang.vertexLandmarkId !== undefined &&
                          ang.unit === 'deg' &&
                          (focusedAngleKey === null || ang.key === focusedAngleKey)
                      )
                      .map((ang) => {
                        const pt = byId.get(ang.vertexLandmarkId!);
                        if (!pt) return null;
                        const px = Math.min(840, Math.max(20, pt.x * 1000 + 12));
                        const py = Math.min(960, Math.max(30, pt.y * 1000 - 10));
                        const badgeText = `${ang.label.split(' ')[0]} ${ang.label.includes('Knee') ? 'Knee' : 'Elbow'}: ${ang.measuredAngleDeg}°`;
                        return (
                          <g key={`lbl-${ang.key}`}>
                            <rect
                              x={px}
                              y={py - 18}
                              width={badgeText.length * 7.2 + 12}
                              height={22}
                              rx={5}
                              fill="#01101E"
                              fillOpacity={0.85}
                              stroke={getCategoryColor(ang.deviationCategory, '#C6D2E0')}
                              strokeWidth={1.5}
                            />
                            <text
                              x={px + 6}
                              y={py - 3}
                              fill="#F2F5F7"
                              fontSize="12"
                              fontWeight="bold"
                              fontFamily="monospace"
                            >
                              {badgeText}
                            </text>
                          </g>
                        );
                      })}
                  </svg>
                )}
              </div>
            ) : (
              <span className="text-xs text-[#8FA3B8] p-6">
                Contact frame image unavailable for this delivery.
              </span>
            )}

            {contact ? (
              <div className="absolute bottom-2 left-2 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded text-[11px] text-[#C6D2E0] font-mono">
                Time:{' '}
                {contact.timestamp !== null && contact.timestamp !== undefined
                  ? `${contact.timestamp}s`
                  : 'N/A'}{' '}
                · Frame #{contact.frame_number ?? 'N/A'}
                {activeViewMode === 'pose_angles' && landmarksFrameNumber !== null
                  ? landmarksSelectionMode === 'representative'
                    ? ` · Representative Pose F#${landmarksFrameNumber}`
                    : isExactLandmarksFrame
                    ? ` · Pose F#${landmarksFrameNumber}`
                    : ` · Nearest Pose F#${landmarksFrameNumber}`
                  : ''}
              </div>
            ) : activeViewMode === 'pose_angles' &&
              landmarksFrameNumber !== null &&
              frameLandmarks.length > 0 ? (
              <div className="absolute bottom-2 left-2 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded text-[11px] text-amber-300 font-mono">
                Representative Pose Frame #{landmarksFrameNumber} (Exact Contact Unavailable)
              </div>
            ) : null}
          </div>

          {/* Compact Legend & Landmarks Availability Notice */}
          {activeViewMode === 'pose_angles' && (
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#6AEB87] font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#6AEB87]" />
                  Lead Side ({isLeftHanded ? 'Right arm/leg' : 'Left arm/leg'})
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#38BDF8] font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                  Trail Side ({isLeftHanded ? 'Left arm/leg' : 'Right arm/leg'})
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#F5B84B] font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F5B84B]" />
                  Torso Core
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
                  Grey = Low Visibility / N/A (&lt;50%)
                </span>
              </div>

              {landmarksLoading ? (
                <p className="text-[#8FA3B8]">Loading MediaPipe 33-landmark coordinates...</p>
              ) : frameLandmarks.length === 0 ? (
                <p className="text-amber-300">
                  {contact?.frame_number !== null && contact?.frame_number !== undefined
                    ? `Pose landmarks CSV is unavailable or has no detected skeleton for contact frame #${contact.frame_number}. No synthetic joint angles are shown.`
                    : 'Pose landmarks CSV is unavailable or contains no valid pose skeleton frames for this delivery. No synthetic joint angles are shown.'}
                </p>
              ) : landmarksSelectionMode === 'representative' ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/35">
                      Representative Pose Frame #{landmarksFrameNumber} · Not Exact Contact
                    </span>
                  </div>
                  <p className="text-[#C6D2E0]">
                    {landmarksNote ||
                      'Exact bat-ball contact frame metadata could not be confirmed; displaying a deterministic Representative Pose Frame from this delivery’s MediaPipe CSV (not the confirmed impact moment).'}
                  </p>
                  <p className="text-[#8FA3B8]">
                    Showing 2D image-plane projected joint angles calculated strictly from visible MediaPipe landmarks (ungraded).
                  </p>
                </div>
              ) : (
                <p className="text-[#8FA3B8]">
                  {landmarksNote ? `${landmarksNote} ` : ''}
                  Showing 2D image-plane projected joint angles calculated strictly from visible MediaPipe landmarks (perspective-dependent). Validated optical motion-capture reference angle tolerances are not yet present in the AI engine, so Green/Amber/Red angle grading is withheld.
                </p>
              )}
            </div>
          )}

          {/* Joint Angle Breakdown Panel (visible when pose landmarks loaded) */}
          {frameLandmarks.length > 0 && jointAngles.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#8FA3B8]">
                  {landmarksSelectionMode === 'representative'
                    ? 'Representative-Frame 2D Projected Joint Measurements'
                    : '2D Projected Contact-Frame Joint Measurements'}
                </h4>
                {focusedAngleKey && (
                  <button
                    type="button"
                    onClick={() => setFocusedAngleKey(null)}
                    className="text-[11px] text-[#6AEB87] hover:underline"
                  >
                    Show all labels
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {jointAngles.map((ang) => {
                  const isFocused = focusedAngleKey === ang.key;
                  return (
                    <button
                      key={ang.key}
                      type="button"
                      onClick={() =>
                        setFocusedAngleKey((prev) => (prev === ang.key ? null : ang.key))
                      }
                      className={`text-left p-3 rounded-xl bg-[#08172A] border transition-colors ${
                        isFocused
                          ? 'border-[#6AEB87]'
                          : 'border-[rgba(143,163,184,0.16)] hover:border-[rgba(143,163,184,0.35)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#F2F5F7]">{ang.label}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${getCategoryBadgeClass(
                            ang.deviationCategory
                          )}`}
                        >
                          {getCategoryLabel(ang.deviationCategory)}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-baseline justify-between gap-2">
                        <span className="text-base font-black text-[#6AEB87]">
                          {ang.measurable && ang.measuredAngleDeg !== null
                            ? ang.unit === 'deg'
                              ? `${ang.measuredAngleDeg}° (2D)`
                              : `${ang.measuredAngleDeg} ratio`
                            : 'N/A'}
                        </span>
                        <span className="text-[11px] font-mono text-[#8FA3B8]">
                          Min vis: {Math.round(ang.minVisibility * 100)}%
                        </span>
                      </div>

                      {ang.referenceRangeDisplay && ang.angularDifferenceDeg !== null && (
                        <div className="text-[11px] text-[#C6D2E0] mt-1">
                          Ref: {ang.referenceRangeDisplay} · Diff: {ang.angularDifferenceDeg}°
                        </div>
                      )}

                      <p className="text-[11px] text-[#8FA3B8] mt-1 leading-snug">
                        {ang.statusNote}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {contact?.status === 'uncertain' && (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center gap-2 text-xs text-amber-300">
              <Icons.Info size={14} className="shrink-0 text-amber-400" />
              <span>
                Physical bat-ball contact could not be visually confirmed due to motion blur; the frame and strike zone are estimated from the batsman&apos;s downswing culmination.
              </span>
            </div>
          )}

          {contact?.explanation && (
            <div className="p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] flex items-start gap-2.5 text-xs">
              <Icons.Info size={16} className="text-[#6AEB87] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-[#F2F5F7] block mb-0.5">
                  Contact Selection Rationale
                </span>
                <p className="text-[#8FA3B8] leading-relaxed">{contact.explanation}</p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-8 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
            <Icons.AlertTriangle size={20} />
          </div>
          <h4 className="text-sm font-bold text-[#F2F5F7]">Contact Event Not Established</h4>
          <p className="text-xs text-[#8FA3B8] max-w-md mx-auto leading-relaxed">
            {contact?.explanation ||
              'Ball trajectory or bat hitting region could not be reliably confirmed in this video. Pose biomechanical analysis remains independent.'}
          </p>
        </div>
      )}
    </div>
  );
};
