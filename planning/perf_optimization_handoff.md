# XENOCRYPT: 60+ FPS Performance Optimization Summary & Next-Agent Handoff

> History. How it works now is in [performance.md](performance.md).

**Branch**: `perf/optimize-fps-60plus` (branched off `main` at `809b557`)
**Primary Perf Commit**: `fbe5351`: *"Optimize rendering pipeline to 120-235 FPS QHD (72-123 FPS 4K Retina) without visual or gameplay loss"*
**Status**: **Phase 1 & Phase 2 Complete & Verified**. All 9 Phase 2 opportunities plus 5 additional zero-compromise optimizations have been implemented and verified with zero visual/gameplay degradation and zero console/runtime errors. Draw calls dropped **-44% to -50%** in heavy 25-tower + multi-species + particle-burst combat (`2,106` → `1,168` in 3rd-person, `2,506` → `1,248–1,349` in tactical overview), **-93% to -95%** in Specimen Lab (`581–588` → `29–40`), geometries dropped **-45%** (`938` → `522`) with zero growth on tower placement/upgrades/bursts, and True 4K Retina (`3840×2160` Ultra) now runs cleanly end-to-end without OOM/crash.

### Important Working-Tree Notes for Next Agent
- When committing on `perf/optimize-fps-60plus`, be careful with pre-existing unstaged local edits from the user/other work:
  - `src/game/data.ts` (user emptied `SHOWCASE_LAYOUT`)
  - `src/entities/player.ts` (in-progress jump/knee/piston animation changes)
  - A single 9-line `playerRig.updateAnim(..., grounded, this.playerVelY)` hunk in `src/game/engine.ts` that pairs with `src/entities/player.ts`
- **Do NOT revert or accidentally commit** those unrelated local edits unless the user asks; keep performance commits cleanly scoped.
- Check `git status` and `git diff` before starting so you know whether those edits were since committed or merged.

---

## Final Verified Results After Phase 1 (Apple M5 Metal GPU)

**Hardware**: Apple M5 (10-core GPU, Metal 4), DELL SE2726D `2560×1440 @ 120Hz` (DPR 1) + Built-in Retina `3024×1964` (DPR 2).
*(Note: prior to commit `fbe5351`, `engine.ts` accumulated `fpsAccum += dt` where `dt = Math.min(0.05, ...)`, artificially flooring the displayed FPS HUD at `20` whenever true FPS < 20. Commit `fbe5351` fixed this to use unclamped `rawDt`.)*

### 2560×1440 DPR=1 (Main QHD 120Hz Monitor: 3.69M px)
| Scenario | Baseline | Phase 1 Optimized | Speedup |
|---|---:|---:|---:|
| **Title** | 22.9 FPS (43.6 ms) | **235.8 FPS (4.24 ms)** | **10.3×** |
| **Play-Idle** | 7.0 FPS (142.3 ms) | **179.5 FPS (5.57 ms)** | **25.6×** |
| **Play-HeavyWave + Cryo Open (31 aliens)** | 8.1 FPS (123.3 ms, 19 aliens) | **122.4 FPS (8.17 ms)** | **15.1×** |
| **Play-Tactical Overview (41 aliens)** | 18.8 FPS (53.3 ms, 24 aliens) | **132.4 FPS (7.55 ms)** | **7.0×** |
| **Specimen Lab (Stalker / Matriarch)** | n/a | **240.1 / 237.2 FPS** | n/a |
| **Upgrade Tree** | n/a | **524.8 FPS** | n/a |

### 1920×1080 DPR=2 (3840×2160 Full 4K Retina: 8.29M px)
| Scenario | Baseline | Phase 1 Optimized | Speedup |
|---|---:|---:|---:|
| **Title** | 12.4 FPS (80.3 ms) | **122.9 FPS (8.13 ms)** | **9.9×** |
| **Play-Idle** | 4.6 FPS (215.2 ms) | **89.7 FPS (11.15 ms, p95 27.5 ms)** | **19.5×** |
| **Play-HeavyWave + Cryo Open (29 aliens)** | 4.1 FPS (242.0 ms, 18 aliens) | **72.4 FPS (13.82 ms, p95 15.5 ms)** | **17.7×** |
| **Play-Tactical Overview (35 aliens)** | 10.6 FPS (94.8 ms, 20 aliens) | **88.8 FPS (11.26 ms, p95 13.0 ms)** | **8.4×** |
| **Specimen Lab (Stalker / Matriarch)** | n/a | **114.1 / 116.6 FPS** | n/a |

### Resource & Draw-Call Reductions Achieved in Phase 1
- **Active Scene `PointLight`s**: `39` → **`8`** (constant pool, zero shader recompilations when toggling `raftersGroup.visible`)
- **Visible Meshes (Play-Idle)**: `3,550` → **`762`** (**-78.5%**)
- **Shadow Casters (Play-Idle)**: `832` → **`173`** (**-79.2%**)
- **Active Shadow Lights (Gameplay)**: `2` → **`1`**
- **Geometries (with 31–41 aliens)**: `2,545+` (unbounded leak) → **`669–670`** (flatline; zero growth on spawn)
- **Console / Runtime Errors**: **`0`**

---

## What Was Already Implemented in Phase 1

1. **Dynamic Pooled `PointLight` Manager**: `src/graphics/lightPool.ts`, wired in `src/game/engine.ts`:
   - Captures all ~40 non-shadow scene `PointLight`s (dungeon sconces, conduits, room lights, chandeliers, skylights, bulkheads, interactive prop beacons, work lights, player muzzle light) as virtual lights anchored to their original parents.
   - Maps the top `8` highest-contribution in-frustum lights per frame onto a fixed pool of `8` real `THREE.PointLight`s with sticky slot assignment, smooth intensity ramp-in, room-anchor prioritization (`distance >= 40`), and instant muzzle-flash priority.
2. **Static Geometry Batcher**: `src/graphics/staticBatcher.ts`, applied in `src/world/dungeon.ts` & `src/world/props.ts`:
   - Merges static architectural geometry in `dungeon.group`, `dungeon.raftersGroup`, and `props.dressingGroup` by `(material, castShadow, receiveShadow, surfaceTags)` into baked world-space single-draw-call meshes while preserving exact UVs, PBR textures, shadows, animated nodes, and raycast surface lists (`wallSurfaces`, `ceilingSurfaces`).
   - Hoisted repeated loop-allocated materials (floor trims, pillar lamps, vault trims, skylight shafts, gantry strips, prop LEDs/bulbs/cones).
3. **Eliminated Hidden Duplicate Full-Scene Transmission Pass**: `src/entities/aliens.ts`:
   - Replaced `transmission: 0.25` on the Skitter Drone's glowing bio-sac with `transparent: true, opacity: 0.9` (preserving clearcoat & emissive glow), eliminating Three.js's automatic second full-scene opaque render + mipmap generation every frame.
4. **Alien Prototype Rigid-Bone Batching, Geometry Sharing & Material Disposal**: `src/entities/aliens.ts`, `src/game/engine.ts`:
   - Builds & batches a cached prototype per species (`body`, `head`, `innerJaw`, `legs`, `arms`, `tailSegments`), then clones instances sharing 100% of `BufferGeometry`s and static materials while cloning only per-instance status/emissive materials (disposed via `disposeAlienRig()` on death/cleanup).
   - Reduced shadow-caster overhead on thin distal tail/tentacle tip segments (`i < 2`) while retaining crisp silhouettes.
5. **Half-Resolution Bloom, Shadow Hygiene & Zero-Leak FX**: `src/game/engine.ts`, `src/world/specimenLab.ts`:
   - Runs `UnrealBloomPass` at `0.5×` resolution in both `setupComposer()` and `handleResize()` (4× fewer pixels across all 11 separable blur passes).
   - Disables `SpecimenLab` `keyLight.castShadow` outside `'lab'` mode via `lab.setActive(newMode === 'lab')`.
   - Pre-allocates shared projectile geometries and particle material cache; disposes transient projectile, beam, and lightning materials on expiry; skips ceiling raycasts when aiming downward (`dir.y <= 0.001`); removed per-frame `Vector3` allocations in `updatePlayer`, `computeAimPoint`, and `drawOverlay2D`.
   - Fixed FPS counter (`rawDt`) and added `window.__XENOCRYPT.getPerfStats()`.

---

## Phase 2: Completed Optimizations & Verified Impact

All 9 Phase 2 opportunities from the original handoff plus 5 additional zero-compromise wins discovered during profiling were implemented while preserving **100% visual quality and gameplay**.

### Implemented in Phase 2
1. **Instanced Particle Pool (`320` draw calls → `1`)**: `src/game/engine.ts`:
   - Replaced individual `THREE.Mesh` particles in `spawnDirectionalBurst`, `spawnBurst`, and `updateFX` with a single pre-allocated `THREE.InstancedMesh` (`MAX_PARTICLES = 320`, `DynamicDrawUsage`, `instanceColor` enabled) backed by flat `Float32Array` pools with swap-remove and direct 16-float matrix writes. Zero `scene.add`/`remove`, zero `Vector3`/`Mesh` allocations, **1 draw call** total.
2. **Tower Rig Prototype Caching, Batching & Disposal**: `src/entities/towers.ts`, `src/game/engine.ts`:
   - Added `WeakMap<TextureLibrary, Map<string, TowerVisualRig>>` prototype cache keyed by `${type}:${tier}`, static sub-mesh batching via `batchStaticMeshes` on `root`, `head`, `barrelGroup`, `spikeBed`, `crusherSlab`, `crusherPistons`, and `sawBlade`, geometry/material sharing across clones, and `disposeTowerRig()` called on upgrade, salvage, breach, and reset.
3. **In-Place Play HUD DOM Patching (Zero `innerHTML` Rebuilds)**: `src/ui/hud.ts`, `src/game/engine.ts`:
   - Mounts the Play HUD DOM skeleton **once** on entering `'play'` mode (`mountPlayHud`) and patches only changed text, styles, classes, and conditional slots in place (`patchPlayHud`), eliminating 12.5 Hz full `innerHTML` wipes, SVG re-parses, `JSON.stringify` hashing, and `backdrop-filter` glass teardown/recomposition. Also skips `cloneSettings()` on non-paused Play HUD snapshots.
4. **GPU Vertex-Shader Alien Tentacles (`80–84` draw calls → `2` per alien)**: `src/entities/aliens.ts`:
   - Replaced multi-segment child cylinder/sphere chains on Mind-Squid and Brood Matriarch with merged smooth tapered tentacle tubes + bioluminescent suction nodes animated via `onBeforeCompile` (`aTentacleMeta`, `aTentacleBendX`, `aTentacleBendZ`) plus matching animated `customDepthMaterial` shadow passes, shared shader programs (`customProgramCacheKey`), and full per-instance status/hit-flash support.
5. **Disabled Wasted Default-Backbuffer MSAA**: `src/game/engine.ts`:
   - Switched `WebGLRenderer` to `antialias: false` since `EffectComposer` + `OutputPass` renders into its own offscreen `HalfFloatType` target and blits a fullscreen quad (A/B verified **+10% to +17% higher FPS** across every mode on Apple M5 Metal with pixel-identical output on Medium/High/Ultra, and eliminated 3840×2160 headless Metal OOM).
6. **Gameplay Entity Isolation & Lab Shadow Hygiene**: `src/game/engine.ts`:
   - Parented all gameplay entities (`aliens`, `towers`, `projectiles`, `vortices`, `beams`, `lightnings`, `shockwaves`, `puffs`, `particles`, `decals`) under `gameplayGroup`, toggled `gameplayGroup.visible = newMode !== 'lab'`, disabled `keyDirLight.castShadow` during `'lab'` mode (eliminating a duplicate 2048×2048 shadow pass), and restored the dungeon overview camera when entering `'upgrades'` from `'lab'`.
7. **Shared Beam Geometry, Projectile Material Cache, Vortex Leak Fix & Cooled Decal Cleanup**: `src/game/engine.ts`:
   - Reused shared unit cylinder `geoBeamUnit` in `spawnBeamLine` (scaling `(radius, len, radius)`), cached opaque projectile `MeshBasicMaterial`s (`projectileMatCache`) to eliminate per-shot material churn, shared Singularity Vortex geometries/materials (fixing GPU leak on collapse), and immediately removed/disposed decal glow overlays once `coolFrac >= 1` (cutting zero-opacity transparent draw calls).
8. **GPU-Driven Spore Particles**: `src/world/dungeon.ts`:
   - Replaced CPU loop + per-frame GPU buffer upload for 420 spores with vertex attribute `aSpeed` + `uTime` in `PointsMaterial.onBeforeCompile`.
9. **Static Batching for Bulkheads, Shutter, Consoles, Chandeliers & PATCH Rig**: `src/world/dungeon.ts`, `src/world/props.ts`, `src/entities/player.ts`:
   - Shared Cryo bulkhead beacon materials and batched static frames/leaves/shutter/chandeliers + hoisted Atrium skylight shaft materials in `dungeon.ts`; batched console pedestals, turbine rotor, wheel valve, and pipe manifold in `props.ts`; batched PATCH's rigid body parts/weapons/legs and converted the 12 power-cable beads to 2 `InstancedMesh`es in `player.ts`.
10. **Bonus Discoveries Fixed**:
    - **PATCH LED Visor Canvas Upload Throttling** (`src/graphics/patchTextures.ts`): Disabled mipmaps (`generateMipmaps = false`, `LinearFilter`) and throttled 512×256 `shadowBlur` canvas redraws + GPU `texImage2D` uploads from 200+ Hz down to ~30 Hz (immediate on mood flip / active blink).
    - **Zero-Alloc `DynamicPointLightPool.update()`** (`src/graphics/lightPool.ts`): Replaced per-frame `new Array<boolean>` allocations with pre-allocated `Uint8Array` flags.
    - **True Full-Frame Draw Call Instrumentation** (`src/game/engine.ts`): Configured `renderer.info.autoReset = false` with per-frame `renderer.info.reset()` in `renderFrame()` so `getPerfStats()` reports exact total frame draw calls and triangles across shadow + main + bloom + output passes.

### Verified Resource & Draw-Call Impact (Phase 2 Before vs After: 25 Mixed Towers + Heavy Combat + Active Bursts)

| Scenario (2560×1440 High) | Draw Calls (Before → After) | Visible Meshes (Before → After) | Geometries (Before → After) | Shadow Casters / Lights |
|---|---:|---:|---:|---:|
| **Title** | 924 → **616–647** (**-33%**) | 738 → **481–497** (**-35%**) | 535 → **387** (**-28%**) | 181 → **136–145** / 1 |
| **Play-Idle** | 810 → **590–611** (**-27%**) | 757 → **495–509** (**-34%**) | 572 → **419** (**-27%**) | 170 → **125–134** / 1 |
| **Play-25Towers-Combat (+bursts)** | 2,106 → **1,168** (**-44.5%**) | 1,813 → **900** (**-50.4%**) | 929 → **514** (**-44.7%**) | 464 → **295** / 1 |
| **Play-Tactical-25Towers** | 2,506 → **1,248–1,349** (**-50%**) | 1,966 → **929–998** (**-53%**) | 932 → **516** (**-44.6%**) | 525 → **307–329** / 1 |
| **SpecimenLab-Stalker** | 513 → **58** (**-88.7%**) | 1,630 → **36** (**-97.8%**) | 938 → **522** | 463 → **8** / 2 → **1** |
| **SpecimenLab-Squid** | 581 → **29** (**-95.0%**) | 1,689 → **13** (**-99.2%**) | 938 → **522** | 472 → **2** / 2 → **1** |
| **SpecimenLab-Matriarch** | 588 → **40** (**-93.2%**) | 1,692 → **20** (**-98.8%**) | 938 → **522** | 476 → **6** / 2 → **1** |
| **UpgradeTree (from Lab)** | `visiblePointLights: 0` → **8** | Clean lit dungeon backdrop | 937 → **522** | 514 → **318** / 1 |
| **True 4K Retina 3840×2160 (Ultra)** | Crashed/OOM → **Runs cleanly (0 errors)** | **68–173 FPS** across scenes | Flatline **522** | 0 runtime/console errors |

---

## Profiling & Verification Harness (Ready to Reuse)

Local Brave Browser (Chromium 159) supports full **Apple M5 Metal WebGL** headlessly with `--use-gl=angle --use-angle=metal --disable-gpu-vsync --disable-frame-rate-limit`.

1. Start Vite dev server:
   ```bash
   npx vite --port 5179 --strictPort
   ```
2. Run the verification & screenshot script (measures FPS, avg/p50/p95 ms, `window.__XENOCRYPT.getPerfStats()`, runtime/console errors, and captures screenshots):
   ```bash
   node /Users/wernerscholtz/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d551f10d-5dcf-49b8-80d1-5a040d26216d/scratch/verify_and_screenshot.mjs http://127.0.0.1:5179/ 2560 1440 1 /tmp/xenocrypt_shots
   node /Users/wernerscholtz/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d551f10d-5dcf-49b8-80d1-5a040d26216d/scratch/verify_and_screenshot.mjs http://127.0.0.1:5179/ 1920 1080 2
   ```
   *(If the scratch script is unavailable in a future session, note that `window.__XENOCRYPT.getPerfStats()` is already built into `src/game/engine.ts` and Brave lives at `/Applications/Brave Browser.app/Contents/MacOS/Brave Browser` with Node v24 built-in `WebSocket` + `fetch` for CDP.)*
3. Always verify build + types:
   ```bash
   npm run build
   ```
4. **Gotcha to remember**: `renderer.info.render.calls` reads `1` after `composer.render()` because `OutputPass` is the final render pass and resets `renderer.info.render`. To read exact main-pass draw calls/triangles during profiling, inspect `renderer.info.render` immediately after `RenderPass.render()` (or disable `renderer.info.autoReset` and reset manually per frame).
