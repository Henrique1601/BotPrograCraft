# Changelog

All notable changes to **BotPrograCraft** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.7.0] - 2026-12-07

### Added
- **Ponte Bidirecional Antigravity MCP (`antigravity-mcp`)**:
  - Novo provedor padrão `antigravity-mcp` quando `GEMINI_API_KEY` não está configurada, permitindo usar o HUD sem exigir chave de API.
  - Enfileiramento de perguntas em `<BOTPROGRACRAFT_HOME>/bridge-queue.json` (`BridgeQueueItem`) com captura de tela opcional e watcher leve (`1500ms` ativo apenas enquanto há itens `pending`) para entregar respostas (`post_tutor_reply`) em `ai:transcript` e `event:speak-text` sem duplicação.
  - `checkAntigravityMcpStatus()` em `mcpInstaller.ts` e canal IPC `desktop:get-mcp-status` (`getMcpStatus()` na `DesktopBridgeApi`) para verificar configuração e entrypoint do servidor MCP.
  - Ação **"Capturar + Enfileirar p/ Antigravity"** no menu de contexto do mascote (`desktop:show-mascot-menu`).

## [0.6.1] - 2026-12-01

### Fixed
- Added safe browser/preview fallback bridge (`fallbackBridge.ts`) so the HUD mounts cleanly outside Electron without crashing on `window.botprogracraft.getInitialState`.
- Changed default `captureNow` global shortcut from `CommandOrControl+Shift+S` to `CommandOrControl+Alt+S` to avoid Windows/IDE shortcut conflicts.
- Moved Mascot Style selector into the **Config** tab and scoped the missing `GEMINI_API_KEY` banner to `gemini-live` mode only, freeing vertical space for Chat and Challenges.

## [0.6.0] - 2026-11-24

### Added
- **Mascote v2 & Persistência de Janela Multi-Monitor**: Persistência atômica da posição `(x, y)` em `~/.botprogracraft/window-state.json` (`windowState.ts`) com debounce de `250ms` no evento `move`, validação de interseção mínima (`>= 80px`) contra `screen.getAllDisplays()` e fallback automático para o monitor primário.
- **Menu de Contexto Nativo do Mascote**: Canal IPC `desktop:show-mascot-menu` (`Menu.buildFromTemplate`) permitindo alternar `TutorMode`, trocar estilo do mascote (`Robozinho` / `Pixel Art` / `Orbe IA`), capturar tela agora (`latest-frame.jpg`) e expandir/recolher o HUD.
- **Preferências, Temas, Opacidade & Atalhos Globais com Rollback**: Persistência atômica em `~/.botprogracraft/preferences.json` (`preferencesStore.ts`) com clamp de opacidade `[0.55, 1.0]`, registro transacional dos atalhos (`pushToTalk`, `toggleCompact`, `captureNow`) com rollback automático em caso de conflito no `globalShortcut.register`, e suporte a Auto-Start no Windows via `app.setLoginItemSettings` (quando `app.isPackaged`).

## [0.5.0] - 2026-11-24

### Added
- **Bot Mascote Interativo na Tela**: Adicionado mascote interativo flutuante na HUD Electron com 3 estilos selecionáveis (**Robozinho**, **Pixel Art** e **Orbe IA**), reações visuais em tempo real ao estado da sessão/fala/erros e modo transparente *click-through* via IPC (`desktop:set-ignore-mouse` / `setIgnoreMouseEvents(ignore, { forward: true })`).

## [0.4.0] - 2026-11-13

### Added
- **Curated Offline Logic Challenge Bank & Ollama Challenge Fallback**: Added `challengeBank.ts` (`getCuratedChallenge`) and automatic `Gemini -> Ollama -> offline bank` fallback in `StructuredChallengeService` (plus `runExerciseCheck` evaluation fallback when test cases are available without an API key).
- **1-Click Antigravity MCP Installer in HUD**: Added `installAntigravityMcpConfig()` and a **"Conectar MCP"** button in the Electron HUD to safely back up and configure `~/.gemini/antigravity/mcp_config.json`.
- **Markdown/Obsidian Study Report Export (`export_study_report`)**: Added Obsidian-friendly Markdown report generation and safe file export under `<BOTPROGRACRAFT_HOME>/reports/` via both the MCP server (`export_study_report`) and the HUD **Progresso** tab (**"Exportar Relatório (.md)"**).
- **Playwright E2E UI Tests**: Added `packages/desktop-app/e2e/hud.spec.ts` and `test:e2e` verifying all 5 tutor modes, compact/expanded pill toggle, and Chat/Desafio/Progresso tabs against the built Vite renderer.

## [0.3.0] - 2026-11-13

### Added
- **MCP On-Demand Screen Capture Fallback**: `get_live_screen` in `@botprogracraft/mcp-server` now accepts `captureNow` and falls back to `captureWindowsScreenJpeg()` when `latest-frame.jpg` is missing or requested on demand.
- **Ollama Local Provider & Web Speech API Voice**: Added `AiProviderType` (`'gemini-live' | 'ollama'`), `OllamaClient` (`http://127.0.0.1:11434`), and `useWebSpeech` (Web Speech API TTS & speech recognition) in the Electron HUD so users can run fully local tutoring without a Gemini API key.
- **Local Exercise Code Runner (`run_exercise_check`)**: Added `runExerciseCheck` in `@botprogracraft/ai-core` and exposed it via both the MCP server (`run_exercise_check`) and the HUD **Desafio** tab ("Testar Código") to execute JavaScript, TypeScript, and Python test cases in isolated child processes with strict timeouts.

## [0.2.0] - 2026-11-13

### Added
- **Interactive Logic Challenge Card**: Structured challenge generation (`StructuredChallengeService`) and Zod-validated solution evaluation in the HUD **Desafio** tab with automatic SQLite attempt recording.
- **Automatic IDE Recurring Error Tracking**: IDE `error` diagnostics received over the local WebSocket bridge are automatically tracked in SQLite and surfaced in the **Progresso** tab (**Top Erros Recorrentes**).
- **Window/Screen Source Selector & Privacy Preview**: Selectable screen or window capture sources (`listCaptureSources` / `setCaptureSource`) with a compact privacy preview thumbnail showing `ScreenFrameGate` transmission status.
- **Push-to-Talk & Voice Barge-In**: Global `Ctrl+Shift+Space` shortcut toggles mic capture in the HUD, and starting/streaming mic audio immediately interrupts active AI audio playback for natural barge-in.
- **Official App Icon & Windows System Tray**: Generated `assets/icon.png` and `assets/icon.ico` from `assets/logo.jpg`, wired into the Electron `BrowserWindow` icon, Windows build config, and System Tray (show/hide HUD and Quit).

## [0.1.0] - 2026-11-13

### Added
- Monorepo TypeScript architecture (`@botprogracraft/shared`, `@botprogracraft/ai-core`, `@botprogracraft/storage`, `@botprogracraft/desktop-app`, `botprogracraft-ide-extension`).
- Live multimodal Gemini Live API integration (`@google/genai`) with bidirectional 16kHz PCM mic capture and 24kHz PCM playback in the Electron HUD.
- Five tutor modes including `direct` ("Direto (Sem Filtro)") with permissive `BLOCK_NONE` safety settings when unfiltered.
- Smart screen-frame change detection (`ScreenFrameGate`) to reduce redundant frame transmissions.
- TypeSafe AI runtime validation with Zod schemas (`LogicChallengeSchema`, `BugAnalysisSchema`, `ExerciseFeedbackSchema`).
- Local SQLite persistence (`node:sqlite` on Node 24+) for exercise attempts, recurring errors, and session history.
- VS Code & Antigravity IDE extension (`botprogracraft-ide-extension-0.1.0.vsix`) streaming active editor context, selection, and diagnostics over localhost WebSocket (`ws://127.0.0.1:4848`).
- Compact/Expanded floating HUD overlay with animated voice-wave indicators and Progress dashboard.
- Security hardening: CSWSH `Origin` rejection on local WebSocket, `maxPayload` cap, Electron `sandbox: true`, navigation/popup blocking, and sensitive file redaction in the IDE extension.
