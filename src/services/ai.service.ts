/**
 * AI Model Service
 * Connects the Next.js application to the Python FastAPI Computer Vision & Biomechanics Pipeline.
 * Handles 5-shot classification, pose estimation, player-scoped analysis listings,
 * and ownership-verified report & artifact retrieval.
 */

import type { AnalysisResult, AnalysisSummary } from '../types';
import {
  API_BASE_URL,
  AuthApiError,
  getAuthHeaders,
  requestAuthJson,
} from './auth.service';
import { selectBestSessionDelivery } from '../utils/cricketInterpretation';

export const AI_BASE_URL = API_BASE_URL;

/**
 * Normalizes media/endpoint URLs to include the FastAPI base URL when paths are relative.
 */
function formatApiUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  return url.startsWith('http') ? url : `${AI_BASE_URL}${url}`;
}

/**
 * Maps a raw FastAPI analysis report payload into the typed frontend AnalysisResult.
 * Never manufactures fake metrics, scores, or shot breakdown rows when fields are absent.
 */
export function mapRawToAnalysisResult(raw: any): AnalysisResult {
  const resolvedId =
    raw.analysis_id !== undefined && raw.analysis_id !== null
      ? String(raw.analysis_id)
      : raw.id !== undefined && raw.id !== null
      ? String(raw.id)
      : '';

  const resolvedScore =
    typeof raw.technique?.score === 'number'
      ? raw.technique.score
      : typeof raw.overallScore === 'number'
      ? raw.overallScore
      : typeof raw.overall_score === 'number'
      ? raw.overall_score
      : null;

  const resolvedMatch =
    typeof raw.technique?.match_percentage === 'number'
      ? raw.technique.match_percentage
      : typeof raw.matchPercentage === 'number'
      ? raw.matchPercentage
      : undefined;

  const resolvedConfidence =
    typeof raw.shot_prediction?.confidence === 'number'
      ? raw.shot_prediction.confidence
      : typeof raw.confidence === 'number'
      ? raw.confidence
      : undefined;

  const resolvedShotDetected =
    raw.shot_prediction?.label ||
    raw.predicted_shot ||
    raw.shotDetected ||
    raw.target_shot_verification?.predicted_shot ||
    raw.targetShotVerification?.predictedShot ||
    'Unknown shot';

  const metrics = Array.isArray(raw.technique?.metrics)
    ? raw.technique.metrics
    : Array.isArray(raw.metrics)
    ? raw.metrics
    : [];

  const coachingFeedback = Array.isArray(raw.coachingFeedback)
    ? raw.coachingFeedback
    : Array.isArray(raw.technique?.strengths)
    ? raw.technique.strengths
    : [];

  const improvementPlan =
    typeof raw.improvementPlan === 'string'
      ? raw.improvementPlan
      : Array.isArray(raw.technique?.recommendations)
      ? raw.technique.recommendations.join(' | ')
      : '';

  const rawShotWise = Array.isArray(raw.shot_wise_results)
    ? raw.shot_wise_results
    : Array.isArray(raw.shotWiseResults)
    ? raw.shotWiseResults
    : [];

  const isSessionPayload =
    raw.session_id !== null && raw.session_id !== undefined;

  let shotWiseResults = rawShotWise.map((row: any) => ({
    shot: String(row.shot || ''),
    targetShot: row.targetShot || row.target_shot || undefined,
    predictedShot: row.predictedShot || row.predicted_shot || undefined,
    matchesTarget:
      typeof row.matchesTarget === 'boolean'
        ? row.matchesTarget
        : typeof row.matches_target === 'boolean'
        ? row.matches_target
        : undefined,
    detected: String(row.detected ?? 'Yes'),
    match: Number(row.match ?? 0),
    score: Number(row.score ?? 0),
    isBest: Boolean(row.isBest ?? row.is_best),
    contact:
      row.contact && typeof row.contact === 'object'
        ? {
            status: row.contact.status || 'not_detected',
            timestamp: row.contact.timestamp ?? null,
            frame_number:
              typeof row.contact.frame_number === 'number' &&
              Number.isInteger(row.contact.frame_number) &&
              row.contact.frame_number >= 0
                ? row.contact.frame_number
                : null,
            confidence: row.contact.confidence ?? null,
            explanation: row.contact.explanation ?? null,
            image_url: formatApiUrl(row.contact.image_url) || null,
            annotated_image_url: formatApiUrl(row.contact.annotated_image_url) || null,
          }
        : undefined,
  }));

  // Enforce strict target-match eligibility on session deliveries
  if (isSessionPayload && shotWiseResults.length > 0) {
    const selection = selectBestSessionDelivery(shotWiseResults, {
      targetShot: raw.target_shot || raw.targetShotVerification?.target_shot,
      analysisStatus: raw.status,
    });
    shotWiseResults = shotWiseResults.map((row) => ({
      ...row,
      isBest: selection.bestDelivery !== null && row === selection.bestDelivery,
    }));
  }

  const rawTsv = raw.target_shot_verification || raw.targetShotVerification;
  const rawTsvMatch = rawTsv
    ? rawTsv.matches_target !== undefined
      ? rawTsv.matches_target
      : rawTsv.matchesTarget
    : undefined;
  const rawTsvPredicted = rawTsv
    ? rawTsv.predicted_shot ??
      rawTsv.predictedShot ??
      raw.predicted_shot ??
      raw.shot_prediction?.label ??
      raw.shotDetected
    : undefined;
  const targetShotVerification = rawTsv
    ? {
        targetShot: String(rawTsv.target_shot || rawTsv.targetShot || raw.target_shot || ''),
        predictedShot:
          typeof rawTsvPredicted === 'string' && rawTsvPredicted.trim().length > 0
            ? rawTsvPredicted.trim()
            : 'Unknown shot',
        matchesTarget: typeof rawTsvMatch === 'boolean' ? rawTsvMatch : undefined,
        confidence:
          rawTsv.confidence !== undefined && rawTsv.confidence !== null
            ? Number(rawTsv.confidence)
            : undefined,
      }
    : undefined;

  return {
    id: resolvedId,
    analysis_id: resolvedId || undefined,
    playerId:
      raw.player_id !== undefined && raw.player_id !== null
        ? String(raw.player_id)
        : undefined,
    sessionId:
      raw.session_id !== undefined ? (raw.session_id as number | null) : undefined,
    bestDeliveryStatus:
      typeof raw.best_delivery_status === 'string'
        ? raw.best_delivery_status
        : typeof raw.bestDeliveryStatus === 'string'
        ? raw.bestDeliveryStatus
        : undefined,
    bestDelivery:
      raw.best_delivery !== undefined
        ? raw.best_delivery
        : raw.bestDelivery !== undefined
        ? raw.bestDelivery
        : undefined,
    scoreLeader:
      raw.score_leader !== undefined
        ? raw.score_leader
        : raw.scoreLeader !== undefined
        ? raw.scoreLeader
        : undefined,
    targetShot: raw.target_shot || undefined,
    predictedShot: raw.predicted_shot || undefined,
    targetShotMatch:
      typeof raw.target_shot_match === 'boolean' ? raw.target_shot_match : undefined,
    targetShotVerification,
    status: raw.status || undefined,
    shotDetected: resolvedShotDetected,
    matchPercentage: resolvedMatch,
    overallScore: resolvedScore,
    confidence: resolvedConfidence,
    metrics,
    coachingFeedback,
    improvementPlan,
    date: typeof raw.date === 'string' ? raw.date : '',
    shotWiseResults,
    contact: raw.contact
      ? {
          status: raw.contact.status || 'not_detected',
          timestamp: raw.contact.timestamp,
          frame_number: raw.contact.frame_number,
          confidence: raw.contact.confidence,
          explanation: raw.contact.explanation,
          image_url: formatApiUrl(raw.contact.image_url),
          annotated_image_url: formatApiUrl(raw.contact.annotated_image_url),
        }
      : undefined,
    annotatedVideoUrl: formatApiUrl(
      raw.annotated_video_url || raw.annotatedVideoUrl || raw.videoMetadata?.annotatedVideoUrl
    ),
    annotated_video_url: formatApiUrl(raw.annotated_video_url),
    landmarksCsvUrl: formatApiUrl(raw.landmarks_csv_url || raw.landmarksCsvUrl),
    disclaimer: raw.disclaimer,
  };
}

export function mapAnalysisSummary(item: any): AnalysisSummary {
  return {
    id: Number(item.id),
    analysisId: String(item.analysis_id ?? item.id),
    playerId: Number(item.player_id),
    sessionId:
      item.session_id !== null && item.session_id !== undefined
        ? Number(item.session_id)
        : null,
    sourceType: item.source_type === 'session' ? 'session' : 'individual',
    targetShot: item.target_shot || '',
    predictedShot: item.predicted_shot ?? null,
    targetShotMatch:
      typeof item.target_shot_match === 'boolean' ? item.target_shot_match : null,
    overallScore:
      item.overall_score !== null && item.overall_score !== undefined
        ? Number(item.overall_score)
        : null,
    status: String(item.status || ''),
    createdAt: item.created_at ?? null,
  };
}

export class AIService {
  /**
   * Check if AI Inference Server is ready and available
   */
  async isModelAvailable(): Promise<boolean> {
    try {
      const res = await fetch(`${AI_BASE_URL}/health`, { method: 'GET' });
      if (!res.ok) return false;
      const data = await res.json();
      return data.status === 'ready' && data.model_available === true;
    } catch {
      return false;
    }
  }

  /**
   * Fetch all AI analyses owned by the currently authenticated Player.
   * Endpoint: GET /api/analyses/me
   */
  async getMyAnalyses(source?: 'individual' | 'session'): Promise<AnalysisSummary[]> {
    const query = source ? `?source=${encodeURIComponent(source)}` : '';
    const data = await requestAuthJson<any[]>(
      `/api/analyses/me${query}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...getAuthHeaders(),
        },
      },
      'Failed to load your AI analyses.'
    );

    if (!Array.isArray(data)) return [];
    return data.map(mapAnalysisSummary);
  }

  /**
   * Run full batting analysis on an uploaded video file.
   */
  async analyzeBattingVideo(
    videoFile: File,
    shotPractised: string = 'straight_drive',
    handedness: string = 'right'
  ): Promise<AnalysisResult> {
    const formData = new FormData();
    formData.append('video', videoFile);
    formData.append('shotPractised', shotPractised);
    formData.append('handedness', handedness);

    const raw = await requestAuthJson<any>(
      '/api/analyze-video',
      {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
        },
        body: formData,
      },
      'AI analysis failed.'
    );

    return mapRawToAnalysisResult(raw);
  }

  /**
   * Retrieve a specific analysis report by its unique analysis_id from FastAPI.
   * Endpoint: GET /api/analysis/{analysis_id}/report
   */
  async getAnalysisById(id: string): Promise<AnalysisResult> {
    if (!id || typeof id !== 'string' || id.trim() === '') {
      throw new AuthApiError('Analysis ID is required.', {
        status: 400,
        kind: 'validation',
      });
    }

    const cleanId = id.trim();
    const raw = await requestAuthJson<any>(
      `/api/analysis/${encodeURIComponent(cleanId)}/report`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...getAuthHeaders(),
        },
      },
      `Analysis report not found for ID: ${cleanId}`
    );

    if (!raw || typeof raw !== 'object') {
      throw new AuthApiError('Malformed analysis data received from AI engine.', {
        status: 500,
        kind: 'server',
      });
    }

    return mapRawToAnalysisResult(raw);
  }

  /**
   * Fetch a protected binary media artifact (annotated video / contact frame)
   * using the authenticated Player's Bearer token and return a browser Blob URL.
   */
  async fetchAuthorizedArtifactBlobUrl(artifactUrl: string): Promise<string | null> {
    if (!artifactUrl) return null;
    try {
      const targetUrl = artifactUrl.startsWith('http')
        ? artifactUrl
        : `${AI_BASE_URL}${artifactUrl}`;

      const res = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          ...getAuthHeaders(),
        },
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        return null;
      }
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  /**
   * Fetch protected MediaPipe pose landmarks CSV with Bearer token authorization.
   */
  async fetchAuthorizedLandmarksCsv(landmarksUrl: string): Promise<string | null> {
    if (!landmarksUrl) return null;
    try {
      const targetUrl = landmarksUrl.startsWith('http')
        ? landmarksUrl
        : `${AI_BASE_URL}${landmarksUrl}`;

      const res = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          ...getAuthHeaders(),
        },
      });
      if (!res.ok) return null;
      const text = await res.text();
      return text && text.trim() ? text : null;
    } catch {
      return null;
    }
  }
}

export const aiService = new AIService();
