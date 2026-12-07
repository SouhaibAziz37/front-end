export type UserRole = 'player';

export interface User {
  id: string;
  name: string;
  email: string;
  username: string;
  role: UserRole;
  emailVerified?: boolean;
  photoUrl?: string;
  dateOfBirth?: string;
  experience?: string | number;
  contactNumber?: string;
  battingType?: string;
}

export interface Shot {
  id: string;
  name: string;
  description: string;
  keyPoints: string[];
}

export type SessionLifecycleStage =
  | 'needs_uploads'
  | 'ready_for_analysis'
  | 'analysing'
  | 'analysis_failed'
  | 'legacy_unavailable'
  | 'analysed';

export interface BallVideoItem {
  id: number;
  sessionId: number;
  ballNumber: number;
  videoPath: string;
  uploadedAt: string;
}

export interface SessionAnalysisSummary {
  overallScore: number | null;
  status: string;
  detectedShotsCount: number;
  strengths: string[];
  improvements: string[];
}

export interface Session {
  id: number;
  userId: string;
  playerName: string;
  shotId?: number;
  shot: string;
  date: string;
  rawDate?: string;
  balls: number;
  uploadedBalls: number;
  status?: 'pending' | 'analysed' | string;
  lifecycleStage?: SessionLifecycleStage | string;
  analysisId?: number | null;
  analysisStatus?: string | null;
  score?: number;
  feedback?: string;
}

export interface SessionDetail extends Session {
  ballVideos: BallVideoItem[];
  analysisReport: SessionAnalysisSummary | null;
}

export interface BallUploadResult {
  status: string;
  message: string;
  sessionId: number;
  ballNumber: number;
  uploadedBalls: number;
  totalBalls: number;
  isReadyForAnalysis: boolean;
}

export interface SessionAnalysisTriggerResult {
  status: string;
  message: string;
  sessionId: number;
  analysisId: number;
  overallScore: number;
  bestShot?: string | null;
}

export interface Metric {
  name: string;
  score: number;
  rawValue?: string;
  idealRange?: string;
  status?: string;
}

export interface ContactMoment {
  status: 'likely_contact' | 'uncertain' | 'not_detected';
  timestamp?: number | null;
  frame_number?: number | null;
  confidence?: number | null;
  explanation?: string | null;
  image_url?: string | null;
  annotated_image_url?: string | null;
}

export interface ShotResultRow {
  shot: string;
  targetShot?: string;
  predictedShot?: string;
  matchesTarget?: boolean;
  detected: string;
  match: number;
  score: number;
  isBest?: boolean;
  contact?: ContactMoment;
}

export interface TargetShotVerification {
  targetShot: string;
  predictedShot: string;
  matchesTarget?: boolean;
  confidence?: number | null;
}

export interface BackendBestDeliveryInfo {
  ball_number: number | null;
  predicted_shot: string | null;
  score: number;
  confidence: number | null;
  match_percent: number;
  matches_target: boolean;
  analysis_dir?: string | null;
}

export interface BackendScoreLeaderInfo {
  ball_number: number | null;
  predicted_shot: string | null;
  score: number;
  confidence: number | null;
  match_percent: number;
  matches_target: boolean;
}

export interface AnalysisResult {
  id: string;
  analysis_id?: string;
  playerId?: string;
  sessionId?: number | null;
  bestDeliveryStatus?: 'matched' | 'no_match' | string;
  bestDelivery?: BackendBestDeliveryInfo | null;
  scoreLeader?: BackendScoreLeaderInfo | null;
  targetShot?: string;
  predictedShot?: string;
  targetShotMatch?: boolean;
  targetShotVerification?: TargetShotVerification;
  status?: string;
  shotDetected: string;
  matchPercentage?: number;
  overallScore: number | null;
  confidence?: number;
  metrics: Metric[];
  coachingFeedback: string[];
  improvementPlan: string;
  date: string;
  shotWiseResults?: ShotResultRow[];
  contact?: ContactMoment;
  annotatedVideoUrl?: string;
  annotated_video_url?: string;
  landmarksCsvUrl?: string;
  disclaimer?: string;
}

export interface HistoryItem {
  id: number;
  type: 'session' | 'individual';
  date: string;
  shotName: string;
  balls: number;
  score: number | null;
  resultUrl: string | null;
}

export interface ShotProgressItem {
  name: string;
  firstScore: number;
  latestScore: number;
  gain: number;
}

export interface BiomechanicalMetric {
  name: string;
  score: number;
}

export interface ProgressData {
  shotProgress: ShotProgressItem[];
  biomechanicalMetrics: BiomechanicalMetric[];
}

export interface AnalysisSummary {
  id: number;
  analysisId: string;
  playerId: number;
  sessionId: number | null;
  sourceType: 'individual' | 'session';
  targetShot: string;
  predictedShot: string | null;
  targetShotMatch: boolean | null;
  overallScore: number | null;
  status: string;
  createdAt: string | null;
}

export interface ServiceError {
  service: 'database' | 'ai';
  message: string;
  code?: string;
}
