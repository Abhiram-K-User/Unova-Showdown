# Unova Showdown

A competitive **Generation 5 (Pokémon Black 2 & White 2)** battle simulator built around the official Pokémon Showdown rules engine (`@pkmn/sim`), featuring fair level-scaled random team generation (#001–#649), four progressive AI challengers, deterministic Daily Seeded Challenges, Showdown-style post-match battle replays, procedural HD-2D pixel move VFX, 8 painterly Unova arenas, and synthesized Web Audio SFX.

---

## Features

### Battle Engine & Team Modes
- **Authentic Gen 5 Mechanics**: Powered by `@pkmn/sim` (`gen5randombattle` / `gen5ou`), including permanent weather, Gen 5 type chart (17 types, pre-Fairy), gems, abilities, hazards, Illusion, and accurate damage calculation.
- **Fair Random Matchups**: Level-scaled Gen 1–5 (#001–#649) team generator balanced by power rating, Uber caps, and shared-weakness limits, with optional reproducible battle seeds.
- **Showdown Team Importer**: Paste any Gen 5 Pokémon Showdown export (or load the built-in Gen 5 OU sample team) to battle the AI with your own squad.
- **Daily Seeded Challenge**: Deterministic daily matchup and arena shared by date, with streak tracking, difficulty-weighted scoring, midnight reset countdown, and copyable share cards.

### Progressive AI Challengers (Web Worker)
| Challenger | Tier | Default Arena | Strategy |
| :--- | :--- | :--- | :--- |
| **Youngster** | Easy | Route 10 Meadow | Casual move selection with basic randomness |
| **Ace Trainer** | Normal | Pinwheel Forest | STAB, type matchups, and damage heuristics |
| **Subway Boss Ingo** | Hard | Battle Subway | Hazards, pivoting, setup timing, and defensive switches |
| **Champion Iris** | Master | Champion's Room | 2-ply lookahead search in a dedicated Web Worker (`ai.worker.ts`) |

### Visuals, Arenas & Audio
- **8 Procedural 5-Layer Pixel Arenas**: *Route 10 Meadow*, *Pinwheel Forest*, *Battle Subway*, *Chargestone Cavern*, *Desert Resort*, *Castelia City*, *Champion's Room*, and *Dragonspiral Peak* — with **Day / Dusk / Night** outdoor palettes, ambient life, weather tinting, and rain puddle reflections.
- **Unified Gen 5 Camera & HD-2D Move VFX**: Single-world `Viewport -> Camera -> World` architecture (HUDs stay fixed, ground never slides), paired Back-Plane (`z-8`) + Front-Plane (`z-20`) canvases, procedural pixel-art cel atlas, additive bloom, fractal branching lightning, tapered energy ribbons, anime slash smears, ground shockwaves, and 260-particle bounce physics across all 17 types.
- **Player & Opponent Team Sprite Rosters**: Live 6v6 Gen 5 pixel Pokémon sprite icons with HP bars, status indicators, fainted states, and opponent hover intel popovers.
- **Synthesized Web Audio SFX & Battle BGM**: Original procedural Web Audio API sound effects synced to impact frames, PokéAPI Pokémon cries, low-HP warning loop, Master / SFX / BGM volume controls, and 19 randomly shuffled battle soundtracks.
- **Post-Match Battle Replay**: Full Showdown-style replay player after any match ends (`Play / Pause`, `Step`, `Prev / Next Turn`, interactive event scrubber, `0.5× / 1× / 2×` speed, copy log, and `.log` file download).
- **Accessible & Viewport-Fitted**: Fits `100dvh` on desktop with zero page scroll (3-column layout on `>=1280px`), responsive mobile tabs (`<1024px`), configurable **Normal / High Speed / Instant** pacing, and full `prefers-reduced-motion` support.

---

## Keyboard Shortcuts

### During Battle
| Key | Action |
| :--- | :--- |
| `1` – `4` | Select move 1–4 |
| `Shift` + `1` – `6` | Switch to party slot 1–6 |
| `1` – `6` *(on faint)* | Send out replacement Pokémon |
| `Space` / `Enter` | Complete typewriter dialogue immediately |

### During Replay
| Key | Action |
| :--- | :--- |
| `Space` | Play / Pause |
| `←` / `→` | Previous / Next turn |
| `Home` / `End` | Jump to start / end |
| `Esc` | Exit replay |

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Zustand, Vite 8
- **Simulation**: `@pkmn/sim`, `@pkmn/dex`, `@pkmn/data`, `@pkmn/randoms`
- **Graphics & Audio**: HTML5 Canvas 2D (offscreen cel atlas + dual-plane particle engine), Web Audio API
- **Quality**: Oxlint, TypeScript strict mode (`tsc -b`), Vitest

---

## Project Structure

```text
src/
├── ai/          # Easy, Normal, Hard, and 2-ply Master AI + Web Worker client
├── audio/       # Procedural Web Audio SFX synthesizer, cries, and BGM manager
├── components/  # SetupScreen, TeamPreviewModal, BattleStage, CommandDeck, BattleLog, UI primitives
├── engine/      # BattleSession wrapper, Gen 5 DamageCalc, ProtocolParser, Gen5Data
├── graphics/    # ArenaConfig, ArenaCanvasRenderer, BattleCameraController, VfxCelAtlas, VfxPrimitives, VfxRegistry, MoveVfxCanvas, SpriteResolver
├── store/       # Zustand battle store, replayUtils, dailySeed, careerStats
├── teamgen/     # FairTeamGenerator, FairnessMetrics, TeamImporter
└── types/       # Shared battle, replay, and UI TypeScript types
tests/           # Mechanics, fairness, AI benchmarks, importer, daily, audio, VFX, and replay tests
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm

### Install & Run Locally
```bash
npm install
npm run dev
```

### Scripts
```bash
npm run dev       # Start Vite dev server
npm run lint      # Run Oxlint across the codebase
npm run build     # Type-check (tsc -b) and build production bundle
npm run preview   # Preview production build locally
npm test          # Run Vitest test suite
```

---

## Deploying to Vercel

This project is a static Vite SPA (`npm run build` outputs to `dist/`):
1. Import the repository in Vercel.
2. Framework Preset: **Vite** (Build Command: `npm run build`, Output Directory: `dist`).
3. Deploy — no server-side environment variables are required.

---

## Credits & Disclaimer

- **Original In-Project Assets**: Procedural Web Audio API sound effects, 5-layer pixel-art arenas, and HD-2D Canvas 2D move VFX cel atlas/primitives.
- **External Resources**: Battle simulation engine, Gen 5 Pokémon sprites, and battle music via [Pokémon Showdown](https://pokemonshowdown.com/); Pokémon cries via [PokéAPI](https://pokeapi.co/); typography via Google Fonts (*Inter* & *Silkscreen*).
- **Disclaimer**: Fan-made non-commercial project. Not affiliated with, endorsed, or sponsored by Nintendo, Game Freak, or The Pokémon Company.
