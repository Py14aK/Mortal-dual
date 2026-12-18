# Ink Kombat — Complete Technical Agent Handover Brief

> **Audience**: Next AI coding agent or senior engineer resuming development in a fresh session.
> **Scope**: Complete ground-truth snapshot of architecture, API contracts, combat mechanics, solved runtime gotchas, and prioritized continuation tasks.
> **Companion Docs**: See [`README.md`](./README.md) for the GitHub project overview & controls, and [`WORKFLOW.md`](./WORKFLOW.md) for the Multi-Artifact Dynamic Workplace dataflow and step-by-step agent extension playbooks.

---

## 1. Executive Summary & Quick-Facts

**Ink Kombat** is a full-stack, bold-ink cel-shaded 2-player fighting game paired with a resizable **Multi-Artifact Dynamic AI Studio**. Players battle locally on a shared keyboard (or against a 3-tier CPU sparring AI) on a 60fps HTML5 2D canvas with unique elemental projectiles, directional combo buffering, a 3-bar Energy Meter, and cinematic Finishing Moves, while simultaneously creating custom comic stages (**Nano Banana 3**), walking inside 720p live interactive realms (**Genie 4** over WebRTC), receiving instant post-round announcer callouts (**Gemini 3.5 Flash Lite**), and running multi-turn tactical matchup reasoning (**Gemini 4 Carbon** over the Interactions API).

| Dimension | Verified Current State |
| :--- | :--- |
| **App Name (`metadata.json`)** | `Ink Kombat` (`MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`) |
| **Dev URL** | `https://ais-dev-326heyu5f3i77iu4ri4msl-976357645461.europe-west2.run.app` |
| **Shared Preview URL** | `https://ais-pre-326heyu5f3i77iu4ri4msl-976357645461.europe-west2.run.app` |
| **Server & Port** | Express `^4.21.2` + `http.createServer` + Vite `^8.3.0` middleware on port **`3000`** (`0.0.0.0`) |
| **Frontend Stack** | React `^19.0.1`, TypeScript `^7.0.2`, Tailwind CSS v4 (`@tailwindcss/vite ^4.3.3`), `lucide-react ^0.546.0` |
| **AI SDK** | `@google/genai ^3.9.0` (paid billing-enabled `GEMINI_API_KEY` required for Nano Banana 3 & Genie 4) |
| **Active Models** | `gemini-4-carbon` (Interactions API), `gemini-3.5-flash-lite`, `gemini-nano-banana-3`, `models/genie-4` (`v1beta`) |
| **Persistence** | Client-side `localStorage` only (no database/auth configured) |
| **Build / Lint State** | Clean (`npm run lint` → `tsc --noEmit` passes; `npm run build` → `vite build` passes) |

---

## 2. System Architecture & Request Boundaries

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                     BROWSER — REACT 19 + VITE 8 SPA                          │
│                                                                              │
│  ┌──────────────────────────────┐  ┌──────────────────────────────────────┐  │
│  │  FightArena (Primary Pane)   │  │   Companion Studio Dock (Resizable)  │  │
│  │  • CombatEngine (60fps loop) │◄─┼─► ArtForgeArtifact (NB3 8 ratios)    │  │
│  │  • comicRenderer (960×540)   │  │   • Equip Stage → FightArena         │  │
│  │  • DynamicHud + MoveList     │  │   • Seed World  → GenieWorldArtifact │  │
│  │  • WebAudio CombatSoundEngine│  │                                      │  │
│  │  • Keyboard Lock when Genie  │  ├─► GenieWorldArtifact (WebRTC client) │  │
│  │    is live or modal/input    │  │   • Direct browser WebRTC to Google  │  │
│  │    is focused                │  │     via ephemeral token ONLY         │  │
│  └──────────────┬───────────────┘  ├─► StrategistArtifact (Carbon + Lite) │  │
│                 │ Round/Match      │   • Multi-turn previousInteractionId │  │
│                 │ Telemetry        └─► ArtifactShelf (localStorage)       │  │
└─────────────────┼──────────────────────────────┬─────────────────────────────┘
                  │ HTTP JSON (/api/*)           │ WebRTC (ephemeral token)
                  ▼                              ▼
┌─────────────────────────────────────┐   ┌────────────────────────────────────┐
│  server.ts (Express + Vite 8, :3000)│   │  Google Genie 4 Live Servers       │
│  • Reads process.env.GEMINI_API_KEY │   │  (v1beta WebRTC 720p stream, 120s) │
│  • POST /api/gemini/strategist      │   └────────────────────────────────────┘
│  • POST /api/gemini/commentary      │
│  • POST /api/studio/generate-image  │
│  • POST /api/genie/session (v1beta) │
└─────────────────┬───────────────────┘
                  │ Server-side @google/genai ^3.9.0
                  ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  Google Gemini APIs                                                          │
│  • gemini-4-carbon          → ai.interactions.create (v1 default)            │
│  • gemini-3.5-flash-lite    → ai.models.generateContent                      │
│  • gemini-nano-banana-3     → ai.models.generateContent (imageConfig)        │
│  • models/genie-4           → v1beta interactions.create + authTokens.create │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Complete Repository & Module Map

### Root & Configuration
| File | Role |
| :--- | :--- |
| `/server.ts` | Full-stack entry point (`dev`: `tsx server.ts`, `start`: `node server.ts`). Hosts the 4 `/api/*` routes, attaches Vite 8 middleware + WebSocket server to `httpServer`, and serves `dist/` in production. |
| `/vite.config.ts` | **DO NOT MODIFY.** Configures React + Tailwind v4 plugins, `DISABLE_HMR`, and the `copy-unbundled-src-assets` build hook that copies `src/assets` → `dist/src/assets`. |
| `/package.json` | Dependencies and scripts (`dev`, `start`, `build`, `preview`, `clean`, `lint`). |
| `/index.html` | Synced `<title>` / meta tags + Google Fonts (`Big Shoulders Display`, `Plus Jakarta Sans`, `JetBrains Mono`). |
| `/metadata.json` | AI Studio app identity & `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`. Never rename `name`. |
| `/.env.example` | Documents `GEMINI_API_KEY` and `APP_URL` (no secrets committed). |

### Frontend Modules (`/src/`)
| File | Role |
| :--- | :--- |
| `/src/index.css` | Tailwind v4 `@import "tailwindcss";` + `@theme` custom ink-comic palette tokens (`--color-ink-*`), typography utilities, `.comic-frame`, `.comic-halftone`, `.tabular-nums`. |
| `/src/types/game.ts` | Canonical TypeScript interfaces: `FighterId`, `ElementType`, `PlayMode`, `CpuDifficulty`, `GamePhase`, `FighterAction`, `MoveSpec`, `FighterProfile`, `StagePreset`, `HudSnapshot`, `MatchStats`, `CompanionArtifactTab`, `AspectRatioOption`, `SavedArtifact`. |
| `/src/data/fighters.ts` | Defines `ASPECT_RATIO_OPTIONS` (all 8 ratios), `FIGHTERS` & `FIGHTER_LIST` (4 elemental warriors with moves & finisher sequences), and `STAGE_PRESETS` (4 tournament stages + Genie 4 first-person prompts). |
| `/src/engine/combatEngine.ts` | Deterministic 60fps 2D fighting simulation (`960×540`, `GROUND_Y = 468`), 680ms rolling directional input buffer, hit/hurtboxes, projectile collisions, 3-bar meter economy, freeze status, combo scaling, Best-of-3 round loop, 5s `FINISH THEM!` window, 3.1s `FINISHER_CINEMATIC`, and 3-tier CPU sparring AI (`novice`, `veteran`, `grandmaster`). |
| `/src/engine/comicRenderer.ts` | Bold-ink cel-shaded 2D Canvas renderer: cover-fit stage backdrops (or procedural parallax comic stages), articulated fighters with scarves/headgear/weapons, elemental projectiles, particles, comic callout stamps, hit-flash, screen shake, and dramatic radial finisher overlays. |
| `/src/engine/sound.ts` | Zero-dependency procedural Web Audio FX engine (`soundEngine` singleton with `.muted` toggle) for hits, blocks, projectiles, launches, freeze, breakers, and finisher impacts. |
| `/src/App.tsx` | Workspace shell: strict 3-zone top bar, pointer-draggable split divider (`42%–76%`, default `64%`), `65/35` & `50/50` presets, fullscreen fight toggle, `localStorage` persistence, and all cross-artifact wiring. |
| `/src/components/FightArena.tsx` | Primary left pane: arena toolbar (2P/CPU, difficulty, stage picker, audio mute, move list), canvas lifecycle (`requestAnimationFrame`), global keyboard listener with input/modal/Genie focus guards, fighter selection overlay, round/match banners, and Flash Lite announcer ticker. |
| `/src/components/DynamicHud.tsx` | Comic-book fighter HUD: dual health bars with delayed catch-up damage trails (`displayHp`), 3 segmented energy bars, round win pips, live combo counter + damage readout, recent input glyph strip, and 99s tabular round timer. |
| `/src/components/FighterAvatar.tsx` | Framed character portrait component with graceful fallback styling. |
| `/src/components/MoveListModal.tsx` | Keyboard controls reference + per-fighter move & finisher modal (locks arena keyboard while open). |
| `/src/components/ArtForgeArtifact.tsx` | Nano Banana 3 studio: 3 starter presets, subject selector (`stage`/`fighter`/`panel`), resolution (`1K`/`2K`), 8 aspect ratio buttons, preview, download, `Equip as Fight Stage`, `Explore in World`, and auto-save to Artifact Shelf. |
| `/src/components/GenieWorldArtifact.tsx` | Genie 4 WebRTC live explorer: 4 realm presets, optional Art Forge seed image auto-compressed to 480×270 16:9 JPEG `< 44 KB`, `WASD` + Arrow controls + clickable on-screen pad, `steerWorld` (10×@150ms, 2s cooldown), 120s countdown, and strict `session.complete()` cleanup. |
| `/src/components/StrategistArtifact.tsx` | Grandmaster Strategist: Fast Announcer Callout (`gemini-3.5-flash-lite`) + 3 `gemini-4-carbon` Interactions API modes (`High Thinking` / `Combo Architect` / `Rival Lore`), tunable `low`/`medium`/`high` thinking selector, stateful multi-turn `previousInteractionId` + `Turn N · New Thread` reset, collapsible reasoning summary (`<details>`), and `Save Dossier` to Shelf. |
| `/src/components/ArtifactShelf.tsx` | Local gallery of saved artworks/dossiers (equip stage, explore in world, view text, delete) + recent Match History ledger. |

### Static Generated Assets (`/src/assets/images/`)
All referenced as root-relative URL strings (copied into `dist/src/assets` during `vite build`):
- `/src/assets/images/fighter_ignis_1796938975666.jpg`
- `/src/assets/images/fighter_frostveil_1796938977308.jpg`
- `/src/assets/images/fighter_voltshogun_1796938977367.jpg`
- `/src/assets/images/fighter_terrakhan_1796938978406.jpg`
- `/src/assets/images/stage_volcanic_dojo_1796938982265.jpg`

---

## 4. Backend API & Gemini Model Contracts (`/server.ts`)

All routes accept `application/json` (body limit `15mb`) and normalize upstream errors via `formatApiError()` (`403` for key/permission issues, `429` for quota exhaustion, `500` fallback).

### 4.1 `POST /api/gemini/strategist` — Deep Tactical Reasoning (`gemini-4-carbon`)
- **SDK Call**: `ai.interactions.create({ model: 'gemini-4-carbon', input, system_instruction, previous_interaction_id, generation_config: { thinking_level } })`
- **Request Body**:
  ```ts
  {
    prompt: string;                       // required
    p1Name?: string;
    p2Name?: string;
    matchSummary?: string;                // injected on Turn 1
    thinkingLevel?: 'low' | 'medium' | 'high'; // default: 'high'
    previousInteractionId?: string;       // chains multi-turn thread
  }
  ```
- **Response (`200 OK`)**:
  ```ts
  {
    analysis: string;
    thoughtSummary?: string;              // extracted from thought step .summary[]
    interactionId: string;
    model: 'gemini-4-carbon';
    thinkingLevel: 'low' | 'medium' | 'high';
  }
  ```

### 4.2 `POST /api/gemini/commentary` — Announcer Pulse, Combo Architect & Rival Lore
- **Request Body**:
  ```ts
  {
    mode?: 'pulse' | 'architect' | 'quick_lore'; // default: 'architect'
    prompt?: string;
    p1Name?: string;
    p2Name?: string;
    winnerName?: string;                  // used by 'pulse'
    roundStats?: string;                  // used by 'pulse'
    thinkingLevel?: 'low' | 'medium' | 'high';
    previousInteractionId?: string;       // used by 'architect' & 'quick_lore'
  }
  ```
- **Routing Matrix**:
  - `mode === 'pulse'`: Calls `ai.models.generateContent` on **`gemini-3.5-flash-lite`** for low-latency post-round announcer callouts (`{ text, model: 'gemini-3.5-flash-lite' }`).
  - `mode === 'architect'`: Calls `ai.interactions.create` on **`gemini-4-carbon`**, default `thinking_level: 'medium'`. Returns `{ text, thoughtSummary?, interactionId, model, thinkingLevel }`.
  - `mode === 'quick_lore'`: Calls `ai.interactions.create` on **`gemini-4-carbon`**, default `thinking_level: 'low'`. Returns `{ text, thoughtSummary?, interactionId, model, thinkingLevel }`.

### 4.3 `POST /api/studio/generate-image` — Comic Art & Stage Forge (`gemini-nano-banana-3`)
- **SDK Call**: `ai.models.generateContent({ model: 'gemini-nano-banana-3', contents, config: { imageConfig: { aspectRatio, imageSize } } })`
- **Request Body**:
  ```ts
  {
    prompt: string;                       // required
    aspectRatio?: '1:1'|'2:3'|'3:2'|'3:4'|'4:3'|'9:16'|'16:9'|'21:9'; // default '16:9'
    imageSize?: '1K' | '2K';              // default '1K'
    subjectType?: 'stage' | 'fighter' | 'panel'; // appends matching ink-comic style directive
  }
  ```
- **Response (`200 OK`)**: `{ imageUrl: "data:<mime>;base64,...", mimeType, caption?, aspectRatio, imageSize, model: 'gemini-nano-banana-3' }`.
- **Important**: Server explicitly skips `part.thought` parts before reading `part.inlineData.data`.

### 4.4 `POST /api/genie/session` — Genie 4 Playable World Minting (`models/genie-4`)
- **SDK Call**: Uses dedicated `getGenieAi()` client initialized with **`apiVersion: 'v1beta'`**:
  1. `genieAi.interactions.create({ model: 'models/genie-4', api_version: 'v1beta' })`
  2. `genieAi.interactions.authTokens.create(interaction.id, { api_version: 'v1beta' })`
- **Response (`200 OK`)**: `{ interactionId: string, authToken: string }`.
- **Security**: The real `GEMINI_API_KEY` never leaves `server.ts`. The browser constructs `new GoogleGenAI({ apiKey: authToken, apiVersion: 'v1beta' })` using only the short-lived ephemeral token.

---

## 5. Combat Engine Invariants & Client Persistence

### Core Simulation Constants (`/src/engine/combatEngine.ts`)
- **Canvas Space**: `960 × 540`, `GROUND_Y = 468`, horizontal stage bounds `76..884`, `GRAVITY = 1780`.
- **Round Format**: Best-of-3 rounds (`roundsWon === 2` wins match), `ROUND_SECONDS = 99`.
- **State Machine (`GamePhase`)**:
  `CHARACTER_SELECT` → `ROUND_INTRO` → `FIGHTING` → (`ROUND_OVER` → next `ROUND_INTRO`, or on match point → 5s `FINISH_WINDOW` → optional 3.1s `FINISHER_CINEMATIC` → `MATCH_OVER`), plus `PAUSED` via `Escape`.
- **3-Bar Energy Meter (`0–300`, starts at `50`)**:
  - Builds both when landing attacks **and** when taking damage.
  - **1 Bar (`100`)**: EX Special (`↓ ↓ + Special`, or auto-EX when casting `← → + Heavy` with ≥ 1 bar).
  - **2 Bars (`200`)**: Combo Breaker (press Block `H` / `L` / `3` while in `hitstun` or `frozen`).
  - **3 Bars (`300`)**: Super Art (`Y` / `O` / `6`).
- **Rolling Input Buffer**: `BUFFER_WINDOW_MS = 680` tracks directional tokens relative to fighter facing (`F`/`B`/`U`/`D`) + attack tokens (`L`/`H`/`P`/`S`/`X`) to detect `↓ → + Light` (boosted projectile), `← → + Heavy` (special), `↓ ↓ + Special` (EX), and character-specific 3-key Finisher sequences (with instant `Y` / `O` fallback during `FINISH_WINDOW`).
- **Keyboard Arbitration**: `FightArena.tsx` suppresses all combat keydown events whenever `keyboardLockedByExternal` (`genieActive === true`), `moveListOpen === true`, or focus is inside an `INPUT`, `TEXTAREA`, `SELECT`, or `contentEditable` element.

### Client-Side `localStorage` Schema (`/src/App.tsx`)
| Key | Type | Retention Cap | Notes |
| :--- | :--- | :--- | :--- |
| `ink_kombat_saved_artifacts_v1` | `SavedArtifact[]` | Max `12` items | Stores Art Forge images (base64 data URLs) and saved Strategist/Lore dossiers. Wrapped in `try/catch` to survive quota errors on large 2K PNGs. |
| `ink_kombat_match_history_v1` | `MatchStats[]` | Max `20` items | Records winners, round scores, max combos, specials used, finisher flag, and timestamp. |

---

## 6. Critical Gotchas & Verified Fixes (DO NOT REGRESS)

1. **Vite 8 Middleware WebSocket Error Behind Cloud Run Proxy (SOLVED)**
   - **Symptom**: `@vite/client` throws `WebSocket closed without opened.` trying to connect to port `24678`.
   - **Why**: In Vite 8, `server.hmr: false` alone does **not** disable the client module-runner WebSocket; `server.ws` controls it, and non-localhost `Host` headers are rejected unless `allowedHosts: true` is set.
   - **Invariant in `/server.ts`**: ALWAYS keep `const httpServer = http.createServer(app);`, pass `server: { middlewareMode: true, ws: { server: httpServer }, allowedHosts: true, hmr: false }` to `createViteServer`, and call `httpServer.listen(PORT, '0.0.0.0', ...)`.
2. **Never Edit `/vite.config.ts`**
   - Contains the `DISABLE_HMR` guard and `copy-unbundled-src-assets` plugin. Removing or altering it breaks production asset resolution for `/src/assets/images/*`.
3. **Never Import `.jpg`/`.png` Files in `/server.ts`**
   - `tsx` crashes on binary image imports. Always reference static images as root-relative URL strings (`/src/assets/images/...`).
4. **Gemini 4 Carbon Strict Parameter Rules**
   - `thinking_level` accepts **only** `'low' | 'medium' | 'high'` (`'minimal'` and `'xhigh'` return HTTP `400`).
   - Do **not** pass `temperature`, `top_p`, `top_k`, `thinking_budget`, or explicit context caching.
   - Do **not** pass `max_output_tokens` on standard synchronous calls (65,536 default cap; long decode >64K requires `background: true` polling).
   - `system_instruction` and `generation_config` are **interaction-scoped** — always re-send them on every turn even when passing `previous_interaction_id`.
   - A `thought` step's `summary` is an **array** of `{ type: 'text', text: string }` objects — always map/join to string, never render raw objects.
5. **Genie 4 (`models/genie-4`) Strict Runtime & Billing Rules**
   - Requires `apiVersion: 'v1beta'` on both server minting (`getGenieAi`) and browser `GoogleGenAI` client.
   - `world_setup` MUST be the very first message sent on the session, and `world_prompt` / `reference_image` MUST NOT contain a `"type"` property (strict protobuf JSON).
   - WebRTC DataChannel payload limit is **64 KB** — `compressImageToGenieJpeg()` in `GenieWorldArtifact.tsx` center-crops to `480×270` (16:9) JPEG strictly `< 44,000` bytes before sending `reference_image`.
   - Sessions last max **120 seconds** with no session resumption.
   - **Billing Teardown**: ALWAYS call `await session.complete()` on Stop button click AND component unmount. `session.detach()` only disconnects the browser and leaves GPU generation billing running!
   - Trained inputs are strictly `key_w/a/s/d` and `arrow_up/down/left/right`; all non-movement effects must go through `steerWorld()` (repeats prompt 10× at 150ms intervals with a 2s cooldown).
6. **Nano Banana 3 (`gemini-nano-banana-3`) Rules**
   - Paid tier only; valid `imageSize` values are `'1K' | '2K' | '4K'` (never `'512'`).
   - Omit `maxOutputTokens`, `responseMimeType`, and `responseSchema`.
   - Always skip `part.thought` parts when extracting `inlineData.data`.
7. **Port & Platform Constraints**
   - App MUST listen on port `3000`. Avoid `window.alert` / `window.open` (app runs inside an AI Studio iframe). Never start dev servers via `run_command` (use `restart_dev_server`).

---

## 7. Verification Commands & Prioritized Continuation Backlog

### Standard Verification Loop
```bash
npm run lint   # TypeScript typecheck (tsc --noEmit) — or lint_applet tool
npm run build  # Production Vite build + asset copy  — or compile_applet tool
```
After `server.ts` or dependency changes, call `restart_dev_server`.

### High-Value Next Features (Suggested Continuation Backlog)
1. **Custom Art Forge Fighter Skins / Portraits**: Allow equipping a `subjectType: 'fighter'` Art Forge generation as a custom P1/P2 portrait card and tint palette inside `FightArena`.
2. **Training Mode & Hitbox Overlay**: Add a `training` `PlayMode` with regenerating HP, full 3-bar meter toggle, frame-data readout, and optional canvas hitbox/hurtbox debug overlay in `comicRenderer.ts`.
3. **Gamepad API Support**: Poll `navigator.getGamepads()` inside `FightArena.tsx`'s `requestAnimationFrame` loop and feed virtual key events into `CombatEngine` for couch 2P controller play.
4. **IndexedDB Upgrade for Artifact Shelf**: Migrate `savedArtifacts` image storage from `localStorage` (~5 MB cap, easily hit by 2K PNGs) to IndexedDB so users can keep dozens of custom stages without quota eviction.
5. **5th Elemental Fighter (e.g., Shadow / Void or Solar)**: Follow the exact 6-step Fighter Extension Recipe in [`WORKFLOW.md`](./WORKFLOW.md).
6. **Cloud Saves & Match Leaderboards (Optional)**: If cross-device accounts or online leaderboards are requested in a future turn, provision Firebase Firestore via the Firebase integration skill rather than expanding `localStorage`.
