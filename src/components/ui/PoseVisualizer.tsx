import React from 'react';

interface PoseVisualizerProps {
  caption?: string;
  poseType?: 'cover-drive' | 'pull-shot' | 'straight-drive' | 'general';
}

export const PoseVisualizer: React.FC<PoseVisualizerProps> = ({
  caption = 'Reference pose · tutorial',
  poseType = 'cover-drive',
}) => {
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full aspect-video bg-[#08172A] border border-[rgba(143,163,184,0.18)] rounded-xl flex items-center justify-center overflow-hidden group">
        {/* Pitch crease marks and background grid */}
        <div className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#6AEB87_1px,transparent_1px)] [background-size:16px_16px]" />

        {/* Cricket Crease Lines */}
        <svg className="absolute inset-0 w-full h-full opacity-25" viewBox="0 0 320 180">
          <line x1="20" y1="150" x2="300" y2="150" stroke="#8FA3B8" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1="90" y1="130" x2="90" y2="165" stroke="#8FA3B8" strokeWidth="1" />
        </svg>

        {/* Skeleton & Batsman Keypoints Visualizer */}
        <svg
          viewBox="0 0 200 120"
          fill="none"
          stroke="#6AEB87"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-3/4 h-3/4 max-w-[260px] drop-shadow-[0_0_12px_rgba(106,235,135,0.4)] transition-transform duration-300 group-hover:scale-105"
        >
          {/* Head */}
          <circle cx="100" cy="22" r="8" stroke="#6AEB87" strokeWidth="2.5" fill="#0A192C" />
          {/* Spine / Torso */}
          <path d="M100 30v32" />
          {/* Left Arm & Elbow */}
          <path d="M100 38l-22 12 8 14" />
          {/* Right Arm & High Elbow */}
          <path d="M100 38l24-8 20-12" />
          {/* Front Leg / Knee Bend (Forward footwork) */}
          <path d="M100 62l-14 22-4 20" />
          {/* Back Leg / Anchor */}
          <path d="M100 62l16 20 12 22" />
          {/* Cricket Bat Trajectory Vector */}
          <path d="M144 18l12-10" stroke="#F5B84B" strokeWidth="3" />
          {/* Joint Keypoint Dots */}
          <circle cx="100" cy="38" r="2.5" fill="#6AEB87" />
          <circle cx="78" cy="50" r="2.5" fill="#6AEB87" />
          <circle cx="86" cy="64" r="2.5" fill="#6AEB87" />
          <circle cx="124" cy="30" r="2.5" fill="#6AEB87" />
          <circle cx="144" cy="18" r="2.5" fill="#F5B84B" />
          <circle cx="86" cy="84" r="2.5" fill="#6AEB87" />
          <circle cx="82" cy="104" r="2.5" fill="#6AEB87" />
          <circle cx="116" cy="82" r="2.5" fill="#6AEB87" />
          <circle cx="128" cy="104" r="2.5" fill="#6AEB87" />
        </svg>

        {/* Live overlay badge */}
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#01101E]/80 border border-[#2FA95C]/50 text-[#6AEB87] text-xs font-mono font-bold flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#6AEB87] animate-pulse" />
          <span>POSE 33-PTS</span>
        </div>
      </div>
      {caption && <p className="mt-2 text-xs text-[#8FA3B8] font-medium">{caption}</p>}
    </div>
  );
};
