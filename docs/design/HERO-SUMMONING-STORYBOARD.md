# HERO SUMMONING SCENE — STORYBOARD & COMPONENT SPECIFICATION
## VACIF GALAXY HEROES 2026 — GALACTIC HERO SELECTION ARENA

---

## 1. Visual Concept & 16:9 (1920×1080) Layout Blueprint

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ ● VACIF GALAXY HEROES 2026    [ ĐANG TRIỆU HỒI / NEXT GALACTIC HERO ]   🔊 ● │
│                                                                              │
│      (Galaxy Nebula)                                       (Distant Planet)  │
│                                                                              │
│    ┌────┐   ┌─────┐        ╔═══════════════╗        ┌─────┐   ┌────┐        │
│    │Card│  │ Card │       ║   SELECTED    ║       │ Card │  │Card│        │
│    │-2  │  │  -1  │       ║   HERO CARD   ║       │  +1  │  │ +2 │        │
│    └────┘   └─────┘        ╚═══════════════╝        └─────┘   └────┘        │
│                ╲         ═══ ENERGY PLATFORM ═══         ╱                  │
│                  ═══════ ORBITAL LIGHT RINGS ═══════════                    │
│                                                                              │
│ ┌─────────────────┐    ╔═════════════════════════╗    ┌───────────────────┐ │
│ │ 👥 TỔNG NGƯỜI   │    ║      HERO SELECTED      ║    │ QUÁ TRÌNH RANDOM  │ │
│ │    CHƠI: 158    │    ╚═════════════════════════╝    │ 100% ▓▓▓▓▓▓▓▓▓▓▓▓ │ │
│ └─────────────────┘                                   └───────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Reference Resolution:** `1920×1080` (16:9), `overflow: hidden`, zero scrollbars, zero sidebar/admin UI.
- **Color Tokens:** `#050711` Void Black, `#00E5FF` Hologram Cyan, `#8B5CF6` Nebula Purple, `#D946EF` Plasma Magenta, `#F5F8FF` Stellar White.
- **Typography:** `Orbitron` (headers/hero status), `Inter` (names/departments), `JetBrains Mono` (counters/percentages).
- **Icons:** Strictly SVG icons from `lucide-react` (zero emoji).

---

## 2. Automatic Random Animation Storyboard (Backend-Authoritative)

> **Business Rule:** Backend performs uniform cryptographic random (`crypto.randomInt`) and persists the winning `PlayerSession` **before** emitting `event:hero_summoned`. Frontend animation is purely cinematic playback — no frontend random, no user Stop button.

| Phase | Time | Visual & Camera Behavior | HUD & Audio |
| --- | --- | --- | --- |
| **0. Standby (`HERO_SUMMONING`)** | Idle | Eligible `HeroCard3D` items orbit smoothly in a curved 3D arc above the glowing `EnergyPlatform`. Distant planet & nebula slowly drift. | Top: `ĐANG TRIỆU HỒI / NEXT GALACTIC HERO`. Bottom center: `SẴN SÀNG TRIỆU HỒI`. Progress: `0%`. |
| **1. Acceleration & Scan** | `0.0s – 1.6s` | Triggered automatically when `event:hero_summoned` arrives from Socket.IO. GSAP accelerates carousel rotation; `SummoningScanner` sweeps cyan holographic scan beam across cards. | Progress animates `0% → 55%`. Bottom center: `ĐANG QUÉT DANH SÁCH HERO...`. |
| **2. Smooth Deceleration** | `1.6s – 4.2s` | GSAP `power4.out` eases carousel smoothly so the **exact Backend-selected Hero Card** glides to `angle = 0` dead-center above the energy beam. | Progress animates `55% → 100%`. |
| **3. Cinematic Lock & Reveal (`HERO_ARRIVAL`)** | `4.2s – 5.0s` | Selected card scales up (`1.2x`) with intense Cyan/Purple rim glow; side cards gently dim (`opacity: 0.45`) and recede; R3F camera zooms slightly toward center; `EnergyPlatform` flares with radial particle burst. | Bottom center locks to **`HERO SELECTED`**. Progress: `100%`. `galacticAudio.playCue('summon')` plays. |
| **4. Reconnect / Emergency Pause** | Any | Reconnecting while already in `HERO_ARRIVAL` skips spin and shows persisted winner immediately at `100%` (never re-runs random). Emergency Pause freezes GSAP & Three.js cleanly. | Overlay covers stage without resetting hero. |

---

## 3. Component Specification (`apps/web/src/components/hero-summoning/`)

| Component | Responsibility |
| --- | --- |
| `EnergyPlatform.tsx` | React Three Fiber 3D scene: deep-space starfield, distant planet mesh, multi-tier circular energy pedestal, dual cyan/magenta orbital rings, vertical hologram beam, and reveal particle burst. |
| `HeroCard3D.tsx` | Angular chamfered glass card with dual cyan/purple glow border, avatar image or unified Sci-Fi Hero silhouette SVG placeholder (never emoji), large bold `fullName`, `department`, and `employeeCode` badge. |
| `HeroCarousel.tsx` | Computes curved 3D orbital positioning (`translate3d`, `rotateY`, `scale`, `opacity`, `zIndex`) for visible cards around the active `orbitPosition` driven by GSAP. |
| `SummoningScanner.tsx` | Animated cyan holographic scan line and target reticle active during Phase 1–2 scanning. |
| `HeroRevealSequence.tsx` | GSAP timeline controller managing automatic spin → decelerate → lock → reveal transitions, progress percentage updates, audio trigger, and Emergency Pause freeze/resume. |
| `HeroArrivalOverlay.tsx` | Top title frame (`ĐANG TRIỆU HỒI / NEXT GALACTIC HERO`) and bottom 3-module HUD (`TỔNG NGƯỜI CHƠI`, `HERO SELECTED` status banner, `QUÁ TRÌNH RANDOM` progress bar). |
| `HeroSelectionArena.tsx` | Top-level 16:9 arena orchestrator integrating R3F `<Canvas>` (with WebGL fallback), `EnergyPlatform`, `HeroCarousel`, `SummoningScanner`, `HeroRevealSequence`, and `HeroArrivalOverlay`. |
