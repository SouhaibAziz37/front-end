'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type {
  User,
  UserRole,
  Session,
  AnalysisSummary,
  AnalysisResult,
} from '../types';
import {
  authService,
  clearLegacyAnalysisStorage,
  getAuthErrorMessage,
} from '../services/auth.service';
import { databaseService } from '../services/database.service';
import { aiService } from '../services/ai.service';
import { AlertModal } from '../components/ui/AlertModal';
import { Toast } from '../components/ui/Toast';

interface AlertState {
  isOpen: boolean;
  title: string;
  message?: string;
  service?: 'database' | 'ai';
  onPreviewAction?: () => void;
}

interface AppContextType {
  user: User | null;
  role: UserRole;
  authLoading: boolean;
  sessions: Session[];
  analyses: AnalysisSummary[];
  latestAnalysisReport: AnalysisResult | null;
  dataLoading: boolean;
  dataError: string | null;
  historySegment: 'Sessions' | 'Individual';
  setHistorySegment: (segment: 'Sessions' | 'Individual') => void;
  // Alerts and Toasts
  showAlert: (
    title: string,
    message?: string,
    service?: 'database' | 'ai',
    onPreviewAction?: () => void
  ) => void;
  closeAlert: () => void;
  showToast: (message: string) => void;
  // Flow actions
  loginAs: (authenticatedUser: User) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: (sessionId: number) => Promise<Session | null>;
  updateUserProfile: (data: Partial<User>) => void;
  refreshData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const role: UserRole = 'player';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([]);
  const [latestAnalysisReport, setLatestAnalysisReport] = useState<AnalysisResult | null>(null);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [historySegment, setHistorySegment] = useState<'Sessions' | 'Individual'>('Sessions');

  // Monotonic sequence counter prevents out-of-order async responses from overwriting a switched account
  const activeGenerationRef = useRef<number>(0);

  const [alertState, setAlertState] = useState<AlertState>({
    isOpen: false,
    title: '',
  });

  const [toastState, setToastState] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: '',
  });

  const showAlert = (
    title: string,
    message?: string,
    service?: 'database' | 'ai',
    onPreviewAction?: () => void
  ) => {
    setAlertState({
      isOpen: true,
      title,
      message,
      service,
      onPreviewAction,
    });
  };

  const closeAlert = () => {
    setAlertState((prev) => ({ ...prev, isOpen: false }));
  };

  const showToast = (message: string) => {
    setToastState({ visible: true, message });
    setTimeout(() => {
      setToastState((prev) => ({ ...prev, visible: false }));
    }, 2800);
  };

  const resetPlayerDataState = useCallback(() => {
    setSessions([]);
    setAnalyses([]);
    setLatestAnalysisReport(null);
    setDataError(null);
    setDataLoading(false);
    clearLegacyAnalysisStorage();
  }, []);

  const loadPlayerData = useCallback(
    async (targetUser: User, generation: number) => {
      setDataLoading(true);
      setDataError(null);

      const [sessionsRes, analysesRes] = await Promise.allSettled([
        databaseService.getSessions(),
        aiService.getMyAnalyses(),
      ]);

      if (activeGenerationRef.current !== generation) return;

      const errors: string[] = [];

      if (sessionsRes.status === 'fulfilled') {
        setSessions(sessionsRes.value);
      } else {
        setSessions([]);
        errors.push(getAuthErrorMessage(sessionsRes.reason, 'Failed to load sessions.'));
      }

      if (analysesRes.status === 'fulfilled') {
        const fetchedAnalyses = analysesRes.value;
        setAnalyses(fetchedAnalyses);

        const latestDone = fetchedAnalyses.find((a) => a.status === 'done');
        if (latestDone) {
          try {
            const report = await aiService.getAnalysisById(latestDone.analysisId);
            if (activeGenerationRef.current !== generation) return;

            if (!report.playerId || String(report.playerId) === String(targetUser.id)) {
              setLatestAnalysisReport(report);
            } else {
              setLatestAnalysisReport(null);
            }
          } catch {
            if (activeGenerationRef.current !== generation) return;
            setLatestAnalysisReport(null);
          }
        } else {
          setLatestAnalysisReport(null);
        }
      } else {
        setAnalyses([]);
        setLatestAnalysisReport(null);
        errors.push(getAuthErrorMessage(analysesRes.reason, 'Failed to load analyses.'));
      }

      setDataError(errors.length > 0 ? errors[0] : null);
      setDataLoading(false);
    },
    []
  );

  const refreshData = useCallback(async () => {
    const generation = ++activeGenerationRef.current;
    try {
      const currentUser = await authService.getCurrentUser();
      if (activeGenerationRef.current !== generation) return;

      if (!currentUser) {
        authService.clearToken();
        setUser(null);
        resetPlayerDataState();
        return;
      }

      setUser(currentUser);
      await loadPlayerData(currentUser, generation);
    } catch (err: unknown) {
      if (activeGenerationRef.current !== generation) return;
      setDataError(getAuthErrorMessage(err, 'Unable to refresh Player data.'));
      setDataLoading(false);
    }
  }, [loadPlayerData, resetPlayerDataState]);

  // Restore authenticated player session on mount
  useEffect(() => {
    let mounted = true;
    const generation = ++activeGenerationRef.current;

    const restoreSession = async () => {
      clearLegacyAnalysisStorage();
      const token = authService.getToken();
      if (!token) {
        if (mounted) {
          setUser(null);
          resetPlayerDataState();
          setAuthLoading(false);
        }
        return;
      }

      try {
        const currentUser = await authService.getCurrentUser();
        if (!mounted || activeGenerationRef.current !== generation) return;

        if (currentUser) {
          setUser(currentUser);
          await loadPlayerData(currentUser, generation);
        } else {
          authService.clearToken();
          setUser(null);
          resetPlayerDataState();
        }
      } catch {
        if (mounted && activeGenerationRef.current === generation) {
          authService.clearToken();
          setUser(null);
          resetPlayerDataState();
        }
      } finally {
        if (mounted) {
          setAuthLoading(false);
        }
      }
    };

    restoreSession();
    return () => {
      mounted = false;
    };
  }, [loadPlayerData, resetPlayerDataState]);

  const loginAs = async (authenticatedUser: User) => {
    const generation = ++activeGenerationRef.current;
    const normalizedUser: User = { ...authenticatedUser, role: 'player' };
    resetPlayerDataState();
    setUser(normalizedUser);
    await loadPlayerData(normalizedUser, generation);
  };

  const logout = async (): Promise<void> => {
    activeGenerationRef.current += 1;
    const logoutRequest = authService.logout();
    setUser(null);
    setHistorySegment('Sessions');
    resetPlayerDataState();
    setAuthLoading(false);
    await logoutRequest;
  };

  const refreshSession = async (sessionId: number): Promise<Session | null> => {
    try {
      const updated = await databaseService.getSessionById(sessionId);
      setSessions((prev) =>
        prev.some((s) => s.id === sessionId)
          ? prev.map((s) => (s.id === sessionId ? updated : s))
          : [...prev, updated]
      );
      return updated;
    } catch {
      return null;
    }
  };

  const updateUserProfile = (data: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...data, role: 'player' } : prev));
  };

  return (
    <AppContext.Provider
      value={{
        user,
        role,
        authLoading,
        sessions,
        analyses,
        latestAnalysisReport,
        dataLoading,
        dataError,
        historySegment,
        setHistorySegment,
        showAlert,
        closeAlert,
        showToast,
        loginAs,
        logout,
        refreshSession,
        updateUserProfile,
        refreshData,
      }}
    >
      {children}
      <AlertModal
        isOpen={alertState.isOpen}
        title={alertState.title}
        message={alertState.message}
        service={alertState.service}
        onClose={closeAlert}
        onPreviewAction={alertState.onPreviewAction}
      />
      <Toast message={toastState.message} visible={toastState.visible} />
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
