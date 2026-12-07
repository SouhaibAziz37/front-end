/**
 * Database Service
 * Connects the Next.js frontend to the FastAPI Player-only backend endpoints:
 * - User Profile & Password (/api/users/me, /api/users/me/change-password)
 * - Player History & Progress (/api/users/me/history, /api/users/me/progress)
 * - Shot Library (/api/shots, /api/shots/{id})
 * - Practice Sessions (/api/sessions, /api/sessions/{id}, /api/sessions/{id}/balls/{num}, /api/sessions/{id}/analyze, /api/sessions/{id}/analysis-report)
 */

import type {
  User,
  Session,
  SessionDetail,
  Shot,
  AnalysisResult,
  HistoryItem,
  ProgressData,
  BallUploadResult,
  SessionAnalysisTriggerResult,
} from '../types';
import {
  API_BASE_URL,
  AuthApiError,
  getAuthHeaders,
  mapBackendUser,
  requestAuthJson,
} from './auth.service';
import { mapRawToAnalysisResult } from './ai.service';
import {
  validateSessionCreationInput,
  validateSessionVideoFile,
} from '../utils/sessionValidation';

/**
 * Format session date to a clean human-readable string (e.g. "25 Nov")
 */
function formatSessionDate(dateVal?: string | Date | null): string {
  if (!dateVal) return '';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  } catch {
    return String(dateVal);
  }
}

/**
 * Maps TrainingSessionResponse into frontend Session interface without inventing defaults.
 */
export function mapBackendSession(s: any): Session {
  return {
    id: Number(s.id),
    userId: s.player_username || s.userId || '',
    playerName: s.player_name || s.playerName || 'Player',
    shotId: s.shot_id !== undefined && s.shot_id !== null ? Number(s.shot_id) : undefined,
    shot: s.shot_name || s.shot || 'Practice Shot',
    date: formatSessionDate(s.session_date),
    rawDate: s.session_date ? String(s.session_date) : undefined,
    balls: Number(s.ball_count ?? s.balls ?? 0),
    uploadedBalls: Number(s.uploaded_balls ?? s.uploadedBalls ?? 0),
    status: s.status || undefined,
    lifecycleStage: s.lifecycle_stage || s.lifecycleStage || undefined,
    analysisId: s.analysis_id !== undefined ? s.analysis_id : null,
    analysisStatus: s.analysis_status || null,
    score:
      s.overall_score !== null && s.overall_score !== undefined
        ? Number(s.overall_score)
        : undefined,
    feedback: s.feedback || undefined,
  };
}

/**
 * Maps SessionDetailResponse into frontend SessionDetail interface.
 */
export function mapBackendSessionDetail(s: any): SessionDetail {
  const base = mapBackendSession(s);
  const ballVideos = Array.isArray(s.ball_videos)
    ? s.ball_videos.map((bv: any) => ({
        id: Number(bv.id),
        sessionId: Number(bv.session_id),
        ballNumber: Number(bv.ball_number),
        videoPath: String(bv.video_path || ''),
        uploadedAt: bv.uploaded_at ? String(bv.uploaded_at) : '',
      }))
    : [];

  const analysisReport = s.analysis_report
    ? {
        overallScore:
          s.analysis_report.overall_score !== null &&
          s.analysis_report.overall_score !== undefined
            ? Number(s.analysis_report.overall_score)
            : null,
        status: String(s.analysis_report.status || ''),
        detectedShotsCount: Number(s.analysis_report.detected_shots_count ?? 0),
        strengths: Array.isArray(s.analysis_report.strengths)
          ? s.analysis_report.strengths.map(String)
          : [],
        improvements: Array.isArray(s.analysis_report.improvements)
          ? s.analysis_report.improvements.map(String)
          : [],
      }
    : null;

  return {
    ...base,
    ballVideos,
    analysisReport,
  };
}

export class DatabaseService {
  /**
   * Check if database / backend connection is alive
   */
  async isConnected(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/health`, { method: 'GET' });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * Fetch current authenticated user's profile
   */
  async getUserProfile(): Promise<User> {
    const data = await requestAuthJson<any>(
      '/api/users/me',
      {
        method: 'GET',
        headers: {
          ...getAuthHeaders(),
        },
      },
      'Failed to fetch user profile.'
    );
    return mapBackendUser(data);
  }

  /**
   * Update authenticated Player profile (/api/users/me)
   */
  async updateUserProfile(_userId: string, data: Partial<User>): Promise<User> {
    const payload: Record<string, any> = {};

    if (data.name !== undefined && data.name.trim()) {
      payload.full_name = data.name.trim();
    }
    if (data.email !== undefined && data.email.trim()) {
      payload.email = data.email.trim().toLowerCase();
    }
    if (data.dateOfBirth !== undefined && data.dateOfBirth !== '') {
      payload.date_of_birth = data.dateOfBirth;
    }
    if (data.contactNumber !== undefined) {
      payload.contact_number = data.contactNumber.trim();
    }
    if (data.battingType !== undefined && data.battingType.trim()) {
      payload.batting_type = data.battingType.toLowerCase().includes('left')
        ? 'Left-hand'
        : 'Right-hand';
    }
    if (data.experience !== undefined && data.experience !== '') {
      const parsedExp = Number(data.experience);
      if (!isNaN(parsedExp)) {
        payload.experience_years = parsedExp;
      }
    }

    const resData = await requestAuthJson<any>(
      '/api/users/me',
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      },
      'Failed to update profile.'
    );
    return mapBackendUser(resData);
  }

  /**
   * Update authenticated Player password
   */
  async updatePassword(
    _userId: string,
    currentPass: string,
    newPass: string
  ): Promise<boolean> {
    await requestAuthJson(
      '/api/users/me/change-password',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          current_password: currentPass,
          new_password: newPass,
        }),
      },
      'Failed to change password.'
    );
    return true;
  }

  /**
   * Create a new Player-owned private practice session (POST /api/sessions).
   * Ownership is derived strictly by the backend from the Bearer token.
   */
  async createSession(input: {
    shotId?: number | string | null;
    shot?: string | null;
    ballCount: number;
    sessionDate?: string | null;
  }): Promise<Session> {
    const validated = validateSessionCreationInput(input);

    const data = await requestAuthJson<any>(
      '/api/sessions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          shot_id: validated.shotId,
          shot: validated.shot,
          ball_count: validated.ballCount,
          session_date: validated.sessionDate,
        }),
      },
      'Failed to create practice session.'
    );

    return mapBackendSession(data);
  }

  /**
   * Fetch training sessions owned by the authenticated Player (GET /api/sessions)
   */
  async getSessions(
    _userId?: string,
    _role?: 'player',
    statusFilter?: 'pending' | 'analysed'
  ): Promise<Session[]> {
    const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
    const data = await requestAuthJson<any[]>(
      `/api/sessions${query}`,
      {
        method: 'GET',
        headers: {
          ...getAuthHeaders(),
        },
      },
      'Failed to fetch training sessions.'
    );

    if (!Array.isArray(data)) return [];
    return data.map(mapBackendSession);
  }

  /**
   * Fetch full session detail including uploaded ball_videos (GET /api/sessions/{id})
   */
  async getSessionDetail(sessionId: number): Promise<SessionDetail> {
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AuthApiError('Invalid practice session identifier.', {
        status: 400,
        kind: 'validation',
      });
    }

    const data = await requestAuthJson<any>(
      `/api/sessions/${sessionId}`,
      {
        method: 'GET',
        headers: {
          ...getAuthHeaders(),
        },
      },
      `Failed to fetch session #${sessionId}.`
    );
    return mapBackendSessionDetail(data);
  }

  /**
   * Backward-compatible alias returning SessionDetail (which extends Session)
   */
  async getSessionById(sessionId: number): Promise<SessionDetail> {
    return this.getSessionDetail(sessionId);
  }

  /**
   * Cancel/delete an empty unanalysed practice session (DELETE /api/sessions/{id})
   */
  async cancelSession(sessionId: number): Promise<{
    status: string;
    message: string;
    sessionId: number;
  }> {
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AuthApiError('Invalid practice session identifier.', {
        status: 400,
        kind: 'validation',
      });
    }

    const data = await requestAuthJson<any>(
      `/api/sessions/${sessionId}`,
      {
        method: 'DELETE',
        headers: {
          ...getAuthHeaders(),
        },
      },
      `Failed to cancel session #${sessionId}.`
    );

    return {
      status: String(data.status || 'success'),
      message: String(data.message || 'Session cancelled.'),
      sessionId: Number(data.session_id ?? sessionId),
    };
  }

  /**
   * Upload a delivery video for a specific ball slot (POST /api/sessions/{id}/balls/{ballNumber})
   */
  async uploadBallVideo(
    sessionId: number,
    ballNumber: number,
    videoFile: File
  ): Promise<BallUploadResult> {
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AuthApiError('Invalid practice session identifier.', {
        status: 400,
        kind: 'validation',
      });
    }
    if (!Number.isInteger(ballNumber) || ballNumber < 1 || ballNumber > 12) {
      throw new AuthApiError('Ball number must be between 1 and 12.', {
        status: 400,
        kind: 'validation',
      });
    }

    validateSessionVideoFile(videoFile);

    const formData = new FormData();
    formData.append('video', videoFile);

    const data = await requestAuthJson<any>(
      `/api/sessions/${sessionId}/balls/${ballNumber}`,
      {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
        },
        body: formData,
      },
      `Failed to upload delivery #${ballNumber}.`
    );

    return {
      status: String(data.status || 'success'),
      message: String(data.message || `Ball ${ballNumber} video uploaded successfully`),
      sessionId: Number(data.session_id ?? sessionId),
      ballNumber: Number(data.ball_number ?? ballNumber),
      uploadedBalls: Number(data.uploaded_balls ?? 0),
      totalBalls: Number(data.total_balls ?? 0),
      isReadyForAnalysis: Boolean(data.is_ready_for_analysis),
    };
  }

  /**
   * Trigger end-to-end AI analysis for a completed session (POST /api/sessions/{id}/analyze)
   */
  async analyzeSession(sessionId: number): Promise<SessionAnalysisTriggerResult> {
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AuthApiError('Invalid practice session identifier.', {
        status: 400,
        kind: 'validation',
      });
    }

    const data = await requestAuthJson<any>(
      `/api/sessions/${sessionId}/analyze`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      },
      'Session AI analysis failed.'
    );

    return {
      status: String(data.status || 'success'),
      message: String(data.message || 'Session AI video analysis completed successfully'),
      sessionId: Number(data.session_id ?? sessionId),
      analysisId: Number(data.analysis_id),
      overallScore: Number(data.overall_score),
      bestShot: data.best_shot ?? null,
    };
  }

  /**
   * Retrieve the complete AI biomechanical scorecard and analysis report for a session
   */
  async getSessionAnalysisReport(sessionId: number): Promise<AnalysisResult> {
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AuthApiError('Invalid practice session identifier.', {
        status: 400,
        kind: 'validation',
      });
    }

    const data = await requestAuthJson<any>(
      `/api/sessions/${sessionId}/analysis-report`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...getAuthHeaders(),
        },
      },
      `Failed to load analysis report for session #${sessionId}.`
    );
    return mapRawToAnalysisResult(data);
  }

  /**
   * Fetch list of supported cricket shots (strictly excludes Cut Shot ID 4)
   */
  async getShots(): Promise<Shot[]> {
    const data = await requestAuthJson<any[]>(
      '/api/shots',
      { method: 'GET' },
      'Failed to load shot library.'
    );

    if (!Array.isArray(data)) return [];
    return data
      .filter((s: any) => s.id !== 4 && !s.name?.toLowerCase().includes('cut'))
      .map((s: any) => ({
        id: String(s.id),
        name: s.name,
        description: s.description || '',
        keyPoints:
          s.keyPoints || (s.tips ? s.tips.map((t: any) => t.tip_text) : []),
      }));
  }

  /**
   * Fetch shot details by integer ID or slug (Cut Shot returns 404)
   */
  async getShotById(id: string): Promise<Shot> {
    const cleanId = id.trim().toLowerCase();
    if (cleanId === '4' || cleanId.includes('cut')) {
      throw new AuthApiError('Shot not found', { status: 404, kind: 'auth' });
    }

    const data = await requestAuthJson<any>(
      `/api/shots/${encodeURIComponent(cleanId)}`,
      { method: 'GET' },
      'Shot not found'
    );

    return {
      id: String(data.id),
      name: data.name,
      description: data.description || '',
      keyPoints:
        data.keyPoints || (data.tips ? data.tips.map((t: any) => t.tip_text) : []),
    };
  }

  /**
   * Fetch authenticated Player's completed session & individual history
   * Endpoint: GET /api/users/me/history
   */
  async getHistory(
    filter?: 'Sessions' | 'Individual' | 'All'
  ): Promise<HistoryItem[]> {
    const query =
      filter === 'Sessions'
        ? '?type=session'
        : filter === 'Individual'
        ? '?type=individual'
        : '';

    const data = await requestAuthJson<any[]>(
      `/api/users/me/history${query}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...getAuthHeaders(),
        },
      },
      'Failed to load practice history.'
    );

    if (!Array.isArray(data)) return [];
    return data.map((item: any): HistoryItem => ({
      id: Number(item.id),
      type: item.type === 'session' ? 'session' : 'individual',
      date: item.date || '',
      shotName: item.shot_name || '',
      balls: Number(item.balls ?? (item.type === 'session' ? 0 : 1)),
      score:
        item.score !== null && item.score !== undefined
          ? Number(item.score)
          : null,
      resultUrl: item.result_url || null,
    }));
  }

  /**
   * Fetch authenticated Player's per-shot progression & biomechanical metric averages
   * Endpoint: GET /api/users/me/progress
   */
  async getProgress(): Promise<ProgressData> {
    const data = await requestAuthJson<any>(
      '/api/users/me/progress',
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...getAuthHeaders(),
        },
      },
      'Failed to load batting progress.'
    );

    return {
      shotProgress: Array.isArray(data?.shot_progress)
        ? data.shot_progress.map((item: any) => ({
            name: String(item.name || ''),
            firstScore: Number(item.first_score ?? 0),
            latestScore: Number(item.latest_score ?? 0),
            gain: Number(item.gain ?? 0),
          }))
        : [],
      biomechanicalMetrics: Array.isArray(data?.biomechanical_metrics)
        ? data.biomechanical_metrics.map((m: any) => ({
            name: String(m.name || ''),
            score: Number(m.score ?? 0),
          }))
        : [],
    };
  }
}

export const databaseService = new DatabaseService();
