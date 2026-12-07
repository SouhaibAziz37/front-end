'use client';

import React from 'react';
import { SHOTS } from '../../constants/mockData';

interface ShotReferenceWireframeProps {
  shotName?: string | null;
  handedness?: 'right' | 'left';
}

interface WireframeSpec {
  phaseNote: string;
  svg: {
    head: [number, number];
    shoulders: [[number, number], [number, number]];
    hips: [[number, number], [number, number]];
    leadElbow: [number, number];
    leadWrist: [number, number];
    trailElbow: [number, number];
    trailWrist: [number, number];
    leadKnee: [number, number];
    leadAnkle: [number, number];
    trailKnee: [number, number];
    trailAnkle: [number, number];
    batTip: [number, number];
  };
}

const WIREFRAME_SPECS: Record<string, WireframeSpec> = {
  cover_drive: {
    phaseNote: 'Impact phase reference: front foot pressed toward off-side line, head over front knee, high lead elbow.',
    svg: {
      head: [88, 26],
      shoulders: [[82, 42], [104, 44]],
      hips: [[92, 68], [108, 70]],
      leadElbow: [70, 52],
      leadWrist: [78, 66],
      trailElbow: [112, 56],
      trailWrist: [82, 68],
      leadKnee: [76, 88],
      leadAnkle: [70, 108],
      trailKnee: [118, 86],
      trailAnkle: [134, 108],
      batTip: [58, 106],
    },
  },
  straight_drive: {
    phaseNote: 'Impact phase reference: upright balanced posture toward bowler, lead knee flexed, straight bat face through the ball.',
    svg: {
      head: [92, 24],
      shoulders: [[88, 40], [108, 42]],
      hips: [[95, 68], [110, 68]],
      leadElbow: [76, 52],
      leadWrist: [86, 66],
      trailElbow: [116, 54],
      trailWrist: [90, 68],
      leadKnee: [80, 88],
      leadAnkle: [74, 108],
      trailKnee: [118, 88],
      trailAnkle: [130, 108],
      batTip: [78, 108],
    },
  },
  pull_shot: {
    phaseNote: 'Execution phase reference: weight anchored back, chest opening via hip-shoulder rotation, horizontal swing plane.',
    svg: {
      head: [108, 22],
      shoulders: [[92, 38], [122, 40]],
      hips: [[96, 66], [116, 66]],
      leadElbow: [74, 44],
      leadWrist: [62, 52],
      trailElbow: [134, 48],
      trailWrist: [66, 54],
      leadKnee: [84, 88],
      leadAnkle: [74, 108],
      trailKnee: [122, 86],
      trailAnkle: [128, 108],
      batTip: [32, 46],
    },
  },
  sweep: {
    phaseNote: 'Contact phase reference: low crouched posture on bent rear knee, front leg braced forward, sweeping bat horizontally.',
    svg: {
      head: [82, 42],
      shoulders: [[78, 54], [100, 56]],
      hips: [[96, 76], [112, 78]],
      leadElbow: [62, 62],
      leadWrist: [58, 76],
      trailElbow: [108, 66],
      trailWrist: [62, 78],
      leadKnee: [72, 92],
      leadAnkle: [62, 110],
      trailKnee: [116, 102],
      trailAnkle: [136, 108],
      batTip: [30, 96],
    },
  },
  forward_defence: {
    phaseNote: 'Block phase reference: compact spine posture, head directly over ball line, soft hands close to front pad.',
    svg: {
      head: [88, 25],
      shoulders: [[84, 41], [106, 43]],
      hips: [[94, 68], [108, 68]],
      leadElbow: [74, 52],
      leadWrist: [80, 68],
      trailElbow: [114, 56],
      trailWrist: [83, 69],
      leadKnee: [80, 88],
      leadAnkle: [76, 108],
      trailKnee: [118, 88],
      trailAnkle: [128, 108],
      batTip: [76, 108],
    },
  },
};

function resolveWireframeKey(shotName?: string | null): string {
  const lower = (shotName || '').toLowerCase();
  if (lower.includes('cover')) return 'cover_drive';
  if (lower.includes('pull')) return 'pull_shot';
  if (lower.includes('sweep')) return 'sweep';
  if (lower.includes('defen') || lower.includes('block')) return 'forward_defence';
  return 'straight_drive';
}

export const ShotReferenceWireframe: React.FC<ShotReferenceWireframeProps> = ({
  shotName,
  handedness = 'right',
}) => {
  const key = resolveWireframeKey(shotName);
  const spec = WIREFRAME_SPECS[key] || WIREFRAME_SPECS.straight_drive;
  const shotDef =
    SHOTS.find((s) => {
      const n = s.name.toLowerCase();
      if (key === 'cover_drive') return n.includes('cover');
      if (key === 'pull_shot') return n.includes('pull');
      if (key === 'sweep') return n.includes('sweep');
      if (key === 'forward_defence') return n.includes('defen');
      return n.includes('straight');
    }) || SHOTS[1];

  const { svg } = spec;
  const midSh: [number, number] = [
    (svg.shoulders[0][0] + svg.shoulders[1][0]) / 2,
    (svg.shoulders[0][1] + svg.shoulders[1][1]) / 2,
  ];
  const midHip: [number, number] = [
    (svg.hips[0][0] + svg.hips[1][0]) / 2,
    (svg.hips[0][1] + svg.hips[1][1]) / 2,
  ];

  // Mirror horizontally for left-handed visual orientation
  const transform = handedness === 'left' ? 'translate(200, 0) scale(-1, 1)' : undefined;

  return (
    <div className="card-base space-y-3 border-[rgba(143,163,184,0.22)] bg-[#08172A]/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#0A192C] text-[#8FA3B8] border border-[rgba(143,163,184,0.25)] mb-1">
            Predefined Reference Wireframe · Not Player Video
          </span>
          <h3 className="text-base font-bold text-[#F2F5F7]">
            Target Pose Guide: {shotName || shotDef.name}
          </h3>
        </div>
        <span className="text-[11px] font-mono text-[#8FA3B8] uppercase">
          {handedness === 'left' ? 'LHB Orientation' : 'RHB Orientation'}
        </span>
      </div>

      <div className="relative w-full aspect-video bg-[#040C16] border border-[rgba(143,163,184,0.18)] rounded-xl flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#6AEB87_1px,transparent_1px)] [background-size:16px_16px]" />

        <svg
          viewBox="0 0 200 120"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-3/4 h-3/4 max-w-[260px]"
          aria-label={`Reference wireframe for ${shotName || shotDef.name}`}
        >
          {/* Crease baseline */}
          <line x1="20" y1="110" x2="180" y2="110" stroke="#475569" strokeWidth="1.2" strokeDasharray="4 4" />
          <g transform={transform}>
            {/* Torso */}
            <line x1={svg.shoulders[0][0]} y1={svg.shoulders[0][1]} x2={svg.shoulders[1][0]} y2={svg.shoulders[1][1]} stroke="#F5B84B" strokeWidth="2.5" />
            <line x1={svg.hips[0][0]} y1={svg.hips[0][1]} x2={svg.hips[1][0]} y2={svg.hips[1][1]} stroke="#F5B84B" strokeWidth="2.5" />
            <line x1={midSh[0]} y1={midSh[1]} x2={midHip[0]} y2={midHip[1]} stroke="#F5B84B" strokeWidth="2.5" />

            {/* Lead Arm & Leg (Mint) */}
            <polyline points={`${svg.shoulders[0][0]},${svg.shoulders[0][1]} ${svg.leadElbow[0]},${svg.leadElbow[1]} ${svg.leadWrist[0]},${svg.leadWrist[1]}`} stroke="#6AEB87" strokeWidth="2.6" />
            <polyline points={`${svg.hips[0][0]},${svg.hips[0][1]} ${svg.leadKnee[0]},${svg.leadKnee[1]} ${svg.leadAnkle[0]},${svg.leadAnkle[1]}`} stroke="#6AEB87" strokeWidth="2.6" />

            {/* Trail Arm & Leg (Sky) */}
            <polyline points={`${svg.shoulders[1][0]},${svg.shoulders[1][1]} ${svg.trailElbow[0]},${svg.trailElbow[1]} ${svg.trailWrist[0]},${svg.trailWrist[1]}`} stroke="#38BDF8" strokeWidth="2.6" />
            <polyline points={`${svg.hips[1][0]},${svg.hips[1][1]} ${svg.trailKnee[0]},${svg.trailKnee[1]} ${svg.trailAnkle[0]},${svg.trailAnkle[1]}`} stroke="#38BDF8" strokeWidth="2.6" />

            {/* Bat line */}
            <line x1={svg.leadWrist[0]} y1={svg.leadWrist[1]} x2={svg.batTip[0]} y2={svg.batTip[1]} stroke="#E2E8F0" strokeWidth="3" />

            {/* Head */}
            <circle cx={svg.head[0]} cy={svg.head[1]} r="7" stroke="#6AEB87" strokeWidth="2.2" fill="#08172A" />

            {/* Joints */}
            {[svg.shoulders[0], svg.leadElbow, svg.leadWrist, svg.leadKnee, svg.leadAnkle].map(([cx, cy], idx) => (
              <circle key={`l-${idx}`} cx={cx} cy={cy} r="2.6" fill="#6AEB87" />
            ))}
            {[svg.shoulders[1], svg.trailElbow, svg.trailWrist, svg.trailKnee, svg.trailAnkle].map(([cx, cy], idx) => (
              <circle key={`t-${idx}`} cx={cx} cy={cy} r="2.6" fill="#38BDF8" />
            ))}
          </g>
        </svg>

        <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#01101E]/90 border border-[rgba(143,163,184,0.25)] text-[10px] font-mono text-[#C6D2E0]">
          IDEAL GUIDE WIREFRAME
        </div>
      </div>

      <p className="text-xs text-[#C6D2E0] leading-relaxed">{spec.phaseNote}</p>

      <ul className="space-y-1 text-[11px] text-[#8FA3B8]">
        {shotDef.keyPoints.map((kp) => (
          <li key={kp} className="flex items-start gap-1.5">
            <span className="text-[#6AEB87] font-bold">•</span>
            <span>{kp}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
