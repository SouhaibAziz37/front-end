'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '../../context/AppContext';
import { databaseService } from '../../services/database.service';
import { getAuthErrorMessage } from '../../services/auth.service';
import {
  ALLOWED_SESSION_SIZES,
  APPROVED_SHOTS,
  resolveApprovedShotInput,
} from '../../utils/sessionValidation';
import { Icons } from '../ui/Icons';

interface ShotOption {
  id: number;
  name: string;
  description?: string;
}

interface CreateSessionPanelProps {
  presetShotId?: number;
  presetShotName?: string;
  lockShot?: boolean;
  onCreated?: (sessionId: number) => void;
  onCancel?: () => void;
}

export const CreateSessionPanel: React.FC<CreateSessionPanelProps> = ({
  presetShotId,
  presetShotName,
  lockShot = false,
  onCreated,
  onCancel,
}) => {
  const router = useRouter();
  const { refreshData, showToast } = useApp();

  const [shotOptions, setShotOptions] = useState<ShotOption[]>(() =>
    APPROVED_SHOTS.map((s) => ({ id: s.id, name: s.name }))
  );

  const initialShot = (() => {
    try {
      return resolveApprovedShotInput({
        shotId: presetShotId,
        shotName: presetShotName,
      });
    } catch {
      return APPROVED_SHOTS[0];
    }
  })();

  const [selectedShotId, setSelectedShotId] = useState<number>(initialShot.id);
  const [ballCount, setBallCount] = useState<6 | 12>(6);
  const [sessionDate, setSessionDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      const resolved = resolveApprovedShotInput({
        shotId: presetShotId,
        shotName: presetShotName,
      });
      setSelectedShotId(resolved.id);
    } catch {
      // Keep current selection if no valid preset passed
    }
  }, [presetShotId, presetShotName]);

  useEffect(() => {
    let active = true;
    databaseService
      .getShots()
      .then((liveShots) => {
        if (!active || liveShots.length === 0) return;
        const approved = liveShots
          .map((s) => {
            try {
              const def = resolveApprovedShotInput({
                shotId: Number(s.id),
                shotName: s.name,
              });
              return { id: def.id, name: def.name, description: s.description };
            } catch {
              return null;
            }
          })
          .filter(Boolean) as ShotOption[];
        if (approved.length > 0) {
          setShotOptions(approved);
        }
      })
      .catch(() => {
        // Retain verified 5 approved shots list if /api/shots cannot be reached
      });

    return () => {
      active = false;
    };
  }, []);

  const activeShot =
    shotOptions.find((s) => s.id === selectedShotId) ||
    APPROVED_SHOTS.find((s) => s.id === selectedShotId) ||
    APPROVED_SHOTS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    setError(null);
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const created = await databaseService.createSession({
        shotId: activeShot.id,
        shot: activeShot.name,
        ballCount,
        sessionDate,
      });

      await refreshData();
      showToast(`Practice session #${created.id} created`);

      if (onCreated) {
        onCreated(created.id);
      } else {
        router.push(`/upload/${created.id}`);
      }
    } catch (err: unknown) {
      setError(
        getAuthErrorMessage(
          err,
          'Could not create practice session. Please verify your inputs and try again.'
        )
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card-base border-[#2FA95C]/40 space-y-5" noValidate>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#F2F5F7] flex items-center gap-2">
            <Icons.Calendar size={18} className="text-[#6AEB87]" />
            <span>Create Practice Session</span>
          </h3>
          <p className="text-xs text-[#8FA3B8] mt-0.5">
            Select one of the 5 approved shots and choose 6 or 12 deliveries for AI technique analysis.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs text-[#8FA3B8] hover:text-[#F2F5F7] px-2 py-1"
            aria-label="Close session creator"
          >
            ✕
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Target Shot Selector */}
        <div>
          <label
            className="block text-xs font-semibold text-[#C6D2E0] mb-1.5"
            htmlFor="session-shot-select"
          >
            1. Batting Shot
          </label>
          <select
            id="session-shot-select"
            value={selectedShotId}
            onChange={(e) => setSelectedShotId(Number(e.target.value))}
            disabled={lockShot || isSubmitting}
            className="input-base disabled:opacity-75"
          >
            {shotOptions.map((shot) => (
              <option key={shot.id} value={shot.id}>
                {shot.name}
              </option>
            ))}
          </select>
        </div>

        {/* Session Size Selector (Strictly 6 or 12 balls) */}
        <div>
          <span className="block text-xs font-semibold text-[#C6D2E0] mb-1.5">
            2. Session Size
          </span>
          <div className="grid grid-cols-2 gap-2">
            {ALLOWED_SESSION_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                disabled={isSubmitting}
                onClick={() => setBallCount(size)}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                  ballCount === size
                    ? 'bg-[#6AEB87] text-[#01101E] border-[#6AEB87] shadow-sm'
                    : 'bg-[#08172A] text-[#C6D2E0] border-[rgba(143,163,184,0.18)] hover:border-[#6AEB87]/60'
                }`}
              >
                {size} Balls
              </button>
            ))}
          </div>
        </div>

        {/* Session Date */}
        <div>
          <label
            className="block text-xs font-semibold text-[#C6D2E0] mb-1.5"
            htmlFor="session-date-input"
          >
            3. Practice Date
          </label>
          <input
            id="session-date-input"
            type="date"
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
            disabled={isSubmitting}
            className="input-base"
          />
        </div>
      </div>

      {/* Review Summary */}
      <div className="p-3.5 rounded-xl bg-[#08172A] border border-[rgba(143,163,184,0.18)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="text-[#C6D2E0]">
          <span className="text-[#8FA3B8] uppercase font-bold tracking-wider mr-2">
            Review:
          </span>
          <span className="font-bold text-[#6AEB87]">{activeShot.name}</span>
          {' · '}
          <span className="font-semibold text-[#F2F5F7]">{ballCount} deliveries</span>
          {' · '}
          <span className="font-mono text-[#C6D2E0]">{sessionDate}</span>
        </div>
        <span className="text-[11px] text-[#8FA3B8]">
          Private Player-owned session
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs"
        >
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="btn-outline text-xs py-2 px-4"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary text-xs py-2.5 px-5 shadow-lg shadow-[#6AEB87]/20 disabled:opacity-50"
        >
          {isSubmitting ? 'Creating Session...' : 'Create practice session'}
        </button>
      </div>
    </form>
  );
};
