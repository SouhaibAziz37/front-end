/**
 * Validation rules and constants for Player-owned Practice Sessions and delivery uploads.
 * Aligned strictly with ai-engine/api/routers/sessions.py.
 */

import { AuthApiError } from '../services/auth.service';

export interface ApprovedShotDef {
  id: number;
  slug: string;
  name: string;
}

export const APPROVED_SHOTS: readonly ApprovedShotDef[] = [
  { id: 1, slug: 'cover-drive', name: 'Cover Drive' },
  { id: 2, slug: 'straight-drive', name: 'Straight Drive' },
  { id: 3, slug: 'pull-shot', name: 'Pull Shot' },
  { id: 5, slug: 'sweep', name: 'Sweep' },
  { id: 6, slug: 'forward-defence', name: 'Forward Defence' },
] as const;

const SHOT_ALIAS_TO_DEF: Record<string, ApprovedShotDef> = {
  cover: APPROVED_SHOTS[0],
  'cover drive': APPROVED_SHOTS[0],
  'cover-drive': APPROVED_SHOTS[0],
  straight: APPROVED_SHOTS[1],
  'straight drive': APPROVED_SHOTS[1],
  'straight-drive': APPROVED_SHOTS[1],
  pull: APPROVED_SHOTS[2],
  'pull shot': APPROVED_SHOTS[2],
  'pull-shot': APPROVED_SHOTS[2],
  sweep: APPROVED_SHOTS[3],
  'sweep shot': APPROVED_SHOTS[3],
  'sweep-shot': APPROVED_SHOTS[3],
  defense: APPROVED_SHOTS[4],
  defence: APPROVED_SHOTS[4],
  defensive: APPROVED_SHOTS[4],
  'defensive shot': APPROVED_SHOTS[4],
  'forward defense': APPROVED_SHOTS[4],
  'forward defence': APPROVED_SHOTS[4],
  'forward-defence': APPROVED_SHOTS[4],
  block: APPROVED_SHOTS[4],
};

export const ALLOWED_SESSION_SIZES = [6, 12] as const;
export const MAX_SESSION_VIDEO_MB = 100;
export const MAX_SESSION_VIDEO_BYTES = MAX_SESSION_VIDEO_MB * 1024 * 1024;
export const ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.avi', '.mov', '.mkv', '.webm'] as const;
export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/avi',
  'video/msvideo',
  'video/webm',
  'video/x-matroska',
  'application/octet-stream',
]);

export function resolveApprovedShotInput(input: {
  shotId?: number | string | null;
  shotName?: string | null;
}): ApprovedShotDef {
  if (input.shotId !== undefined && input.shotId !== null && String(input.shotId).trim() !== '') {
    const numericId = Number(input.shotId);
    if (numericId === 4) {
      throw new AuthApiError('Cut Shot (ID 4) is excluded from Batting Craft.', {
        status: 400,
        kind: 'validation',
      });
    }
    const foundById = APPROVED_SHOTS.find((s) => s.id === numericId);
    if (foundById) return foundById;
  }

  if (input.shotName && input.shotName.trim()) {
    const clean = input.shotName
      .trim()
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ');
    if (clean.includes('cut')) {
      throw new AuthApiError('Cut Shot is excluded from Batting Craft.', {
        status: 400,
        kind: 'validation',
      });
    }
    const found =
      SHOT_ALIAS_TO_DEF[clean] ||
      SHOT_ALIAS_TO_DEF[input.shotName.trim().toLowerCase()];
    if (found) return found;
  }

  throw new AuthApiError(
    'Invalid batting shot. Please choose Cover Drive, Straight Drive, Pull Shot, Sweep, or Forward Defence.',
    { status: 400, kind: 'validation' }
  );
}

export function validateSessionCreationInput(input: {
  shotId?: number | string | null;
  shot?: string | null;
  ballCount: number;
  sessionDate?: string | null;
}): {
  shotId: number;
  shot: string;
  ballCount: 6 | 12;
  sessionDate: string;
} {
  const approvedShot = resolveApprovedShotInput({
    shotId: input.shotId,
    shotName: input.shot,
  });

  const balls = Number(input.ballCount);
  if (balls !== 6 && balls !== 12) {
    throw new AuthApiError('Session size must be strictly 6 balls or 12 balls.', {
      status: 400,
      kind: 'validation',
    });
  }

  let dateStr = (input.sessionDate || '').trim();
  if (!dateStr) {
    dateStr = new Date().toISOString().slice(0, 10);
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || isNaN(Date.parse(dateStr))) {
    throw new AuthApiError('Please select a valid practice session date (YYYY-MM-DD).', {
      status: 400,
      kind: 'validation',
    });
  }

  return {
    shotId: approvedShot.id,
    shot: approvedShot.name,
    ballCount: balls as 6 | 12,
    sessionDate: dateStr,
  };
}

export function validateSessionVideoFile(file: {
  name?: string;
  size: number;
  type?: string;
}): void {
  const filename = (file.name || '').trim();
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : '';

  if (!ext || !ALLOWED_VIDEO_EXTENSIONS.includes(ext as (typeof ALLOWED_VIDEO_EXTENSIONS)[number])) {
    throw new AuthApiError(
      `Unsupported video format (${ext || 'unknown'}). Allowed formats: ${ALLOWED_VIDEO_EXTENSIONS.join(', ')}.`,
      { status: 400, kind: 'validation' }
    );
  }

  if (file.type && file.type.trim()) {
    const cleanMime = file.type.toLowerCase().split(';')[0].trim();
    if (!ALLOWED_VIDEO_MIME_TYPES.has(cleanMime)) {
      throw new AuthApiError(
        `Unsupported video content type (${cleanMime}). Please upload an MP4, MOV, AVI, MKV, or WebM clip.`,
        { status: 400, kind: 'validation' }
      );
    }
  }

  if (!file.size || file.size <= 0) {
    throw new AuthApiError('Selected video file is empty (0 bytes).', {
      status: 400,
      kind: 'validation',
    });
  }

  if (file.size > MAX_SESSION_VIDEO_BYTES) {
    throw new AuthApiError(
      `Video file exceeds the backend limit of ${MAX_SESSION_VIDEO_MB} MB.`,
      { status: 400, kind: 'validation' }
    );
  }
}
