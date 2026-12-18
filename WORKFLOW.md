# Ink Kombat — Dynamic Workflow Guide

This document covers the two dynamic workflows that power **Ink Kombat**:
1. **[Part 1: Multi-Artifact Dynamic Workplace Dataflow](#part-1-multi-artifact-dynamic-workplace-dataflow)** — how the live fight arena and companion AI artifacts dynamically exchange state, artwork, telemetry, and keyboard ownership at runtime.
2. **[Part 2: Dynamic Agent Continuation & Extension Workflow](#part-2-dynamic-agent-continuation--extension-workflow)** — the repeatable engineering loop and step-by-step recipes for safely adding fighters, stages, Gemini routes, or new studio tabs without breaking project invariants.

> For system architecture, exact API schemas, and solved gotchas, see [`HANDOVER.md`](./HANDOVER.md). For setup and player controls, see [`README.md`](./README.md).

---

## Part 1: Multi-Artifact Dynamic Workplace Dataflow

`src/App.tsx` acts as the single reactive hub coordinating the primary **Fight Arena** and the four companion dock artifacts (**Art Forge**, **Playable World**, **Strategist**, **Artifact Shelf**).

### Live Cross-Artifact Choreography

```text
                       ┌────────────────────────────────────┐
                       │         src/App.tsx (Hub)          │
                       │  • p1Fighter / p2Fighter           │
                       │  • splitPercent (42–76%) / Fullscr │
                       │  • customStageUrl / Name           │
                       │  • worldSeedImage / Prompt         │
                       │  • genieActive (Keyboard Lock)     │
                       │  • latestMatchSummary / Pulse      │
                       │  • savedArtifacts / matchHistory   │
                       └───────┬──────────┬──────────┬──────┘
                               │          │          │
        ┌──────────────────────┘          │          └──────────────────────┐
        ▼                                 ▼                                 ▼
┌───────────────────┐          ┌─────────────────────┐           ┌────────────────────┐
│  ArtForgeArtifact │          │     FightArena      │           │ StrategistArtifact │
│  (Nano Banana 3)  │          │  (60fps 2P Engine)  │           │ (Carbon + Flash)   │
└─┬───────────────┬─┘          └─┬─────────────────┬─┘           └─┬────────────────┬─┘
  │               │              │                 │               │                │
  │ Equip Stage   │ Explore in   │ Round End       │ Match End     │ Save Dossier   │ Refresh
  │               │ World        │ (auto-triggers) │               │                │ Callout
  ▼               ▼              ▼                 ▼               ▼                ▼
FightArena   GenieWorld     POST /commentary   matchHistory    ArtifactShelf   FightArena
(switches to (switches tab, (mode:'pulse' →    (localStorage)  (localStorage)  (updates top
custom_forge auto-crops     Flash Lite ticker  + feeds Carbon                   ticker banner)
stage live)  480×270 <44KB) + latestSummary)   Strategist ctx
```

### Key Runtime Handoffs & Arbitration Rules

1. **Art Forge → Live Fight Stage (`handleEquipStage`)**
   - Clicking **Equip as Fight Stage** (in `ArtForgeArtifact` or `ArtifactShelf`) sets `customStageUrl` and `customStageName` in `App.tsx`.
   - `FightArena` watches `customStageUrl`, switches `selectedStageId` to `'custom_forge'`, preloads the image into `bgImgRef`, and immediately renders it cover-fit inside `comicRenderer.ts` without restarting the active round.
2. **Art Forge → Playable World Seed (`handleSendToWorld`)**
   - Clicking **Explore in World** stores `worldSeedImage` + `worldSeedPrompt`, exits fullscreen fight mode, and switches `activeTab` to `'world'`.
   - When the user clicks **Launch Playable World**, `GenieWorldArtifact` runs `compressImageToGenieJpeg()` to center-crop the seed into a `480×270` (16:9) JPEG strictly under `44,000` bytes (staying safely under WebRTC's 64 KB DataChannel limit) before emitting the initial `world_setup` event.
3. **Keyboard Focus Arbitration (`genieActive` & Input Guards)**
   - Both `FightArena` (`WASD` + Arrows for 2P movement) and `GenieWorldArtifact` (`WASD` + Arrows for first-person world navigation) listen on `window`.
   - Whenever Genie 4 enters `status === 'live'`, it fires `onActiveChange(true)` → `App.tsx` passes `keyboardLockedByExternal={genieActive}` to `FightArena`, completely muting combat keystrokes until the Genie session stops or completes.
   - `FightArena` also ignores keydowns whenever `moveListOpen === true` or `e.target` is an `INPUT`, `TEXTAREA`, `SELECT`, or `contentEditable` element.
4. **Combat Telemetry → Live AI Commentary & Deep Strategy**
   - On every round completion, `CombatEngine` invokes `onRoundFinished`, which updates `latestMatchSummary` and fires a non-blocking `POST /api/gemini/commentary` (`mode: 'pulse'`, `gemini-3.5-flash-lite`) to refresh the arena announcer banner.
   - `latestMatchSummary`, `p1Fighter`, and `p2Fighter` automatically flow into `StrategistArtifact`, grounding Turn 1 of any **Gemini 4 Carbon** (`High Thinking` / `Combo Architect` / `Rival Lore`) analysis in the live matchup.
   - Switching Strategist modes resets `activeInteractionId` so follow-up threads never mix incompatible system instructions.
5. **Responsive Split-Pane Layout**
   - Pointer dragging on the vertical separator clamps `splitPercent` between `42%` and `76%` (`64%` default). Quick presets snap to `65/35` (`64`) or `50/50` (`50`). On `< lg` viewports, the workspace stacks vertically (`flex-col lg:flex-row`).

---

## Part 2: Dynamic Agent Continuation & Extension Workflow

### The 6-Step Agent Iteration Loop

```text
  1. ORIENT       Read HANDOVER.md + inspect target files only (never guess)
        │
        ▼
  2. PLAN         Identify exact files, API/model constraints, & UI impact
        │
        ▼
  3. IMPLEMENT    Make surgical edits; keep server secrets in server.ts only
        │
        ▼
  4. VERIFY       Run lint_applet (tsc --noEmit) + compile_applet (vite build)
        │
        ▼
  5. RUNTIME      If server.ts or package.json changed → restart_dev_server
        │
        ▼
  6. SYNC DOCS    Update HANDOVER.md (and README.md if controls/roster changed)
```

### Pre-Flight Checklist Before Every Code Change
- [ ] **Never touch `/vite.config.ts`** (preserves `DISABLE_HMR` and `copy-unbundled-src-assets`).
- [ ] **Preserve Vite 8 WebSocket binding in `/server.ts`**: `httpServer = http.createServer(app)`, `ws: { server: httpServer }`, `allowedHosts: true`, `hmr: false`.
- [ ] **Keep all Gemini API calls server-side** except Genie 4's browser WebRTC client (which uses **only** the server-minted ephemeral `authToken`).
- [ ] **Never import image files in `/server.ts`** — reference `/src/assets/images/...` URLs as plain strings.
- [ ] **Verify Gemini model rules** (Section 6 of [`HANDOVER.md`](./HANDOVER.md)) before editing any model ID or config block.

---

### Extension Playbooks (Concrete Recipes)

#### Recipe A: Adding a 5th Elemental Fighter
1. **Generate Portrait**: Create a cel-shaded portrait in `/src/assets/images/` (reference as `/src/assets/images/<file>.jpg`).
2. **Types (`/src/types/game.ts`)**: Add the new ID to `FighterId` and (if new element) add the element to `ElementType`.
3. **Roster Data (`/src/data/fighters.ts`)**: Add the complete `FighterProfile` entry to `FIGHTERS` and append it to `FIGHTER_LIST` (stats, `moves[]`, `finisherP1Seq`, `finisherP2Seq`, `finisherSequenceLabels`).
4. **Combat Behavior (`/src/engine/combatEngine.ts`)**: Add the fighter's projectile speed/flags, special movement/hitbox properties, and super behavior in the elemental/fighter switch blocks.
5. **Visuals (`/src/engine/comicRenderer.ts`)**: Add distinctive headgear/weapon silhouette, projectile draw style, and finisher visual effect for the new `ElementType` / `FighterId`.
6. **Strategist Context (`/server.ts`)**: Update the `Roster:` context string in `POST /api/gemini/strategist` so **Gemini 4 Carbon** knows the new fighter's kit.

#### Recipe B: Adding a New Tournament Stage Preset
1. **Optional Backdrop**: Save a 16:9 comic backdrop to `/src/assets/images/` (or omit `imageUrl` to use the procedural renderer).
2. **Stage Data (`/src/data/fighters.ts`)**: Append a new `StagePreset` object to `STAGE_PRESETS` including `skyTop`, `skyBottom`, `accentColor`, `floorColor`, and a first-person `geniePrompt`.
3. **Procedural Fallback (`/src/engine/comicRenderer.ts`)**: Optionally add a custom architectural silhouette branch for the new stage `id` when no `imageUrl` is loaded.
4. **Automatic Wiring**: Both `FightArena` (stage selector) and `GenieWorldArtifact` (realm presets) read directly from `STAGE_PRESETS`—no extra wiring needed.

#### Recipe C: Adding a New Gemini 4 Carbon Route
1. **Reuse `runCarbonInteraction()` in `/server.ts`**: It already enforces `model: 'gemini-4-carbon'`, `normalizeCarbonThinkingLevel()` (`'low' | 'medium' | 'high'`), re-sends `system_instruction` & `generation_config` every turn, chains `previous_interaction_id`, and safely extracts `thoughtSummary` from `step.summary[]`.
2. **Validate Request Inputs**: Reject empty prompts (`400`), sanitize `previousInteractionId`, and wrap in `try/catch` using `formatApiError(err)`.
3. **Do NOT Pass Unsupported Params**: Never add `temperature`, `top_p`, `top_k`, `thinking_budget`, or `'minimal'`/`'xhigh'` thinking levels.
4. **Restart & Verify**: Run `lint_applet` + `compile_applet`, then `restart_dev_server`.

#### Recipe D: Adding a New Companion Studio Artifact Tab
1. **Types (`/src/types/game.ts`)**: Add the new tab key to `CompanionArtifactTab` (and extend `SavedArtifact['kind']` if it saves to the Artifact Shelf).
2. **Component (`/src/components/<NewArtifact>.tsx`)**: Keep the root container `flex flex-col h-full min-h-0 overflow-y-auto p-4 space-y-4` to match the split-pane scroll behavior and ink-comic palette (`#0D0F14` / `#151923` / `#2B3245` / `#E11D48`).
3. **Wire in `/src/App.tsx`**:
   - Add the tab button to the companion dock switcher (keep the top header clean and single-line).
   - Render `<NewArtifact />` inside the active companion body container.
   - If the new artifact captures `WASD` or Arrow keys, expose an `onActiveChange` callback and OR it into `keyboardLockedByExternal` on `<FightArena />`.
4. **Verify**: Check both `65/35` split, `50/50` split, and Fullscreen Fight toggle; run `lint_applet` + `compile_applet`.
