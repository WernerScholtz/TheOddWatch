# XENOCRYPT — 60+ FPS Performance Optimization Summary & Next-Agent Handoff

**Branch**: `perf/optimize-fps-60plus` (branched off `main` at `809b557`)
**Primary Perf Commit**: `fbe5351` — *"Optimize rendering pipeline to 120-235 FPS QHD (72-123 FPS 4K Retina) without visual or gameplay loss"*
**Status**: **Phase 1 Complete & Verified** — All tested scenarios exceed 60 FPS (**122–240+ FPS** at 2560×1440 DPR 1; **72–123+ FPS** at 3840×2160 4K Retina DPR 2) with zero visual/gameplay degradation and zero console/runtime errors. Phase 2 opportunities (late-wave combat scaling, tower caching, HUD DOM patching, 4K Retina `p95` pacing) are documented in detail below for the next agent to pick up cleanly.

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

### 2560×1440 DPR=1 (Main QHD 120Hz Monitor — 3.69M px)
| Scenario | Baseline | Phase 1 Optimized | Speedup |
|---|---:|---:|---:|
| **Title** | 22.9 FPS (43.6 ms) | **235.8 FPS (4.24 ms)** | **10.3×** |
| **Play-Idle** | 7.0 FPS (142.3 ms) | **179.5 FPS (5.57 ms)** | **25.6×** |
| **Play-HeavyWave + Cryo Open (31 aliens)** | 8.1 FPS (123.3 ms, 19 aliens) | **122.4 FPS (8.17 ms)** | **15.1×** |
| **Play-Tactical Overview (41 aliens)** | 18.8 FPS (53.3 ms, 24 aliens) | **132.4 FPS (7.55 ms)** | **7.0×** |
| **Specimen Lab (Stalker / Matriarch)** | — | **240.1 / 237.2 FPS** | — |
| **Upgrade Tree** | — | **524.8 FPS** | — |

### 1920×1080 DPR=2 (3840×2160 Full 4K Retina — 8.29M px)
| Scenario | Baseline | Phase 1 Optimized | Speedup |
|---|---:|---:|---:|
| **Title** | 12.4 FPS (80.3 ms) | **122.9 FPS (8.13 ms)** | **9.9×** |
| **Play-Idle** | 4.6 FPS (215.2 ms) | **89.7 FPS (11.15 ms, p95 27.5 ms)** | **19.5×** |
| **Play-HeavyWave + Cryo Open (29 aliens)** | 4.1 FPS (242.0 ms, 18 aliens) | **72.4 FPS (13.82 ms, p95 15.5 ms)** | **17.7×** |
| **Play-Tactical Overview (35 aliens)** | 10.6 FPS (94.8 ms, 20 aliens) | **88.8 FPS (11.26 ms, p95 13.0 ms)** | **8.4×** |
| **Specimen Lab (Stalker / Matriarch)** | — | **114.1 / 116.6 FPS** | — |

### Resource & Draw-Call Reductions Achieved in Phase 1
- **Active Scene `PointLight`s**: `39` → **`8`** (constant pool, zero shader recompilations when toggling `raftersGroup.visible`)
- **Visible Meshes (Play-Idle)**: `3,550` → **`762`** (**-78.5%**)
- **Shadow Casters (Play-Idle)**: `832` → **`173`** (**-79.2%**)
- **Active Shadow Lights (Gameplay)**: `2` → **`1`**
- **Geometries (with 31–41 aliens)**: `2,545+` (unbounded leak) → **`669–670`** (flatline — zero growth on spawn)
- **Console / Runtime Errors**: **`0`**

---

## What Was Already Implemented in Phase 1

1. **Dynamic Pooled `PointLight` Manager** — `src/graphics/lightPool.ts`, wired in `src/game/engine.ts`:
   - Captures all ~40 non-shadow scene `PointLight`s (dungeon sconces, conduits, room lights, chandeliers, skylights, bulkheads, interactive prop beacons, work lights, player muzzle light) as virtual lights anchored to their original parents.
   - Maps the top `8` highest-contribution in-frustum lights per frame onto a fixed pool of `8` real `THREE.PointLight`s with sticky slot assignment, smooth intensity ramp-in, room-anchor prioritization (`distance >= 40`), and instant muzzle-flash priority.
2. **Static Geometry Batcher** — `src/graphics/staticBatcher.ts`, applied in `src/world/dungeon.ts` & `src/world/props.ts`:
   - Merges static architectural geometry in `dungeon.group`, `dungeon.raftersGroup`, and `props.dressingGroup` by `(material, castShadow, receiveShadow, surfaceTags)` into baked world-space single-draw-call meshes while preserving exact UVs, PBR textures, shadows, animated nodes, and raycast surface lists (`wallSurfaces`, `ceilingSurfaces`).
   - Hoisted repeated loop-allocated materials (floor trims, pillar lamps, vault trims, skylight shafts, gantry strips, prop LEDs/bulbs/cones).
3. **Eliminated Hidden Duplicate Full-Scene Transmission Pass** — `src/entities/aliens.ts`:
   - Replaced `transmission: 0.25` on the Skitter Drone's glowing bio-sac with `transparent: true, opacity: 0.9` (preserving clearcoat & emissive glow), eliminating Three.js's automatic second full-scene opaque render + mipmap generation every frame.
4. **Alien Prototype Rigid-Bone Batching, Geometry Sharing & Material Disposal** — `src/entities/aliens.ts`, `src/game/engine.ts`:
   - Builds & batches a cached prototype per species (`body`, `head`, `innerJaw`, `legs`, `arms`, `tailSegments`), then clones instances sharing 100% of `BufferGeometry`s and static materials while cloning only per-instance status/emissive materials (disposed via `disposeAlienRig()` on death/cleanup).
   - Reduced shadow-caster overhead on thin distal tail/tentacle tip segments (`i < 2`) while retaining crisp silhouettes.
5. **Half-Resolution Bloom, Shadow Hygiene & Zero-Leak FX** — `src/game/engine.ts`, `src/world/specimenLab.ts`:
   - Runs `UnrealBloomPass` at `0.5×` resolution in both `setupComposer()` and `handleResize()` (4× fewer pixels across all 11 separable blur passes).
   - Disables `SpecimenLab` `keyLight.castShadow` outside `'lab'` mode via `lab.setActive(newMode === 'lab')`.
   - Pre-allocates shared projectile geometries and particle material cache; disposes transient projectile, beam, and lightning materials on expiry; skips ceiling raycasts when aiming downward (`dir.y <= 0.001`); removed per-frame `Vector3` allocations in `updatePlayer`, `computeAimPoint`, and `drawOverlay2D`.
   - Fixed FPS counter (`rawDt`) and added `window.__XENOCRYPT.getPerfStats()`.

---

## Phase 2 — Remaining Optimization Opportunities (Left on the Table)

All items below preserve **100% visual quality and gameplay**. Ordered by impact (especially for late-wave combat with 25–40 placed towers, 40+ aliens, active gunfire/explosions, and 4K Retina `p95` frame pacing).

### High Impact (Combat & Late-Wave Scaling)

1. **Instanced Particle Pool (`320` draw calls → `1`)**
   - **Where**: `src/game/engine.ts` (`spawnDirectionalBurst` ~L4633, `spawnBurst` ~L4654, `updateFX` ~L5106).
   - **Issue**: Active explosions/sparks/hits add up to **320 individual `THREE.Mesh`es** to `this.scene`, causing up to 320 draw calls plus per-burst scene-graph add/remove churn.
   - **Fix**: Replace with a single pre-allocated `THREE.InstancedMesh(this.geoParticle, sharedWhiteBasicMat, 320)` (`frustumCulled = false`, `instanceMatrix.setUsage(THREE.DynamicDrawUsage)`, `instanceColor` enabled). Maintain a compact active-slot list/swap-remove pool, set `mesh.count = activeCount`, and write matrices + colors into the instanced buffers each frame. Zero scene add/remove, **1 draw call** total.

2. **Tower Rig Prototype Caching, Batching & Disposal**
   - **Where**: `src/entities/towers.ts` (`createTowerRig` L21), `src/game/engine.ts` (tower placement, upgrade, sell, breach removal).
   - **Issue**: Every placed or upgraded tower constructs brand-new geometries & materials (~47 geometry/material allocations in `towers.ts`) and never disposes them when sold, upgraded, or breached. Also, our Phase 1 benchmark ran with `SHOWCASE_LAYOUT = []` (0 towers), so heavy tower setups (25–40 floor/wall/ceiling towers) haven't been stress-tested yet.
   - **Fix**: Apply the exact same prototype-batching + clone + disposal pattern we built for aliens (`WeakMap<TextureLibrary, Map<string, TowerVisualRig>>` keyed by `${type}:${tier}`):
     - Batch static sub-meshes on `root` (excluding `head`, `barrelGroup`, `spikeBed`, `crusherSlab`, `crusherPistons`, `sawBlade`, `haloRings`) and on `head` (excluding animated sub-parts) via `batchStaticMeshes`.
     - Share 100% of geometries and static materials (`steelMat`, `darkMetal`, `armorMat`); clone only `accentMat` if mutated per-instance, and add `disposeTowerRig(rig)` called on upgrade/sell/breach/reset.
   - **Benchmark tip**: Extend the benchmark script to place ~25 mixed floor/wall/ceiling towers (barricades, sentries, arc pylons, cryo vents, rail obelisks, spikes, wall blades/flames, ceiling lasers/crushers) while waves + gunfire are active!

3. **Eliminate Full-HUD `innerHTML` Rebuilds & Audit `backdrop-filter` Re-Compositing**
   - **Where**: `src/ui/hud.ts` (`renderPlayHud` / `contentEl.innerHTML` at L446, L650, L859, L921, L969, L1007), `src/styles.css` (14 `backdrop-filter: blur(8px..14px)` rules).
   - **Issue**: Whenever *any* combat field changes (scrap, kills, combo, enemiesAlive, boss HP, hitMarker, damageFlash — up to 12.5×/sec in combat), `HudRenderer` wipes and re-parses `this.contentEl.innerHTML` (including inline SVG portraits) across 14 `backdrop-filter` glass layers composited over the WebGL canvas. This causes main-thread DOM/style/layout churn and Chromium/Metal backdrop-blur invalidation spikes (likely contributing to the `p95: 27.5 ms` jitter in Play-Idle on 4K Retina).
   - **Fix**:
     - Build the Play HUD DOM skeleton **once** when entering `'play'` mode, cache element references (scrap, wave, core HP/shield bars, hostiles, boss bar, banner, hitmarker, damage flash, build/weapon active classes, radio card, prop prompt), and patch only changed `textContent` / `style.width` / `classList` in place!
     - Measure frame time with/without `backdrop-filter` on small always-on HUD badges; keep blur where visually impactful (e.g. modals/radio card) or keep all of them if DOM patching alone already flattens `p95`.

4. **Skinned or Shader-Animated Alien Tentacles**
   - **Where**: `src/entities/aliens.ts` (`makeSegmentedTentacle` L98, `buildMindSquid`, `buildBroodMatriarch`).
   - **Issue**: Even after rigid-bone batching, each Mind-Squid still emits ~60 draw calls (6 tentacles × 6 segments + glow nodes) and each Brood Matriarch ~76 draw calls (8 × 6 + nodes). That's why `visibleMeshes` jumped from `762` (Play-Idle) to `1,493–1,831` with 31–41 aliens.
   - **Fix**: Replace per-segment child meshes with either a single `THREE.SkinnedMesh` per tentacle cluster (1 draw call for all 6/8 tentacles!) or a merged tentacle geometry using a lightweight `onBeforeCompile` vertex-shader wave driven by vertex-encoded tentacle phase + arc-length `t` (zero JS bone math AND 1 draw call for all tentacles + 1 draw call for all glow suckers!).

### Medium Impact (4K Retina Fill-Rate & Mode Hygiene)

5. **Disable Wasted Default-Backbuffer MSAA When `EffectComposer` Is Active**
   - **Where**: `src/game/engine.ts` (`new THREE.WebGLRenderer({ antialias: true, ... })` ~L455, `setupComposer()`).
   - **Issue**: `EffectComposer` + `OutputPass` renders the scene into its own offscreen `WebGLRenderTarget` and blits a fullscreen quad to the canvas. Having `antialias: true` on the default WebGL backbuffer allocates an unused full-resolution (up to 3840×2160) MSAA backbuffer and resolve pass on top of the composer's MSAA target.
   - **Fix**: Initialize `WebGLRenderer` with `antialias: false` when using `EffectComposer` (keeping `samples: 4` MSAA on the composer's `WebGLRenderTarget` so edges stay equally crisp), and only fall back cleanly if composer fails. Also inspect `composer.renderTarget1.samples` in Three.js r172 to verify whether `samples: 2` vs `samples: 4` on 4K Retina improves `p95` with zero visible aliasing difference.

6. **Hide Gameplay Entities in Specimen Lab Mode**
   - **Where**: `src/game/engine.ts` (`setMode` ~L940).
   - **Issue**: `setMode('lab')` sets `this.dungeon.group.visible = false` and `this.playerRig.root.visible = false`, but active `aliens`, `towers`, `projectiles`, `vortices`, `beams`, `particles`, and `decals` are attached directly to `this.scene`, so they remain visible (`visibleMeshes: 1,494`, `shadowCasters: 479`) and still get submitted to the shadow pass during Specimen Lab!
   - **Fix**: Parent all gameplay entities under a single `private gameplayGroup = new THREE.Group()` and toggle `this.gameplayGroup.visible = newMode !== 'lab'` in `setMode()`. Also ensure `UpgradeTree` mode resets/preserves camera cleanly if entered from `'lab'` (currently `lab -> upgrades` left camera at `z = -140`, resulting in `visiblePointLights: 0` in the UpgradeTree background).

7. **Shared Unit-Length Geometry for Beams & Pooled Decals**
   - **Where**: `src/game/engine.ts` (`spawnBeamLine` ~L3869, `spawnSurfaceMark` ~L4039).
   - **Issue**: `spawnBeamLine` allocates & disposes a new `CylinderGeometry(radius, radius, len, 6, 1, true)` on every sentry/rail/laser shot. `decals` allows up to 96 marks × 2 meshes (base + cooling glow = up to 192 transparent draw calls).
   - **Fix**: Use one shared unit cylinder `CylinderGeometry(1, 1, 1, 6, 1, true)` and set `mesh.scale.set(radius, len, radius)` in `spawnBeamLine` (don't dispose the shared geo in `updateFX`!). For decals, consider lowering active glow-layer cap or pooling meshes/materials.

### Smaller / Cleanup Wins

8. **GPU-Driven Spore Particles**
   - **Where**: `src/world/dungeon.ts` (`sporeCount = 420` at L1742, CPU loop at L1913).
   - **Issue**: Loops over 420 particles on CPU and uploads `position` buffer to GPU (`attr.needsUpdate = true`) every frame.
   - **Fix**: Store per-particle `aSpeed` attribute and animate `y = mod(position.y + uTime * aSpeed + 3.0, 14.5) - 3.0` in a tiny `ShaderMaterial` / `onBeforeCompile` — zero CPU loop and zero buffer upload per frame.

9. **Batch Static Sub-Parts of Interactive Consoles, Bulkhead Frames & PATCH Rig**
   - **Where**: `src/world/dungeon.ts` (3 Cryo bulkhead static jambs/lintels/transoms/thresholds), `src/world/props.ts` (6 interactive console pedestals/curbs/trunks/heads/masts), `src/entities/player.ts` (static sub-meshes on PATCH's torso/head/backpack/legs, ~65 meshes & ~30 shadow casters).
   - **Fix**: Batch non-moving parts inside each parent group via `batchStaticMeshes` (excluding animated door leaves, levers, screens, status strips, and limbs) to shed another ~180–220 draw calls.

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
