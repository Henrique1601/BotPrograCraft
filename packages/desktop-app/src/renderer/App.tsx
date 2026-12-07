import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_USER_PREFERENCES,
  MAX_HUD_OPACITY,
  MIN_HUD_OPACITY,
  TUTOR_MODES,
  TUTOR_MODE_INFO,
  type AiProviderType,
  type HudTheme,
  type IdeContextPayload,
  type LiveSessionStatus,
  type ScreenFrame,
  type ShortcutConfig,
  type TutorMode,
  type UserPreferences,
} from '@botprogracraft/shared';
import type {
  ChallengeDifficulty,
  ExerciseCheckResult,
  ExerciseFeedback,
  ExerciseLanguage,
  GeneratedLogicChallenge,
  OllamaHealthResult,
} from '@botprogracraft/ai-core';
import type { TranscriptEntry } from '../main/ipcTypes';
import type {
  CaptureSourceSummary,
  McpStatusInfo,
  ProgressStats,
  RecentAttempt,
  RecurringError,
  ScreenFramePreview,
} from './global';
import { useAudioCapture } from './hooks/useAudioCapture';
import { useAudioPlayback } from './hooks/useAudioPlayback';
import { useWebSpeech } from './hooks/useWebSpeech';
import {
  BotMascot,
  type MascotMood,
  type MascotStyle,
} from './components/BotMascot';
import { getDesktopBridge } from './fallbackBridge';

type HudTab = 'chat' | 'challenge' | 'progress' | 'config';

const HUD_THEME_OPTIONS: Array<{ id: HudTheme; label: string }> = [
  { id: 'cyan', label: 'Cyan' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'cyberpunk', label: 'Cyberpunk' },
];

const MASCOT_STYLE_STORAGE_KEY = 'botprogracraft.mascotStyle';
const MASCOT_STYLE_OPTIONS: Array<{ id: MascotStyle; label: string }> = [
  { id: 'robot', label: 'Robozinho' },
  { id: 'pixel', label: 'Pixel Art' },
  { id: 'orb', label: 'Orbe IA' },
];

function readStoredMascotStyle(): MascotStyle {
  try {
    const raw = window.localStorage.getItem(MASCOT_STYLE_STORAGE_KEY);
    if (raw === 'robot' || raw === 'pixel' || raw === 'orb') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return 'robot';
}

function VoiceWave({
  active,
  label,
}: {
  active: boolean;
  label?: string;
}): React.ReactElement {
  return (
    <span
      className={`voice-wave ${active ? 'voice-wave--active' : ''}`}
      aria-label={label}
      aria-hidden={!label}
    >
      <span className="voice-wave-bar" />
      <span className="voice-wave-bar" />
      <span className="voice-wave-bar" />
      <span className="voice-wave-bar" />
    </span>
  );
}

function MicIcon(): React.ReactElement {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

function ScreenIcon(): React.ReactElement {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="14" x="2" y="3" rx="2" />
      <line x1="8" x2="16" y1="21" y2="21" />
      <line x1="12" x2="12" y1="17" y2="21" />
    </svg>
  );
}

function VolumeIcon({ muted }: { muted: boolean }): React.ReactElement {
  if (muted) {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
        <line x1="22" x2="16" y1="9" y2="15" />
        <line x1="16" x2="22" y1="9" y2="15" />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function SyncIcon(): React.ReactElement {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

function CompactToggleIcon({ compact }: { compact: boolean }): React.ReactElement {
  if (compact) {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="15 3 21 3 21 9" />
        <polyline points="9 21 3 21 3 15" />
        <line x1="21" x2="14" y1="3" y2="10" />
        <line x1="3" x2="10" y1="21" y2="14" />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" x2="21" y1="10" y2="3" />
      <line x1="3" x2="10" y1="21" y2="14" />
    </svg>
  );
}

function formatAttemptDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function App(): React.ReactElement {
  const [ideConnected, setIdeConnected] = useState(false);
  const [ideContext, setIdeContext] = useState<IdeContextPayload | null>(null);
  const [liveStatus, setLiveStatus] =
    useState<LiveSessionStatus>('disconnected');
  const [statusMessage, setStatusMessage] = useState<string | undefined>();
  const [tutorMode, setTutorMode] = useState<TutorMode>('socratic');
  const [screenShareEnabled, setScreenShareEnabled] = useState(false);
  const [latestFrame, setLatestFrame] = useState<ScreenFrame | null>(null);
  const [apiKeyConfigured, setApiKeyConfigured] = useState(true);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [inputText, setInputText] = useState('');

  // Compact HUD mascot & active tab state
  const [isCompact, setIsCompact] = useState(false);
  const [activeTab, setActiveTab] = useState<HudTab>('chat');
  const [mascotStyle, setMascotStyle] = useState<MascotStyle>(readStoredMascotStyle);
  const [isCelebrating, setIsCelebrating] = useState(false);

  // SQLite progress state
  const [progressStats, setProgressStats] = useState<ProgressStats | null>(null);
  const [recentAttempts, setRecentAttempts] = useState<RecentAttempt[]>([]);
  const [recurringErrors, setRecurringErrors] = useState<RecurringError[]>([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressAvailable, setProgressAvailable] = useState(true);
  const [progressError, setProgressError] = useState<string | null>(null);

  // Screen source selector & privacy preview state
  const [captureSources, setCaptureSources] = useState<CaptureSourceSummary[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [framePreview, setFramePreview] = useState<ScreenFramePreview | null>(null);

  // Logic Challenge tab state
  const [challengeDifficulty, setChallengeDifficulty] =
    useState<ChallengeDifficulty>('medium');
  const [challengeTopic, setChallengeTopic] = useState('');
  const [activeChallenge, setActiveChallenge] =
    useState<GeneratedLogicChallenge | null>(null);
  const [solutionCode, setSolutionCode] = useState('');
  const [challengeFeedback, setChallengeFeedback] =
    useState<ExerciseFeedback | null>(null);
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [evaluatingLoading, setEvaluatingLoading] = useState(false);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [exerciseResult, setExerciseResult] =
    useState<ExerciseCheckResult | null>(null);
  const [exerciseRunning, setExerciseRunning] = useState(false);

  // MCP installer & report export feedback
  const [mcpStatusMsg, setMcpStatusMsg] = useState<string | null>(null);
  const [reportStatusMsg, setReportStatusMsg] = useState<string | null>(null);

  // User preferences (theme, opacity, shortcuts, auto-start)
  const [preferences, setPreferences] = useState<UserPreferences>(
    DEFAULT_USER_PREFERENCES,
  );
  const [shortcutDraft, setShortcutDraft] = useState<ShortcutConfig>(
    DEFAULT_USER_PREFERENCES.shortcuts,
  );
  const [shortcutWarning, setShortcutWarning] = useState<string | null>(null);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);
  const [savingShortcuts, setSavingShortcuts] = useState(false);

  // AI Provider (Antigravity MCP vs Gemini Live vs Ollama Local)
  const [aiProvider, setAiProvider] =
    useState<AiProviderType>('antigravity-mcp');
  const [ollamaHealth, setOllamaHealth] = useState<OllamaHealthResult | null>(
    null,
  );
  const [mcpStatus, setMcpStatus] = useState<McpStatusInfo | null>(null);

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const audioPlayback = useAudioPlayback();
  const { enqueueAudio, stop: stopPlayback } = audioPlayback;
  const webSpeech = useWebSpeech();
  const { speak, stopSpeaking } = webSpeech;
  const isPlayingRef = useRef(false);
  isPlayingRef.current = audioPlayback.isPlaying;
  const isMutedRef = useRef(false);
  isMutedRef.current = audioPlayback.isMuted;

  const audioCapture = useAudioCapture({
    sampleRate: 16000,
    onAudioChunk: (base64Pcm16, sampleRate) => {
      if (isPlayingRef.current) {
        stopPlayback();
      }
      getDesktopBridge().sendAudioChunk(base64Pcm16, sampleRate);
    },
  });

  const handleToggleVoice = useCallback(async () => {
    const bridge = getDesktopBridge();
    if (aiProvider === 'ollama') {
      if (webSpeech.isListening) {
        webSpeech.stopListening();
      } else {
        webSpeech.startListening((spokenText, isFinal) => {
          if (isFinal) {
            void bridge.sendTextTurn(spokenText);
          }
        });
      }
      return;
    }

    if (audioCapture.isCapturing) {
      audioCapture.stopCapture();
      await bridge.stopLiveSession();
    } else {
      if (isPlayingRef.current) {
        stopPlayback();
      }
      await bridge.startLiveSession();
      await audioCapture.startCapture();
    }
  }, [aiProvider, audioCapture, stopPlayback, webSpeech]);

  const handleToggleVoiceRef = useRef(handleToggleVoice);
  handleToggleVoiceRef.current = handleToggleVoice;

  const loadProgress = useCallback(async () => {
    const bridge = getDesktopBridge();
    const getStats = bridge.getProgressStats;
    const listAttempts = bridge.listRecentAttempts;
    const listErrors = bridge.listRecurringErrors;

    if (!getStats && !listAttempts) {
      setProgressAvailable(false);
      setProgressStats({
        totalAttempts: 0,
        passedAttempts: 0,
        totalMessages: 0,
        recurringErrorCount: 0,
      });
      setRecentAttempts([]);
      setRecurringErrors([]);
      return;
    }

    setProgressAvailable(true);
    setProgressLoading(true);
    setProgressError(null);

    try {
      const [stats, attempts, errors] = await Promise.all([
        getStats
          ? getStats()
          : Promise.resolve({
              totalAttempts: 0,
              passedAttempts: 0,
              totalMessages: 0,
              recurringErrorCount: 0,
            }),
        listAttempts ? listAttempts(5) : Promise.resolve([]),
        listErrors ? listErrors(8) : Promise.resolve([]),
      ]);
      setProgressStats(stats);
      setRecentAttempts(attempts);
      setRecurringErrors(errors);
    } catch (err) {
      setProgressError(
        err instanceof Error ? err.message : 'Failed to load progress',
      );
    } finally {
      setProgressLoading(false);
    }
  }, []);

  const refreshCaptureSources = useCallback(async () => {
    try {
      const bridge = getDesktopBridge();
      const sources = await bridge.listCaptureSources();
      setCaptureSources(sources);
    } catch {
      // Ignore if screen sources are temporarily unavailable.
    }
  }, []);

  const refreshOllamaHealth = useCallback(async () => {
    try {
      const bridge = getDesktopBridge();
      const health = await bridge.checkOllamaHealth();
      setOllamaHealth(health);
    } catch {
      setOllamaHealth({ available: false, models: [], error: 'Unreachable' });
    }
  }, []);

  const refreshMcpStatus = useCallback(async () => {
    try {
      const status = await getDesktopBridge().getMcpStatus?.();
      if (status) {
        setMcpStatus(status);
      }
    } catch {
      // Ignore if MCP status check is unavailable.
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const bridge = getDesktopBridge();

    void bridge.getInitialState().then((snapshot) => {
      if (!mounted) return;
      setIdeConnected(snapshot.ideConnected);
      setIdeContext(snapshot.ideContext);
      setLiveStatus(snapshot.liveStatus);
      setTutorMode(snapshot.tutorMode);
      setScreenShareEnabled(snapshot.screenShareEnabled);
      setLatestFrame(snapshot.latestFrame);
      setApiKeyConfigured(snapshot.apiKeyConfigured);
      setSelectedSourceId(snapshot.selectedCaptureSourceId ?? '');
      setAiProvider(snapshot.aiProvider);
    });

    void bridge
      .getPreferences?.()
      .then((prefs) => {
        if (!mounted || !prefs) return;
        setPreferences(prefs);
        setShortcutDraft(prefs.shortcuts);
        setMascotStyle(prefs.mascotStyle);
      })
      .catch(() => {
        // Fallback to DEFAULT_USER_PREFERENCES already initialized in state.
      });

    void refreshCaptureSources();
    void refreshOllamaHealth();
    void refreshMcpStatus();

    const maybeUnsubs: Array<(() => void) | undefined> = [
      bridge.onIdeConnection(setIdeConnected),
      bridge.onIdeContext(setIdeContext),
      bridge.onLiveStatus((status, message) => {
        setLiveStatus(status);
        setStatusMessage(message);
      }),
      bridge.onTranscript((entry) => {
        setTranscript((prev) => [...prev.slice(-99), entry]);
      }),
      bridge.onSpeakText((text) => {
        if (!isMutedRef.current) {
          speak(text);
        }
      }),
      bridge.onAudioOutput((dataBase64, mimeType) => {
        enqueueAudio(dataBase64, mimeType);
      }),
      bridge.onInterrupted(() => {
        stopPlayback();
        stopSpeaking();
      }),
      bridge.onScreenFrame(setLatestFrame),
      bridge.onScreenFramePreview(setFramePreview),
      bridge.onPushToTalkToggle(() => {
        void handleToggleVoiceRef.current();
      }),
      bridge.onPreferencesUpdated?.((prefs) => {
        setPreferences(prefs);
        setShortcutDraft(prefs.shortcuts);
        setMascotStyle(prefs.mascotStyle);
      }),
      bridge.onToggleCompact?.(() => {
        setIsCompact((prev) => !prev);
      }),
      bridge.onTutorModeUpdated?.((mode) => {
        setTutorMode(mode);
      }),
    ];

    return () => {
      mounted = false;
      for (const unsub of maybeUnsubs) {
        unsub?.();
      }
    };
  }, [
    enqueueAudio,
    refreshCaptureSources,
    refreshMcpStatus,
    refreshOllamaHealth,
    speak,
    stopPlayback,
    stopSpeaking,
  ]);

  useEffect(() => {
    if (activeTab === 'chat') {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcript, activeTab]);

  useEffect(() => {
    if (activeTab === 'progress') {
      void loadProgress();
    }
  }, [activeTab, loadProgress]);

  const handleModeChange = async (mode: TutorMode) => {
    setTutorMode(mode);
    await getDesktopBridge().setTutorMode(mode);
  };

  const handleToggleScreen = async () => {
    const bridge = getDesktopBridge();
    const next = !screenShareEnabled;
    setScreenShareEnabled(next);
    if (next) {
      await refreshCaptureSources();
    }
    await bridge.setScreenShareEnabled(next);
    if (next) {
      const frame = await bridge.captureScreenFrame();
      if (frame) {
        setLatestFrame(frame);
      }
    } else {
      setFramePreview(null);
    }
  };

  const handleSelectCaptureSource = async (sourceId: string) => {
    const bridge = getDesktopBridge();
    setSelectedSourceId(sourceId);
    await bridge.setCaptureSource(sourceId || null);
    if (screenShareEnabled) {
      const frame = await bridge.captureScreenFrame();
      if (frame) {
        setLatestFrame(frame);
      }
    }
  };

  const handleGenerateChallenge = async () => {
    setChallengeLoading(true);
    setChallengeError(null);
    setChallengeFeedback(null);
    try {
      const challenge = await getDesktopBridge().generateLogicChallenge(
        challengeDifficulty,
        challengeTopic.trim() || undefined,
      );
      setActiveChallenge(challenge);
      setSolutionCode(challenge.starterCode ?? '');
    } catch (err) {
      setChallengeError(
        err instanceof Error ? err.message : 'Falha ao gerar desafio.',
      );
    } finally {
      setChallengeLoading(false);
    }
  };

  const handleEvaluateSolution = async () => {
    if (!activeChallenge || !solutionCode.trim()) return;
    setEvaluatingLoading(true);
    setChallengeError(null);
    try {
      const feedback = await getDesktopBridge().evaluateSolution(
        activeChallenge,
        solutionCode,
      );
      setChallengeFeedback(feedback);
      void loadProgress();
    } catch (err) {
      setChallengeError(
        err instanceof Error ? err.message : 'Falha ao avaliar solução.',
      );
    } finally {
      setEvaluatingLoading(false);
    }
  };

  const handleRunExerciseCheck = async () => {
    if (!solutionCode.trim()) return;
    setExerciseRunning(true);
    setChallengeError(null);
    setExerciseResult(null);
    try {
      const langId = ideContext?.languageId?.toLowerCase() ?? '';
      const language: ExerciseLanguage =
        langId === 'python'
          ? 'python'
          : langId === 'javascript' || langId === 'javascriptreact'
            ? 'javascript'
            : 'typescript';
      const testCases =
        activeChallenge?.testCases && activeChallenge.testCases.length > 0
          ? activeChallenge.testCases
          : [{ input: '', expectedOutput: '' }];
      const result = await getDesktopBridge().runExerciseCheck({
        language,
        code: solutionCode,
        testCases,
      });
      setExerciseResult(result);
    } catch (err) {
      setChallengeError(
        err instanceof Error ? err.message : 'Falha ao executar código.',
      );
    } finally {
      setExerciseRunning(false);
    }
  };

  const handleInstallMcp = async () => {
    setMcpStatusMsg(null);
    try {
      const res = await getDesktopBridge().installAntigravityMcp();
      setMcpStatusMsg(`MCP conectado em ${res.configPath}`);
      void refreshMcpStatus();
    } catch (err) {
      setMcpStatusMsg(
        `Erro MCP: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  };

  const handleExportReport = async () => {
    setReportStatusMsg(null);
    try {
      const res = await getDesktopBridge().exportStudyReport();
      setReportStatusMsg(`Relatório salvo em ${res.savedPath}`);
    } catch (err) {
      setReportStatusMsg(
        `Erro ao exportar: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  };

  const handleProviderChange = async (nextProvider: AiProviderType) => {
    setAiProvider(nextProvider);
    await getDesktopBridge().setAiProvider(nextProvider);
    if (nextProvider === 'ollama') {
      void refreshOllamaHealth();
    } else if (nextProvider === 'antigravity-mcp') {
      void refreshMcpStatus();
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setInputText('');
    setActiveTab('chat');
    await getDesktopBridge().sendTextTurn(trimmed);
  };

  const applyPreferencePatch = useCallback(
    async (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => ({
        ...prev,
        ...patch,
        shortcuts: patch.shortcuts
          ? { ...prev.shortcuts, ...patch.shortcuts }
          : prev.shortcuts,
      }));
      const bridge = getDesktopBridge();
      if (!bridge.updatePreferences) {
        return;
      }
      try {
        const res = await bridge.updatePreferences(patch);
        if (res && typeof res === 'object') {
          if ('preferences' in res && res.preferences) {
            setPreferences(res.preferences);
            setShortcutDraft(res.preferences.shortcuts);
            setMascotStyle(res.preferences.mascotStyle);
          } else if ('theme' in res && 'shortcuts' in res) {
            setPreferences(res as UserPreferences);
            setShortcutDraft((res as UserPreferences).shortcuts);
            setMascotStyle((res as UserPreferences).mascotStyle);
          }
          if ('warnings' in res && Array.isArray(res.warnings) && res.warnings.length > 0) {
            setShortcutWarning(res.warnings.join(' '));
          } else if ('shortcutErrors' in res && res.shortcutErrors) {
            const msgs = Object.values(res.shortcutErrors).filter(Boolean);
            if (msgs.length > 0) {
              setShortcutWarning(msgs.join(' '));
            }
          } else if ('error' in res && res.error) {
            setShortcutWarning(res.error);
          }
        }
      } catch (err) {
        setShortcutWarning(
          err instanceof Error
            ? err.message
            : 'Falha ao atualizar preferências.',
        );
      }
    },
    [],
  );

  const handleSaveShortcuts = async () => {
    setShortcutWarning(null);
    setConfigSavedMsg(null);
    const values = [
      shortcutDraft.pushToTalk.trim(),
      shortcutDraft.toggleCompact.trim(),
      shortcutDraft.captureNow.trim(),
    ];
    if (values.some((v) => !v)) {
      setShortcutWarning('Preencha todos os atalhos antes de salvar.');
      return;
    }
    const normalized = values.map((v) => v.toLowerCase());
    if (new Set(normalized).size !== normalized.length) {
      setShortcutWarning(
        'Conflito detectado: cada ação precisa de um atalho global único.',
      );
      return;
    }

    setSavingShortcuts(true);
    try {
      await applyPreferencePatch({
        shortcuts: {
          pushToTalk: values[0],
          toggleCompact: values[1],
          captureNow: values[2],
        },
      });
      setConfigSavedMsg('Atalhos salvos.');
    } finally {
      setSavingShortcuts(false);
    }
  };

  const handleMascotStyleChange = useCallback(
    (nextStyle: MascotStyle) => {
      setMascotStyle(nextStyle);
      try {
        window.localStorage.setItem(MASCOT_STYLE_STORAGE_KEY, nextStyle);
      } catch {
        // Ignore storage write errors in restricted contexts.
      }
      void applyPreferencePatch({ mascotStyle: nextStyle });
    },
    [applyPreferencePatch],
  );

  useEffect(() => {
    if (!challengeFeedback?.passed && !exerciseResult?.passed) {
      return;
    }
    setIsCelebrating(true);
    const timer = window.setTimeout(() => {
      setIsCelebrating(false);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [challengeFeedback, exerciseResult]);

  useEffect(() => {
    if (!isCompact) {
      void getDesktopBridge().setIgnoreMouseEvents?.(false);
    }
  }, [isCompact]);

  const activeFileLabel = ideContext?.activeFile
    ? ideContext.activeFile.split(/[/\\]/).pop() ?? ideContext.activeFile
    : 'No active file';

  const diagnosticsCount = ideContext?.diagnostics.length ?? 0;
  const isListening = audioCapture.isCapturing || webSpeech.isListening;
  const isSpeaking = audioPlayback.isPlaying || webSpeech.isSpeaking;
  const isVoiceActive = isListening || isSpeaking;

  const mascotMood: MascotMood = isListening
    ? 'listening'
    : isSpeaking
      ? 'speaking'
      : isCelebrating
        ? 'celebrating'
        : diagnosticsCount > 0
          ? 'alert'
          : tutorMode === 'direct'
            ? 'turbo'
            : 'idle';

  const passRate =
    progressStats && progressStats.totalAttempts > 0
      ? Math.round(
          (progressStats.passedAttempts / progressStats.totalAttempts) * 100,
        )
      : 0;

  if (isCompact) {
    return (
      <BotMascot
        styleVariant={mascotStyle}
        mood={mascotMood}
        diagnosticsCount={diagnosticsCount}
        isListening={isListening}
        isSpeaking={isSpeaking}
        ideConnected={ideConnected}
        tutorModeLabel={TUTOR_MODE_INFO[tutorMode].label}
        onToggleVoice={() => void handleToggleVoice()}
        onExpand={() => setIsCompact(false)}
        onHoverChange={(hovered) => {
          void getDesktopBridge().setIgnoreMouseEvents?.(!hovered);
        }}
        onContextMenu={() => {
          void getDesktopBridge().showMascotContextMenu?.();
        }}
      />
    );
  }

  return (
    <div
      className="hud-shell"
      data-theme={preferences.theme}
      style={{ '--hud-opacity': String(preferences.opacity) } as React.CSSProperties}
    >
      <header className="hud-titlebar">
        <div className="hud-brand">
          <span
            className={`hud-logo-dot ${isVoiceActive ? 'hud-logo-dot--active' : ''}`}
          />
          <span>BotPrograCraft</span>
        </div>
        <div className="hud-titlebar-actions">
          <span
            className={`badge ${ideConnected ? 'badge--connected' : ''}`}
            title={
              ideConnected
                ? 'IDE extension connected on ws://localhost:4848'
                : 'Waiting for IDE extension on ws://localhost:4848'
            }
          >
            <span className="badge-dot" />
            {ideConnected ? 'IDE' : 'Offline'}
          </span>
          <select
            className="hud-select hud-select--compact"
            aria-label="Provedor de IA"
            value={aiProvider}
            onChange={(e) =>
              void handleProviderChange(e.target.value as AiProviderType)
            }
          >
            <option value="antigravity-mcp">Antigravity MCP</option>
            <option value="gemini-live">Gemini Live</option>
            <option value="ollama">Ollama Local</option>
          </select>
          {aiProvider === 'antigravity-mcp' ? (
            <>
              <span
                className="badge badge--subtle"
                title="Modo gratuito via Antigravity MCP — nenhuma API key necessária"
              >
                Sem API Key
              </span>
              <span
                className={`badge ${mcpStatus?.configured && mcpStatus?.entrypointExists ? 'badge--connected' : 'badge--connecting'}`}
                title={
                  mcpStatus
                    ? `Config: ${mcpStatus.configPath} | Entrypoint: ${mcpStatus.entrypointExists ? 'OK' : 'ausente'}`
                    : 'Verificando status do servidor MCP...'
                }
              >
                <span className="badge-dot" />
                {mcpStatus?.configured && mcpStatus?.entrypointExists
                  ? 'MCP Conectado'
                  : 'MCP Pendente'}
              </span>
            </>
          ) : aiProvider === 'ollama' ? (
            <span
              className={`badge ${ollamaHealth?.available ? 'badge--connected' : 'badge--error'}`}
              title={
                ollamaHealth?.available
                  ? `Ollama online (${ollamaHealth.models.join(', ') || 'ready'})`
                  : `Ollama offline: ${ollamaHealth?.error ?? 'unreachable'}`
              }
            >
              <span className="badge-dot" />
              {ollamaHealth?.available ? 'Ollama' : 'Ollama Off'}
            </span>
          ) : (
            <span
              className={`badge badge--${liveStatus}`}
              title={statusMessage ?? `Live API: ${liveStatus}`}
            >
              <span className="badge-dot" />
              {liveStatus}
            </span>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setIsCompact(true)}
            title="Switch to compact pill"
            aria-label="Switch to compact pill"
          >
            <CompactToggleIcon compact={false} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => void getDesktopBridge().toggleMinimize()}
            title="Minimize HUD"
            aria-label="Minimize HUD"
          >
            —
          </button>
        </div>
      </header>

      <section className="hud-modes" aria-label="Tutor Mode">
        {TUTOR_MODES.map((mode) => {
          const info = TUTOR_MODE_INFO[mode];
          const active = tutorMode === mode;
          return (
            <button
              key={mode}
              type="button"
              className={`mode-btn ${active ? 'mode-btn--active' : ''}`}
              title={info.description}
              aria-pressed={active}
              onClick={() => void handleModeChange(mode)}
            >
              {info.label}
            </button>
          );
        })}
      </section>

      <div className="hud-context-strip">
        <div className="hud-context-left">
          <span className="hud-context-file" title={ideContext?.activeFile ?? ''}>
            {activeFileLabel}
            {ideContext?.languageId ? ` · ${ideContext.languageId}` : ''}
          </span>
          <span>
            {diagnosticsCount > 0
              ? `· ${diagnosticsCount} issue${diagnosticsCount === 1 ? '' : 's'}`
              : ''}
          </span>
        </div>

        <div className="hud-tabs" role="tablist" aria-label="HUD View">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chat'}
            className={`hud-tab ${activeTab === 'chat' ? 'hud-tab--active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            Chat
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'challenge'}
            className={`hud-tab ${activeTab === 'challenge' ? 'hud-tab--active' : ''}`}
            onClick={() => setActiveTab('challenge')}
          >
            Desafio
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'progress'}
            className={`hud-tab ${activeTab === 'progress' ? 'hud-tab--active' : ''}`}
            onClick={() => setActiveTab('progress')}
          >
            Progresso
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'config'}
            className={`hud-tab ${activeTab === 'config' ? 'hud-tab--active' : ''}`}
            onClick={() => setActiveTab('config')}
          >
            Config
          </button>
        </div>
      </div>

      {activeTab === 'chat' ? (
        <main className="hud-transcript" role="tabpanel" aria-label="Chat Transcript">
          {transcript.length === 0 ? (
            <div className="hud-empty">
              {TUTOR_MODE_INFO[tutorMode].description}
              <br />
              <br />
              Press <strong>Ctrl+Shift+Space</strong> or click{' '}
              <strong>Voice</strong> to start, or ask a question below.
            </div>
          ) : (
            transcript.map((entry) => (
              <div key={entry.id} className={`msg msg--${entry.role}`}>
                {entry.role !== 'system' && (
                  <span className="msg-role">{entry.role}</span>
                )}
                <span>{entry.text}</span>
              </div>
            ))
          )}
          <div ref={transcriptEndRef} />
        </main>
      ) : activeTab === 'challenge' ? (
        <section className="challenge-panel" role="tabpanel" aria-label="Desafio">
          <div className="challenge-controls">
            <select
              className="hud-select"
              aria-label="Dificuldade"
              value={challengeDifficulty}
              onChange={(e) =>
                setChallengeDifficulty(e.target.value as ChallengeDifficulty)
              }
            >
              <option value="easy">Fácil</option>
              <option value="medium">Médio</option>
              <option value="hard">Difícil</option>
            </select>
            <input
              type="text"
              className="hud-input"
              placeholder="Tópico opcional (ex: recursão, arrays)"
              value={challengeTopic}
              onChange={(e) => setChallengeTopic(e.target.value)}
            />
            <button
              type="button"
              className="send-btn"
              disabled={challengeLoading}
              onClick={() => void handleGenerateChallenge()}
            >
              {challengeLoading ? 'Gerando...' : 'Gerar Desafio'}
            </button>
          </div>

          {challengeError && (
            <div className="hud-alert hud-alert--error">{challengeError}</div>
          )}

          {!activeChallenge ? (
            <div className="progress-notice">
              Escolha a dificuldade e clique em <strong>Gerar Desafio</strong> para
              praticar lógica no idioma do arquivo ativo ({ideContext?.languageId || 'typescript'}).
            </div>
          ) : (
            <div className="challenge-card">
              <div className="challenge-card-header">
                <span className="challenge-card-title">{activeChallenge.title}</span>
                <span className="attempt-mode-tag">{activeChallenge.difficulty}</span>
              </div>
              <div className="challenge-prompt">{activeChallenge.prompt}</div>

              {activeChallenge.expectedConcepts.length > 0 && (
                <div className="challenge-tags">
                  {activeChallenge.expectedConcepts.map((concept) => (
                    <span key={concept} className="attempt-mode-tag">
                      {concept}
                    </span>
                  ))}
                </div>
              )}

              {activeChallenge.hints.length > 0 && (
                <details className="challenge-hints">
                  <summary>Dicas ({activeChallenge.hints.length})</summary>
                  <ul>
                    {activeChallenge.hints.map((hint, idx) => (
                      <li key={idx}>{hint}</li>
                    ))}
                  </ul>
                </details>
              )}

              <textarea
                className="challenge-textarea"
                rows={6}
                placeholder="Escreva sua solução aqui..."
                value={solutionCode}
                onChange={(e) => setSolutionCode(e.target.value)}
              />

              <div className="challenge-actions">
                <button
                  type="button"
                  className="pill-btn"
                  disabled={exerciseRunning || !solutionCode.trim()}
                  onClick={() => void handleRunExerciseCheck()}
                >
                  {exerciseRunning ? 'Executando...' : 'Testar Código'}
                </button>
                <button
                  type="button"
                  className="send-btn"
                  disabled={evaluatingLoading || !solutionCode.trim()}
                  onClick={() => void handleEvaluateSolution()}
                >
                  {evaluatingLoading ? 'Avaliando...' : 'Avaliar Solução'}
                </button>
              </div>

              {exerciseResult && (
                <div className="feedback-card">
                  <div className="feedback-header">
                    <span
                      className={`attempt-badge ${
                        exerciseResult.passed
                          ? 'attempt-badge--pass'
                          : 'attempt-badge--fail'
                      }`}
                    >
                      {exerciseResult.passed ? 'Execução OK' : 'Falha na Execução'}
                    </span>
                    <span className="attempt-score">
                      {exerciseResult.passedCount}/{exerciseResult.totalCount}
                    </span>
                  </div>
                  {exerciseResult.results[0]?.actualOutput && (
                    <pre className="challenge-output">
                      {exerciseResult.results[0].actualOutput}
                    </pre>
                  )}
                  {exerciseResult.results[0]?.error && (
                    <div className="hud-alert hud-alert--error">
                      {exerciseResult.results[0].error}
                    </div>
                  )}
                </div>
              )}

              {challengeFeedback && (
                <div className="feedback-card">
                  <div className="feedback-header">
                    <span
                      className={`attempt-badge ${
                        challengeFeedback.passed
                          ? 'attempt-badge--pass'
                          : 'attempt-badge--fail'
                      }`}
                    >
                      {challengeFeedback.passed ? 'Aprovado' : 'Revisar'}
                    </span>
                    <span className="attempt-score">
                      Nota: {challengeFeedback.score}%
                    </span>
                  </div>
                  {challengeFeedback.strengths.length > 0 && (
                    <div className="feedback-list">
                      <strong>Pontos fortes:</strong>
                      <ul>
                        {challengeFeedback.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {challengeFeedback.improvements.length > 0 && (
                    <div className="feedback-list">
                      <strong>Melhorias:</strong>
                      <ul>
                        {challengeFeedback.improvements.map((imp, i) => (
                          <li key={i}>{imp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="feedback-next">
                    <strong>Próximo passo:</strong> {challengeFeedback.nextStep}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      ) : activeTab === 'progress' ? (
        <section className="progress-panel" role="tabpanel" aria-label="Progresso">
          <div className="progress-header">
            <div>
              <div className="progress-title">Progresso do Aluno</div>
              <div className="progress-subtitle">
                Histórico local de sessões e tentativas
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="pill-btn"
                onClick={() => void handleExportReport()}
                title="Exportar relatório de estudos em Markdown"
              >
                <span>Exportar Relatório (.md)</span>
              </button>
              <button
                type="button"
                className="pill-btn"
                onClick={() => void loadProgress()}
                disabled={progressLoading}
                title="Atualizar métricas"
              >
                <SyncIcon />
                <span>{progressLoading ? '...' : 'Atualizar'}</span>
              </button>
            </div>
          </div>

          {reportStatusMsg && (
            <div className="progress-notice">{reportStatusMsg}</div>
          )}

          {!progressAvailable && (
            <div className="progress-notice">
              Integração SQLite aguardando bridge IPC (<code>getProgressStats</code> /{' '}
              <code>listRecentAttempts</code>). As métricas aparecerão aqui automaticamente
              assim que o storage estiver conectado.
            </div>
          )}

          {progressError && (
            <div className="hud-alert hud-alert--error">
              Erro ao carregar progresso: {progressError}
            </div>
          )}

          <div className="progress-bento">
            <div className="stat-card">
              <span className="stat-label">Tentativas</span>
              <span className="stat-value">
                {progressStats?.totalAttempts ?? 0}
              </span>
              <span className="stat-hint">
                {progressStats?.passedAttempts ?? 0} aprovadas
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Taxa de Sucesso</span>
              <span
                className={`stat-value ${
                  passRate >= 70 ? 'stat-value--success' : ''
                }`}
              >
                {passRate}%
              </span>
              <span className="stat-hint">desafios concluídos</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Mensagens</span>
              <span className="stat-value">
                {progressStats?.totalMessages ?? 0}
              </span>
              <span className="stat-hint">interações registradas</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Erros Recorrentes</span>
              <span
                className={`stat-value ${
                  (progressStats?.recurringErrorCount ?? 0) > 0
                    ? 'stat-value--warning'
                    : ''
                }`}
              >
                {progressStats?.recurringErrorCount ?? 0}
              </span>
              <span className="stat-hint">pontos de atenção</span>
            </div>
          </div>

          <div className="attempts-section">
            <div className="progress-title">Tentativas Recentes</div>
            {recentAttempts.length === 0 ? (
              <div className="progress-notice">
                Nenhuma tentativa registrada ainda. Resolva um desafio ou peça
                feedback em modo Challenge para acompanhar sua evolução.
              </div>
            ) : (
              <div className="attempts-list">
                {recentAttempts.map((attempt) => (
                  <div key={attempt.id} className="attempt-row">
                    <div className="attempt-main">
                      <span className="attempt-title" title={attempt.title}>
                        {attempt.title}
                      </span>
                      <span className="attempt-meta">
                        <span className="attempt-mode-tag">{attempt.mode}</span>
                        <span>{formatAttemptDate(attempt.createdAt)}</span>
                      </span>
                    </div>
                    <div className="attempt-right">
                      <span className="attempt-score">
                        {attempt.score !== null ? `${attempt.score}%` : '—'}
                      </span>
                      <span
                        className={`attempt-badge ${
                          attempt.passed
                            ? 'attempt-badge--pass'
                            : 'attempt-badge--fail'
                        }`}
                      >
                        {attempt.passed ? 'Pass' : 'Review'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="attempts-section">
            <div className="progress-title">Top Erros Recorrentes</div>
            {recurringErrors.length === 0 ? (
              <div className="progress-notice">
                Nenhum erro recorrente registrado ainda. Erros de diagnóstico da IDE
                aparecem aqui automaticamente.
              </div>
            ) : (
              <div className="attempts-list">
                {recurringErrors.map((err) => {
                  const fileLabel = err.filePath
                    ? err.filePath.split(/[/\\]/).pop() ?? err.filePath
                    : '';
                  return (
                    <div key={err.id} className="attempt-row">
                      <div className="attempt-main">
                        <span className="attempt-title" title={err.errorSignature}>
                          {err.errorSignature}
                        </span>
                        <span className="attempt-meta">
                          <span className="attempt-mode-tag">{err.languageId}</span>
                          {fileLabel && <span>{fileLabel}</span>}
                        </span>
                      </div>
                      <div className="attempt-right">
                        <span className="attempt-badge attempt-badge--fail">
                          ×{err.occurrenceCount}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="config-panel" role="tabpanel" aria-label="Config">
          <div className="config-section">
            <div className="config-section-header">
              <span className="config-section-title">Estilo do Mascote</span>
              <span className="config-section-hint">Modo compacto</span>
            </div>
            <div
              className="hud-mascot-segmented"
              role="group"
              aria-label="Selecionar estilo visual do mascote"
            >
              {MASCOT_STYLE_OPTIONS.map((option) => {
                const active = mascotStyle === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`mascot-style-btn ${active ? 'mascot-style-btn--active' : ''}`}
                    aria-pressed={active}
                    onClick={() => handleMascotStyleChange(option.id)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="config-section">
            <div className="config-section-header">
              <span className="config-section-title">Tema do HUD</span>
              <span className="config-section-hint">Aplicado em tempo real</span>
            </div>
            <div className="config-theme-grid" role="group" aria-label="Tema do HUD">
              {HUD_THEME_OPTIONS.map((themeOption) => {
                const active = preferences.theme === themeOption.id;
                return (
                  <button
                    key={themeOption.id}
                    type="button"
                    className={`config-theme-btn ${active ? 'config-theme-btn--active' : ''}`}
                    aria-pressed={active}
                    onClick={() =>
                      void applyPreferencePatch({ theme: themeOption.id })
                    }
                  >
                    <span className={`config-swatch config-swatch--${themeOption.id}`} />
                    <span>{themeOption.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="config-section">
            <div className="config-section-header">
              <span className="config-section-title">Opacidade do HUD</span>
              <span className="config-slider-value">
                {Math.round(preferences.opacity * 100)}%
              </span>
            </div>
            <div className="config-slider-row">
              <input
                type="range"
                className="config-slider"
                aria-label="Opacidade do HUD"
                min={MIN_HUD_OPACITY}
                max={MAX_HUD_OPACITY}
                step={0.01}
                value={preferences.opacity}
                onChange={(e) => {
                  const nextOpacity = Number(e.target.value);
                  void applyPreferencePatch({ opacity: nextOpacity });
                }}
              />
            </div>
          </div>

          <div className="config-section">
            <div className="config-section-header">
              <span className="config-section-title">Atalhos Globais</span>
              <span className="config-section-hint">Aceleradores Electron</span>
            </div>

            <div className="config-shortcuts-grid">
              <label className="config-shortcut-row">
                <span className="config-shortcut-label">Push to Talk</span>
                <input
                  type="text"
                  className="hud-input"
                  aria-label="Atalho Push to Talk"
                  value={shortcutDraft.pushToTalk}
                  onChange={(e) =>
                    setShortcutDraft((prev) => ({
                      ...prev,
                      pushToTalk: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="config-shortcut-row">
                <span className="config-shortcut-label">Alternar HUD</span>
                <input
                  type="text"
                  className="hud-input"
                  aria-label="Atalho Alternar HUD"
                  value={shortcutDraft.toggleCompact}
                  onChange={(e) =>
                    setShortcutDraft((prev) => ({
                      ...prev,
                      toggleCompact: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="config-shortcut-row">
                <span className="config-shortcut-label">Capturar Tela</span>
                <input
                  type="text"
                  className="hud-input"
                  aria-label="Atalho Capturar Tela"
                  value={shortcutDraft.captureNow}
                  onChange={(e) =>
                    setShortcutDraft((prev) => ({
                      ...prev,
                      captureNow: e.target.value,
                    }))
                  }
                />
              </label>
            </div>

            {shortcutWarning && (
              <div className="hud-alert hud-alert--warn" role="alert">
                {shortcutWarning}
              </div>
            )}

            {configSavedMsg && !shortcutWarning && (
              <div className="progress-notice">{configSavedMsg}</div>
            )}

            <div className="config-actions-row">
              <button
                type="button"
                className="send-btn"
                disabled={savingShortcuts}
                onClick={() => void handleSaveShortcuts()}
              >
                {savingShortcuts ? 'Salvando...' : 'Salvar Atalhos'}
              </button>
            </div>
          </div>

          <div className="config-section">
            <div className="config-toggle-row">
              <div>
                <div className="config-section-title">Auto-Start no Windows</div>
                <div className="config-section-hint">
                  Iniciar automaticamente ao fazer login no sistema (apenas app instalado)
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.autoStart}
                aria-label="Auto-Start no Windows"
                className={`config-toggle-btn ${preferences.autoStart ? 'config-toggle-btn--on' : ''}`}
                onClick={() =>
                  void applyPreferencePatch({ autoStart: !preferences.autoStart })
                }
              >
                <span className="config-toggle-thumb" />
              </button>
            </div>
          </div>

          <div className="config-section">
            <div className="config-section-header">
              <span className="config-section-title">Antigravity MCP</span>
              <span className="config-section-hint">Conexão sem API Key</span>
            </div>
            <div className="config-mcp-row">
              <button
                type="button"
                className="pill-btn"
                onClick={() => void handleInstallMcp()}
                title="Registrar servidor MCP no Antigravity IDE"
              >
                <span>Conectar MCP</span>
              </button>
              <span
                className={`badge ${mcpStatus?.configured && mcpStatus?.entrypointExists ? 'badge--connected' : 'badge--connecting'}`}
                title={
                  mcpStatus
                    ? `Config: ${mcpStatus.configPath}`
                    : 'Status MCP indisponível'
                }
              >
                <span className="badge-dot" />
                {mcpStatus?.configured && mcpStatus?.entrypointExists
                  ? 'MCP Conectado'
                  : 'MCP Pendente'}
              </span>
            </div>
            {mcpStatus && (
              <div className="config-section-hint">
                {mcpStatus.configured
                  ? `Configurado em ${mcpStatus.configPath}`
                  : 'Servidor MCP ainda não registrado no Antigravity IDE.'}
                {!mcpStatus.entrypointExists &&
                  ' (Build do mcp-server pendente)'}
              </div>
            )}
          </div>
        </section>
      )}

      {screenShareEnabled && (
        <div className="hud-preview-bar">
          {(framePreview?.dataUrl || latestFrame) && (
            <img
              className="hud-preview-thumb"
              src={
                framePreview?.dataUrl ??
                `data:${latestFrame!.mimeType};base64,${latestFrame!.dataBase64}`
              }
              alt="Screen capture preview"
            />
          )}
          <div className="hud-preview-meta">
            <div className="hud-preview-source-row">
              <select
                className="hud-select hud-select--compact"
                aria-label="Fonte de Tela"
                value={selectedSourceId}
                onChange={(e) => void handleSelectCaptureSource(e.target.value)}
              >
                <option value="">Fonte de Tela: Principal</option>
                {captureSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.kind === 'window' ? '🪟 ' : '🖥 '}
                    {src.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="icon-btn"
                onClick={() => void refreshCaptureSources()}
                title="Atualizar fontes de tela/janela"
              >
                ↻
              </button>
            </div>
            <span className="hud-preview-status">
              {framePreview
                ? `${framePreview.sent ? 'Enviado' : 'Ignorado'} (${framePreview.reason})`
                : latestFrame
                  ? `Screen active (${latestFrame.width}×${latestFrame.height})`
                  : 'Aguardando captura...'}
            </span>
          </div>
        </div>
      )}

      <footer className="hud-controls">
        <div className="hud-toolbar">
          <div className="hud-toolbar-left">
            <button
              type="button"
              className={`pill-btn ${audioCapture.isCapturing ? 'pill-btn--live' : ''}`}
              onClick={() => void handleToggleVoice()}
              aria-pressed={audioCapture.isCapturing}
              title="Toggle live voice capture (Ctrl+Shift+Space)"
            >
              {audioCapture.isCapturing ? (
                <>
                  <VoiceWave active label="Microphone active" />
                  <span>Live Mic</span>
                  <span className="mic-meter" aria-hidden="true">
                    <span
                      className="mic-meter-fill"
                      style={{ width: `${audioCapture.micLevel}%` }}
                    />
                  </span>
                </>
              ) : (
                <>
                  <MicIcon />
                  <span>Voice</span>
                </>
              )}
            </button>

            <button
              type="button"
              className={`pill-btn ${screenShareEnabled ? 'pill-btn--screen-on' : ''}`}
              onClick={() => void handleToggleScreen()}
              aria-pressed={screenShareEnabled}
              title="Toggle periodic screen capture"
            >
              <ScreenIcon />
              <span>{screenShareEnabled ? 'Screen On' : 'Screen'}</span>
            </button>

            <button
              type="button"
              className={`pill-btn ${audioPlayback.isPlaying || webSpeech.isSpeaking ? 'pill-btn--speaking' : ''}`}
              onClick={() => {
                if (!audioPlayback.isMuted) {
                  stopSpeaking();
                }
                audioPlayback.toggleMute();
              }}
              aria-pressed={audioPlayback.isMuted}
              title={
                audioPlayback.isMuted
                  ? 'Unmute AI voice playback'
                  : 'Mute AI voice playback'
              }
            >
              {audioPlayback.isPlaying ? (
                <>
                  <VoiceWave active label="AI speaking" />
                  <span>AI Speaking</span>
                </>
              ) : (
                <>
                  <VolumeIcon muted={audioPlayback.isMuted} />
                  <span>{audioPlayback.isMuted ? 'Muted' : 'Sound'}</span>
                </>
              )}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              className="pill-btn"
              onClick={() => void handleInstallMcp()}
              title="Registrar servidor MCP no Antigravity IDE"
            >
              <span>Conectar MCP</span>
            </button>

            <button
              type="button"
              className="pill-btn"
              onClick={() => void getDesktopBridge().requestIdeContext()}
              disabled={!ideConnected}
              title="Sync latest context from IDE"
            >
              <SyncIcon />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {mcpStatusMsg && (
          <div className="hud-alert hud-alert--warn">{mcpStatusMsg}</div>
        )}

        {aiProvider === 'gemini-live' && !apiKeyConfigured && (
          <div className="hud-alert hud-alert--warn">
            GEMINI_API_KEY missing — add it to root .env and restart.
          </div>
        )}

        {audioCapture.error && (
          <div className="hud-alert hud-alert--error">
            Mic error: {audioCapture.error}
          </div>
        )}

        <form className="hud-input-row" onSubmit={(e) => void handleSendText(e)}>
          <input
            type="text"
            className="hud-input"
            placeholder={`Ask in ${TUTOR_MODE_INFO[tutorMode].label} mode...`}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <button
            type="submit"
            className="send-btn"
            disabled={!inputText.trim()}
          >
            Send
          </button>
        </form>
      </footer>
    </div>
  );
}
