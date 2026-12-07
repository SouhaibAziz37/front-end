'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AppLayout } from '../../../components/layout/AppLayout';
import { databaseService } from '../../../services/database.service';
import type { Shot } from '../../../types';
import { SHOTS } from '../../../constants/mockData';
import { PoseVisualizer } from '../../../components/ui/PoseVisualizer';
import { Icons } from '../../../components/ui/Icons';
import { CreateSessionPanel } from '../../../components/sessions/CreateSessionPanel';
import { resolveApprovedShotInput } from '../../../utils/sessionValidation';

export default function ShotDetailPage() {
  const params = useParams();
  const shotId = (params?.id as string) || '';

  const validMock = SHOTS.filter(
    (s) => s.id !== 'cut-shot' && !s.name.toLowerCase().includes('cut')
  );
  const fallback = validMock.find((s) => s.id === shotId) || null;

  const [shot, setShot] = useState<Shot | null>(fallback);
  const [isLoading, setIsLoading] = useState(!fallback);
  const [notFound, setNotFound] = useState(
    shotId === '4' || shotId.toLowerCase().includes('cut')
  );
  const [showCreateSession, setShowCreateSession] = useState(false);

  useEffect(() => {
    if (shotId === '4' || shotId.toLowerCase().includes('cut')) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }

    let active = true;

    databaseService
      .getShotById(shotId)
      .then((data) => {
        if (active) {
          setShot(data);
          setNotFound(false);
        }
      })
      .catch(() => {
        if (active && !fallback) {
          setNotFound(true);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shotId]);

  if (notFound || (!shot && !isLoading)) {
    return (
      <AppLayout title="Shot not found">
        <div className="card-base text-center py-12 space-y-4 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
            <Icons.AlertTriangle size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#F2F5F7]">Shot Not Found</h3>
            <p className="text-xs text-[#8FA3B8] mt-1">
              The requested batting shot is not supported or does not exist in the library.
            </p>
          </div>
          <Link href="/shots" className="btn-primary text-xs py-2 px-4 inline-block">
            ← Return to Shot Library
          </Link>
        </div>
      </AppLayout>
    );
  }

  if (isLoading || !shot) {
    return (
      <AppLayout title="Loading shot...">
        <div className="card-base text-center py-12 text-[#8FA3B8] text-sm">
          Loading shot technique checkpoints...
        </div>
      </AppLayout>
    );
  }

  const resolvedApproved = (() => {
    try {
      return resolveApprovedShotInput({ shotId: shot.id, shotName: shot.name });
    } catch {
      return null;
    }
  })();

  return (
    <AppLayout title={shot.name}>
      <div className="space-y-6">
        <div>
          <Link
            href="/shots"
            className="text-xs font-semibold text-[#6AEB87] hover:underline mb-2 inline-flex items-center gap-1"
          >
            ← Back to Shot library
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-1">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F2F5F7] tracking-tight">
                {shot.name}
              </h2>
              <p className="text-sm text-[#8FA3B8] mt-1">{shot.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setShowCreateSession((v) => !v)}
                className="btn-primary shadow-lg shadow-[#6AEB87]/20"
              >
                {showCreateSession ? 'Hide session setup' : 'Start practice session'}
              </button>
              <Link
                href={`/analyze?shot=${encodeURIComponent(shot.name)}`}
                className="btn-outline"
              >
                Record single clip
              </Link>
            </div>
          </div>
        </div>

        {showCreateSession && resolvedApproved && (
          <CreateSessionPanel
            presetShotId={resolvedApproved.id}
            presetShotName={resolvedApproved.name}
            lockShot={true}
            onCancel={() => setShowCreateSession(false)}
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pose Visualizer Video Simulation */}
          <div className="card-base">
            <h3 className="text-base font-bold text-[#F2F5F7] mb-3 flex items-center gap-2">
              <Icons.Video size={18} className="text-[#6AEB87]" />
              Reference Pose Tracking
            </h3>
            <PoseVisualizer caption={`Ideal 33-point biomechanics for ${shot.name}`} />
          </div>

          {/* Key Technique Points */}
          <div className="card-base flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-[#F2F5F7] mb-3 flex items-center gap-2">
                <Icons.Check size={18} className="text-[#6AEB87]" />
                Key Technique Checkpoints
              </h3>
              <p className="text-xs text-[#8FA3B8] mb-4">
                Our computer vision model measures body alignment, bat trajectory angle, and balance against these checkpoints:
              </p>

              <ul className="space-y-3">
                {shot.keyPoints.map((point, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 p-3 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.12)]"
                  >
                    <span className="flex-shrink-0 w-6 h-6 rounded-lg bg-[#6AEB87]/20 text-[#6AEB87] text-xs font-bold flex items-center justify-center mt-0.5">
                      {index + 1}
                    </span>
                    <span className="text-sm text-[#C6D2E0] font-medium leading-relaxed">
                      {point}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-[rgba(143,163,184,0.15)] flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-[#8FA3B8]">Ready to test your execution?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateSession(true)}
                  className="btn-primary text-xs py-1.5 px-3"
                >
                  6 / 12-Ball Session
                </button>
                <Link
                  href={`/analyze?shot=${encodeURIComponent(shot.name)}`}
                  className="btn-outline text-xs py-1.5 px-3"
                >
                  Single Clip →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
