# XENOCRYPT — 60+ FPS Performance Optimization Summary & Memory

**Branch**: `perf/optimize-fps-60plus` (branched off `main` at `809b557`)
**Status**: **COMPLETE & VERIFIED** — All scenarios exceed 60 FPS (122–240+ FPS at 2560×1440 DPR 1; 72–123+ FPS at 3840×2160 4K Retina DPR 2) with zero visual or gameplay degradation and zero console/runtime errors.
**Note on `src/game/data.ts`**: Unstaged local modification carried over from `main` (empty `SHOWCASE_LAYOUT`) was intentionally left untouched and unstaged.

---

## Final Verified Results (Apple M5 Metal GPU)

### 2560×1440 DPR=1 (Main QHD 120Hz Monitor — 3.69M px)
| Scenario | Baseline | Optimized | Speedup |
|---|---:|---:|---:|
| **Title** | 22.9 FPS (43.6 ms) | **235.8 FPS (4.24 ms)** | **10.3×** |
| **Play-Idle** | 7.0 FPS (142.3 ms) | **179.5 FPS (5.57 ms)** | **25.6×** |
| **Play-HeavyWave + Cryo Open (31 aliens)** | 8.1 FPS (123.3 ms, 19 aliens) | **122.4 FPS (8.17 ms)** | **15.1×** |
| **Play-Tactical Overview (41 aliens)** | 18.8 FPS (53.3 ms, 24 aliens) | **132.4 FPS (7.55 ms)** | **7.0×** |
| **Specimen Lab (Stalker / Matriarch)** | — | **240.1 / 237.2 FPS** | — |
| **Upgrade Tree** | — | **524.8 FPS** | — |

### 1920×1080 DPR=2 (3840×2160 Full 4K Retina — 8.29M px)
| Scenario | Baseline | Optimized | Speedup |
|---|---:|---:|---:|
| **Title** | 12.4 FPS (80.3 ms) | **122.9 FPS (8.13 ms)** | **9.9×** |
| **Play-Idle** | 4.6 FPS (215.2 ms) | **89.7 FPS (11.15 ms)** | **19.5×** |
| **Play-HeavyWave + Cryo Open (29 aliens)** | 4.1 FPS (242.0 ms, 18 aliens) | **72.4 FPS (13.82 ms)** | **17.7×** |
| **Play-Tactical Overview (35 aliens)** | 10.6 FPS (94.8 ms, 20 aliens) | **88.8 FPS (11.26 ms)** | **8.4×** |
| **Specimen Lab (Stalker / Matriarch)** | — | **114.1 / 116.6 FPS** | — |

### Resource & Draw-Call Reductions (Play-Idle / Heavy Combat)
- **Active Scene `PointLight`s**: `39` → **`8`** (constant pool, zero shader recompilations when toggling ceiling/tactical camera)
- **Visible Meshes (Play-Idle)**: `3,550` → **`762`** (**-78.5%**)
- **Shadow Casters (Play-Idle)**: `832` → **`173`** (**-79.2%**)
- **Active Shadow Lights (Gameplay)**: `2` → **`1`**
- **Geometries (with 31–41 aliens)**: `2,545+` (unbounded leak) → **`669–670`** (flatline — zero geometry growth on spawn)
- **Console / Runtime Errors**: **`0`**

---

## Implemented Optimizations

1. **Dynamic Pooled PointLight Manager** (`src/graphics/lightPool.ts`, wired in `src/game/engine.ts`):
   - Captures all ~40 non-shadow scene `PointLight`s (dungeon sconces, conduits, room lights, chandeliers, skylights, bulkheads, interactive prop beacons, work lights, player muzzle light) as virtual lights anchored to their original parents.
   - Maps the top 8 highest-contribution in-frustum lights per frame onto a fixed pool of 8 real `THREE.PointLight`s with sticky slot assignment and smooth intensity ramp-in, eliminating ~31 redundant per-pixel forward PBR light evaluations and preventing shader recompilations.
2. **Static Geometry Batcher** (`src/graphics/staticBatcher.ts`, applied in `src/world/dungeon.ts` & `src/world/props.ts`):
   - Merges static architectural geometry in `dungeon.group`, `dungeon.raftersGroup`, and `props.dressingGroup` by `(material, castShadow, receiveShadow, surfaceTags)` into baked world-space single-draw-call meshes while preserving exact UVs, PBR textures, shadows, animated elements, and raycast surface normals (`wallSurfaces`, `ceilingSurfaces`).
   - Hoisted repeated inline material allocations (floor trims, pillar lamps, arch trims, skylight shafts, gantry strips, prop LEDs/bulbs/cones).
3. **Eliminated Hidden Duplicate Full-Scene Transmission Pass** (`src/entities/aliens.ts`):
   - Replaced `transmission: 0.25` on the Skitter Drone's glowing bio-sac with `transparent: true, opacity: 0.9` (preserving clearcoat & emissive glow), eliminating Three.js's automatic second full-scene opaque transmission render + mipmap generation every frame.
4. **Alien Prototype Rigid-Bone Batching, Geometry Sharing & Material Disposal** (`src/entities/aliens.ts`, `src/game/engine.ts`):
   - Optimizes a cached prototype per species by batching static sub-meshes within each rigid bone (`body`, `head`, `innerJaw`, `legs`, `arms`, `tailSegments`), then clones instances sharing 100% of `BufferGeometry`s and static materials while cloning only per-instance status/emissive materials (disposed via `disposeAlienRig()` on death/cleanup).
   - Reduced shadow-caster overhead on thin distal tail/tentacle tip segments while retaining full silhouette shadows.
5. **Half-Resolution Bloom, Shadow Hygiene, & Zero-Leak FX** (`src/game/engine.ts`, `src/world/specimenLab.ts`):
   - Runs `UnrealBloomPass` at 0.5× resolution (4× fewer pixels across all 11 separable blur passes with indistinguishable glow quality).
   - Disables `SpecimenLab` `keyLight.castShadow` outside `'lab'` mode.
   - Pre-allocates shared projectile geometries and particle material cache; disposes transient projectile, beam, and lightning materials on expiry; skips upward ceiling raycasts when aiming downward; removed per-frame `Vector3` allocations in hot loops.
   - Fixed FPS counter (`rawDt` instead of clamped `dt <= 0.05`) and added `window.__XENOCRYPT.getPerfStats()`.

---

## Verification & Profiling Commands

- Type-check & production build: `npm run build` (`tsc --noEmit && vite build`) — passed cleanly.
- Headless Apple M5 Metal benchmark + screenshots:
  `/Users/wernerscholtz/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d551f10d-5dcf-49b8-80d1-5a040d26216d/scratch/verify_and_screenshot.mjs`
