# INK KOMBAT

**A bold-ink, cel-shaded 2-player fighting game paired with a resizable Multi-Artifact Dynamic AI Studio.**

Fight head-to-head on a shared keyboard (or spar against a 3-tier CPU AI) with elemental projectiles, directional combo sequences, a 3-bar Energy Meter, and dramatic Finishing Moves—while seamlessly forging custom cel-shaded battle arenas, stepping inside live 720p playable worlds, and consulting a multi-turn tactical strategist in the companion dock.

> **For contributors & coding agents**: Read [`HANDOVER.md`](./HANDOVER.md) for the complete technical architecture, API contracts, and runtime gotchas, and [`WORKFLOW.md`](./WORKFLOW.md) for the live Multi-Artifact Dynamic Workplace dataflow and step-by-step extension playbooks.

---

## Key Features

### 2-Player Cel-Shaded Combat Engine
- **60fps HTML5 2D Canvas Engine (`960×540`)** with bold comic ink outlines, articulated fighters, hit-stop, screen shake, elemental particles, comic impact stamps, and procedural Web Audio combat FX.
- **2P Versus & 1P vs CPU Sparring** (`Novice`, `Veteran`, `Grandmaster`) across Best-of-3 rounds.
- **3-Bar Energy Meter (`0–300`)**: Builds when landing hits *and* taking damage. Spend **1 bar** on armored/enhanced EX Specials, **2 bars** on a mid-combo **Combo Breaker**, or **3 bars** on a cinematic **Super Art**.
- **Directional Input Buffer (680ms)**: Execute specials either with quick arcade buttons or classic directional sequences (`↓ → + Light`, `← → + Heavy`, `↓ ↓ + Special`).
- **`FINISH THEM!` Window**: Land your character's Finishing Move sequence (or instant Finisher key) during the 5-second match-point window for a dramatic ink-comic finisher sequence.

### Resizable Multi-Artifact Dynamic Studio
Drag the split-pane divider (`42%–76%`), snap to `65/35` or `50/50`, or click **Fullscreen Fight** at any time:
- **Comic Art & Stage Forge (`gemini-nano-banana-3`)**: Generate cel-shaded stages, fighters, or comic covers across **8 aspect ratios** (`1:1`, `2:3`, `3:2`, `3:4`, `4:3`, `9:16`, `16:9`, `21:9`) at `1K` or `2K`, then **Equip as Fight Stage** directly inside the live match or **Explore in World**.
- **Playable Realm Explorer (`models/genie-4`)**: Mint an ephemeral WebRTC session to walk through tournament realms—or your own Art Forge creations—in real-time 720p with `WASD` + Arrow navigation and mid-session world steering.
- **Grandmaster Strategist (`gemini-4-carbon` & `gemini-3.5-flash-lite`)**:
  - Automatic sub-second post-round announcer callouts and tactical tips (`gemini-3.5-flash-lite`).
  - Stateful multi-turn **High Thinking** matchup breakdowns, **Combo Architect** blueprints, and **Rival Lore** intros powered by **`gemini-4-carbon`** over the Interactions API with tunable `Low` / `Medium` / `High` thinking effort and expandable reasoning summaries.
- **Artifact Shelf**: Local library of saved artworks, strategy dossiers, and match history (`localStorage`).

---

## Fighter Roster

| Warrior | Archetype | Max HP | Projectile | Special | Super Art (3 Bars) | Finisher (`FINISH THEM!`) |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **IGNIS** | Crimson Flame Shinobi | 1000 | Hellfire Kunai | Blazing Teleport Uppercut | Cinder Storm Barrage | **INFERNAL ECLIPSE** |
| **FROSTVEIL** | Glacial Cryo Ronin | 1000 | Cryo Ice Lance *(1.1s Freeze)* | Glacial Razor Slide | Permafrost Sever | **ABSOLUTE ZERO SHATTER** |
| **VOLT-SHOGUN** | Tempest Storm Monk | 960 | Arc Lightning Bolt | Storm Torpedo Rush | Tempest Overdrive | **HEAVEN'S WRATH** |
| **TERRAKHAN** | Obsidian Earth Titan | 1120 | Seismic Boulder Toss | Tectonic Quake Stomp *(Unblockable)* | Obsidian Cataclysm | **CONTINENTAL CRUSH** |

---

## Controls & Combat Reference

### Shared Keyboard Controls
| Action | Player 1 (Left) | Player 2 (Right) |
| :--- | :---: | :---: |
| **Move Left / Right** | `A` / `D` | `←` / `→` |
| **Jump / Crouch** | `W` / `S` | `↑` / `↓` |
| **Light Attack** | `F` | `J` or `1` |
| **Heavy Attack** | `G` | `K` or `2` |
| **Block / Combo Breaker (2 Bars)** | `H` | `L` or `3` |
| **Elemental Projectile** | `R` | `U` or `4` |
| **Signature Special** | `T` | `I` or `5` |
| **Super Art (3 Bars) / Finisher** | `Y` | `O` or `6` |
| **Pause Match** | `Esc` | `Esc` |

### Directional Combos & Finishers
- **Boosted Projectile**: `↓ → + Light` (P1: `S → D + F` · P2: `↓ → ← + J`)
- **Signature Special (auto-EX with ≥ 1 Bar)**: `← → + Heavy` (P1: `A → D + G` · P2: `→ → ← + K`)
- **EX Special (1 Bar)**: `↓ ↓ + Special` (P1: `S → S + T` · P2: `↓ → ↓ + I`)
- **Finishing Moves** *(during 5s `FINISH THEM!` window, or press `Y` / `O` directly)*:
  - **Ignis**: `S → D → Y` (P1) · `↓ → ← → O` (P2)
  - **Frostveil**: `S → A → Y` (P1) · `↓ → → → O` (P2)
  - **Volt-Shogun**: `W → S → Y` (P1) · `↑ → ↓ → O` (P2)
  - **Terrakhan**: `S → S → Y` (P1) · `↓ → ↓ → O` (P2)

---

## Tech Stack & AI Models

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 7, Vite 8, Tailwind CSS v4, Lucide Icons, HTML5 2D Canvas, Web Audio API |
| **Backend** | Express 4 + Node HTTP server (`server.ts`, port `3000`) serving API proxies & Vite middleware |
| **Gemini SDK** | `@google/genai ^3.9.0` |
| **Deep Strategy, Combos & Lore** | `gemini-4-carbon` via **Interactions API** (`ai.interactions.create`) |
| **Post-Round Announcer Pulse** | `gemini-3.5-flash-lite` via `ai.models.generateContent` |
| **Comic Art & Stage Generation** | `gemini-nano-banana-3` via `ai.models.generateContent` (`imageConfig`) |
| **Live 720p Interactive Realms** | `models/genie-4` (`v1beta` server-minted ephemeral tokens + browser WebRTC) |

---

## Getting Started

### Prerequisites
- **Node.js 20+**
- A **Gemini API Key** (`GEMINI_API_KEY`). Note: **Nano Banana 3** (`gemini-nano-banana-3`) and **Genie 4** (`models/genie-4`) require a billing-enabled paid Gemini API key.

### Local Setup
1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env` and add your key:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   ```
3. **Start the full-stack dev server** (Express + Vite middleware on `http://localhost:3000`):
   ```bash
   npm run dev
   ```

### Available Scripts
| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Run `tsx server.ts` on port `3000` (API routes + Vite 8 SPA middleware) |
| `npm run lint` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run build` | Build production frontend into `dist/` and copy `src/assets` |
| `npm start` | Start production Node server (`node server.ts`) serving `dist/` |
| `npm run clean` | Remove `dist/` build output |

---

## Documentation Index

- **[`HANDOVER.md`](./HANDOVER.md)** — Complete technical handover brief (module map, exact `/api/*` request/response contracts, combat invariants, `localStorage` schema, critical gotchas, and continuation backlog).
- **[`WORKFLOW.md`](./WORKFLOW.md)** — Dynamic workflow guide covering both the live **Multi-Artifact Dynamic Workplace** choreography and repeatable **Agent Extension Playbooks** (adding fighters, stages, Gemini routes, or companion studio tabs).
