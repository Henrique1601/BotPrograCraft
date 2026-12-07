import {
  DEFAULT_USER_PREFERENCES,
  type UserPreferences,
} from '@botprogracraft/shared';
import type {
  DesktopStateSnapshot,
  PartialUserPreferences,
  UpdatePreferencesResult,
} from '../main/ipcTypes';
import type { McpStatusInfo, RendererDesktopBridgeApi } from './global';

const PREFERENCES_STORAGE_KEY = 'botprogracraft.preview.preferences';
const noopUnsubscribe = (): (() => void) => () => {};

function readStoredPreferences(): UserPreferences {
  const base: UserPreferences = {
    ...DEFAULT_USER_PREFERENCES,
    shortcuts: { ...DEFAULT_USER_PREFERENCES.shortcuts },
  };
  if (typeof window === 'undefined') {
    return base;
  }
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return base;
    }
    const parsed = JSON.parse(raw) as PartialUserPreferences;
    return {
      ...base,
      ...parsed,
      shortcuts: {
        ...base.shortcuts,
        ...(parsed.shortcuts ?? {}),
      },
    };
  } catch {
    return base;
  }
}

function writeStoredPreferences(prefs: UserPreferences): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

function createElectronOnlyError(action: string): Error {
  return new Error(
    `${action} está disponível apenas no aplicativo desktop Electron.`,
  );
}

const fallbackBridge: RendererDesktopBridgeApi = {
  getInitialState: async (): Promise<DesktopStateSnapshot> => ({
    ideConnected: false,
    ideContext: null,
    liveStatus: 'disconnected',
    tutorMode: 'socratic',
    screenShareEnabled: false,
    latestFrame: null,
    apiKeyConfigured: false,
    selectedCaptureSourceId: null,
    aiProvider: 'antigravity-mcp',
    ollamaModel: 'llama3.2',
    preferences: readStoredPreferences(),
    autoStartSupported: false,
  }),
  captureScreenFrame: async () => null,
  listCaptureSources: async () => [],
  setCaptureSource: async () => {},
  setScreenShareEnabled: async () => {},
  setTutorMode: async () => {},
  setAiProvider: async () => {},
  checkOllamaHealth: async () => ({
    available: false,
    models: [],
    error: 'Disponível apenas no aplicativo desktop Electron.',
  }),
  startLiveSession: async () => {},
  stopLiveSession: async () => {},
  sendTextTurn: async () => {},
  sendAudioChunk: () => {},
  requestIdeContext: async () => {},
  toggleMinimize: async () => {},
  setIgnoreMouseEvents: async () => {},
  getProgressStats: async () => ({
    totalAttempts: 0,
    passedAttempts: 0,
    totalMessages: 0,
    recurringErrorCount: 0,
  }),
  listRecentAttempts: async () => [],
  listRecurringErrors: async () => [],
  generateLogicChallenge: async () => {
    throw createElectronOnlyError('Geração de desafios');
  },
  evaluateSolution: async () => {
    throw createElectronOnlyError('Avaliação de solução');
  },
  runExerciseCheck: async () => {
    throw createElectronOnlyError('Execução de testes');
  },
  installAntigravityMcp: async () => {
    throw createElectronOnlyError('Instalação automática do MCP');
  },
  getMcpStatus: async (): Promise<McpStatusInfo> => ({
    configured: false,
    entrypointExists: false,
    configPath: '~/.gemini/antigravity/mcp_config.json',
    entrypointPath: 'packages/mcp-server/dist/index.js',
  }),
  exportStudyReport: async () => {
    throw createElectronOnlyError('Exportação de relatório');
  },
  getPreferences: async () => readStoredPreferences(),
  updatePreferences: async (
    partial: PartialUserPreferences,
  ): Promise<UpdatePreferencesResult> => {
    const current = readStoredPreferences();
    const updated: UserPreferences = {
      ...current,
      ...partial,
      shortcuts: {
        ...current.shortcuts,
        ...(partial.shortcuts ?? {}),
      },
    };
    writeStoredPreferences(updated);
    return {
      ok: true,
      preferences: updated,
      autoStartSupported: false,
    };
  },
  showMascotContextMenu: async () => {},
  onIdeConnection: noopUnsubscribe,
  onIdeContext: noopUnsubscribe,
  onLiveStatus: noopUnsubscribe,
  onTranscript: noopUnsubscribe,
  onSpeakText: noopUnsubscribe,
  onAudioOutput: noopUnsubscribe,
  onInterrupted: noopUnsubscribe,
  onTurnComplete: noopUnsubscribe,
  onScreenFrame: noopUnsubscribe,
  onScreenFramePreview: noopUnsubscribe,
  onPushToTalkShortcut: noopUnsubscribe,
  onPushToTalkToggle: noopUnsubscribe,
  onPreferencesUpdated: noopUnsubscribe,
  onToggleCompact: noopUnsubscribe,
  onTutorModeUpdated: noopUnsubscribe,
};

export function getDesktopBridge(): RendererDesktopBridgeApi {
  if (typeof window !== 'undefined' && window.botprogracraft) {
    return window.botprogracraft;
  }
  return fallbackBridge;
}
