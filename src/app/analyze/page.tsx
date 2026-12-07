'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AppLayout } from '../../components/layout/AppLayout';
import { SHOTS } from '../../constants/mockData';
import { aiService } from '../../services/ai.service';
import { useApp } from '../../context/AppContext';
import { Icons } from '../../components/ui/Icons';

const PROCESSING_STAGES = [
  { id: 1, label: 'Uploading video and decoding frames', threshold: 0 },
  { id: 2, label: 'Extracting body landmarks (MediaPipe Pose)', threshold: 2.5 },
  { id: 3, label: 'Evaluating batting technique and shot classification', threshold: 6.0 },
  { id: 4, label: 'Generating contact-frame and annotated-video artifacts', threshold: 9.5 },
  { id: 5, label: 'Finalizing analysis and compiling scorecard', threshold: 13.0 },
];

function AnalyzeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showAlert } = useApp();

  const preselectedShot = searchParams?.get('shot') || 'Cover Drive';
  const [selectedShot, setSelectedShot] = useState(preselectedShot);
  const [handedness, setHandedness] = useState<string>('right');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  
  // AI Engine Health State
  const [engineStatus, setEngineStatus] = useState<'checking' | 'ready' | 'offline'>('checking');
  
  // Processing & Timing State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const checkEngineHealth = async () => {
    setEngineStatus('checking');
    try {
      const isOnline = await aiService.isModelAvailable();
      setEngineStatus(isOnline ? 'ready' : 'offline');
    } catch {
      setEngineStatus('offline');
    }
  };

  useEffect(() => {
    checkEngineHealth();
  }, []);

  useEffect(() => {
    if (searchParams?.get('shot')) {
      setSelectedShot(searchParams.get('shot')!);
    }
  }, [searchParams]);

  // Elapsed time tracker for realistic processing feedback
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isAnalyzing) {
      const start = Date.now();
      timer = setInterval(() => {
        setElapsedSeconds((Date.now() - start) / 1000);
      }, 100);
    } else {
      setElapsedSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isAnalyzing]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setVideoFile(file);
      setFileName(file.name);
      setErrorMessage(null);
    }
  };

  const handleStartAnalysis = async () => {
    if (!videoFile || isAnalyzing) return;

    setErrorMessage(null);
    setIsAnalyzing(true);

    try {
      const result = await aiService.analyzeBattingVideo(videoFile, selectedShot, handedness);

      const analysisId = result.analysis_id || result.id;
      if (!analysisId) {
        throw new Error('Analysis completed but no analysis ID was returned by the engine.');
      }

      setIsAnalyzing(false);
      router.push(`/results?id=${encodeURIComponent(analysisId)}`);
    } catch (err: any) {
      setIsAnalyzing(false);
      const msg = err.message || 'AI inference service failed or is unreachable.';
      setErrorMessage(msg);

      showAlert(
        'AI Analysis Error',
        `${msg}\n\nYour video selection has been preserved so you can retry once the AI engine is ready.`,
        'ai'
      );
    }
  };

  const currentStageIdx = (() => {
    for (let i = PROCESSING_STAGES.length - 1; i >= 0; i--) {
      if (elapsedSeconds >= PROCESSING_STAGES[i].threshold) {
        return i;
      }
    }
    return 0;
  })();

  return (
    <div className="space-y-6">
      {/* Header with Live Engine Health Pill */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
            Individual Batting Analysis
          </h2>
          <p className="text-sm text-[#8FA3B8] mt-1">
            Practise on your own: upload one front-facing video (10–60 seconds, up to 200 MB).
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {engineStatus === 'ready' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#6AEB87]/15 text-[#6AEB87] border border-[#6AEB87]/30">
              <span className="w-2 h-2 rounded-full bg-[#6AEB87] animate-pulse" />
              AI Engine Ready
            </span>
          ) : engineStatus === 'offline' ? (
            <button
              type="button"
              onClick={checkEngineHealth}
              title="Click to recheck AI Engine connection"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-colors cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              AI Engine Offline (Retry)
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#08172A] text-[#8FA3B8] border border-[rgba(143,163,184,0.18)]">
              Checking status...
            </span>
          )}
        </div>
      </div>

      {isAnalyzing ? (
        /* Processing State with Stage Tracker and Elapsed Seconds */
        <div className="card-base text-center py-10 px-6 max-w-xl mx-auto space-y-6 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-[#6AEB87]/15 border border-[#6AEB87]/30 flex items-center justify-center text-[#6AEB87] mx-auto animate-pulse">
            <Icons.Brain size={32} />
          </div>

          <div>
            <h3 className="text-xl font-bold text-[#F2F5F7]">Analysing your batting…</h3>
            <p className="text-xs text-[#8FA3B8] mt-1 font-mono">
              Elapsed processing time:{' '}
              <span className="text-[#6AEB87] font-bold">{elapsedSeconds.toFixed(1)}s</span>
            </p>
          </div>

          {/* Realistic Processing Stage Tracker */}
          <div className="space-y-2 text-left bg-[#08172A] p-4 rounded-xl border border-[rgba(143,163,184,0.18)]">
            {PROCESSING_STAGES.map((st, idx) => {
              const isCurrent = idx === currentStageIdx;
              const isPast = idx < currentStageIdx;
              return (
                <div key={st.id} className="flex items-center gap-2.5 text-xs py-1">
                  <span className="w-4 h-4 flex items-center justify-center shrink-0">
                    {isPast ? (
                      <span className="text-[#6AEB87] font-bold text-sm">✓</span>
                    ) : isCurrent ? (
                      <span className="w-2 h-2 rounded-full bg-[#6AEB87] animate-ping" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#8FA3B8]/30" />
                    )}
                  </span>
                  <span
                    className={
                      isCurrent
                        ? 'text-[#6AEB87] font-semibold'
                        : isPast
                        ? 'text-[#C6D2E0]'
                        : 'text-[#8FA3B8]/50'
                    }
                  >
                    {st.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="text-[11px] text-[#8FA3B8] flex items-center justify-center gap-1.5 pt-2">
            <Icons.Info size={14} className="text-[#6AEB87] shrink-0" />
            <span>AI inference runs at full video frame density; processing typically completes in 8–15 seconds.</span>
          </div>
        </div>
      ) : (
        /* Upload and Analysis Form */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Upload Box (2 cols) */}
          <div className="lg:col-span-2 card-base space-y-5">
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-start gap-2.5">
                <Icons.AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Analysis Failed:</span>
                  <p className="mt-0.5 text-red-300">{errorMessage}</p>
                  <span className="text-[11px] text-[#8FA3B8] block mt-1">
                    Your video file is preserved. Verify the FastAPI engine is running and click &quot;Analyse batting&quot; to retry.
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-2 uppercase tracking-wider">
                1. Upload Practice Video
              </label>

              <label className="border-2 border-dashed border-[#2FA95C]/60 hover:border-[#6AEB87] bg-[#08172A]/70 rounded-2xl p-8 text-center flex flex-col items-center justify-center cursor-pointer transition-colors group">
                <input
                  type="file"
                  accept="video/mp4,video/quicktime,video/x-msvideo,video/avi,video/x-matroska,video/webm,.mp4,.mov,.avi,.mkv,.webm"
                  onChange={handleFileChange}
                  className="hidden"
                  disabled={isAnalyzing}
                />
                <div className="w-12 h-12 rounded-xl bg-[#6AEB87]/15 text-[#6AEB87] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <Icons.Upload size={24} />
                </div>
                <h3 className="text-base font-bold text-[#F2F5F7]">
                  {fileName ? fileName : 'Choose a video or drag & drop'}
                </h3>
                <p className="text-xs text-[#8FA3B8] mt-1">
                  MP4, MOV, AVI, MKV, or WebM, up to 200 MB (10–60s)
                </p>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-2 uppercase tracking-wider" htmlFor="shot-select">
                2. Select Shot Practised
              </label>
              <select
                id="shot-select"
                value={selectedShot}
                onChange={(e) => setSelectedShot(e.target.value)}
                className="input-base"
                disabled={isAnalyzing}
              >
                {SHOTS.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#C6D2E0] mb-2 uppercase tracking-wider">
                3. Batsman Handedness
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'right', label: 'Right-Handed' },
                  { id: 'left', label: 'Left-Handed' },
                  { id: 'auto', label: 'Auto-Detect' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => setHandedness(opt.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all border ${
                      handedness === opt.id
                        ? 'bg-[#6AEB87] text-[#01101E] border-[#6AEB87] shadow-sm font-bold'
                        : 'bg-[#08172A] text-[#8FA3B8] border-[rgba(143,163,184,0.18)] hover:text-[#F2F5F7]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartAnalysis}
              disabled={!videoFile || isAnalyzing}
              className="btn-primary w-full py-3 text-base shadow-lg shadow-[#6AEB87]/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icons.Brain size={20} />
              <span>{isAnalyzing ? 'Processing video...' : 'Analyse batting'}</span>
            </button>
          </div>

          {/* Video Guidelines Card (1 col) */}
          <div className="card-base space-y-4">
            <h3 className="text-base font-bold text-[#F2F5F7] flex items-center gap-2">
              <Icons.Info size={18} className="text-[#6AEB87]" />
              Before you upload
            </h3>
            <p className="text-xs text-[#8FA3B8] leading-relaxed">
              For optimal keypoint pose detection accuracy, follow these camera recording guidelines:
            </p>

            <ul className="space-y-3">
              <li className="flex items-start gap-2.5 text-xs text-[#C6D2E0]">
                <Icons.Check size={16} className="text-[#6AEB87] flex-shrink-0 mt-0.5" />
                <span><b>Front-on camera angle:</b> Position camera straight down the pitch with full body visible.</span>
              </li>
              <li className="flex items-start gap-2.5 text-xs text-[#C6D2E0]">
                <Icons.Check size={16} className="text-[#6AEB87] flex-shrink-0 mt-0.5" />
                <span><b>Steady footing & lighting:</b> Good natural or net lighting with minimal motion blur.</span>
              </li>
              <li className="flex items-start gap-2.5 text-xs text-[#C6D2E0]">
                <Icons.Check size={16} className="text-[#6AEB87] flex-shrink-0 mt-0.5" />
                <span><b>Single batsman in frame:</b> Avoid background people walking across the crease.</span>
              </li>
            </ul>

            <div className="pt-3 border-t border-[rgba(143,163,184,0.15)] text-[11px] text-[#8FA3B8]">
              Note: The gesture recogniser runs neural pose tracking directly against professional cricket coaching models.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <AppLayout title="Individual analysis">
      <Suspense fallback={<div className="text-sm text-[#8FA3B8] p-4">Loading analysis module...</div>}>
        <AnalyzeContent />
      </Suspense>
    </AppLayout>
  );
}
