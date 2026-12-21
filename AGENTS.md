# XENOCRYPT — Agent Context & Project Guide

## Vision & Requirements
- **Genre**: 3D 3rd-person dungeon tower defense game (inspired by *Orcs Must Die* meets *Alien* / cosmic bio-horror).
- **Current Milestone**: Build a **single breathtaking "showcase" level** first (`XENOCRYPT — Showcase`), demonstrating the complete aesthetic, mechanics, enemy variety, weapons, barricades, towers, and full upgrade tree.
- **Player & Weapons**: 3rd-person armored trooper with over-the-shoulder aiming, movement, dash, and progressively stronger weapons usable directly by the player (Pulse Pistol, Breach Shotgun, Plasma Rifle, Tri-Beam Laser, Cryo Frost Cannon, Singularity Nova Launcher). All weapons are switchable and inspectable in the showcase.
- **Enemies (Hyper-Realistic Aliens)**: Highly detailed procedural 3D alien species with wet chitin PBR/clearcoat materials, translucent cranial domes, sinewy anatomy, bioluminescence, articulated limbs, undulating squid tentacles, and smooth procedural animations. Escalating roster:
  1. **Skitter Drone** — fast arachnid/facehugger-style crawler
  2. **Xeno Stalker** — sleek elongated obsidian-domed hunter with inner jaw & bladed tail
  3. **Cephalid Mind-Squid** — hovering translucent ribbed squid horror with 6 sinuous tentacles
  4. **Bile Spitter** — bulbous acid-mortar alien with pulsing caustic sacs
  5. **Carapace Juggernaut** — heavily armored brute with siege horns & glowing weak-spot vents
  6. **Brood Matriarch** — apex boss combining crowned crest, egg-sac abdomen, scythe arms & tentacles
- **Dungeon Tower Defense (`Sector 09 — Citadel Gauntlet`)**: Multi-room, multi-theme dungeon complex (`36x18` grid) spanning **Hive Breach Atrium** (twin Rift Portals), **Cryo Foundry Lab**, **Magma Smelter Vault**, **Reactor Overpass**, and **Aegis Sanctum**, linked by **6 suspended bridges over glowing chasm trenches**. No painted floor path lines or arrows—uses multi-field Dijkstra pathfinding so aliens split organically across bridges/rooms and reroute around barricades. If all paths are sealed, aliens attack and **break through barricades/towers**. Includes 6 floor defenses (Barricade, Gatling Sentry, Arc Stun Pylon, Cryo Slow Vent, Rail Obelisk, Spike Trap) **plus 4 wall & ceiling traps** snapping to glowing hardpoints (`Wall Sawblade Ripper`, `Wall Incinerator`, `Ceiling Beam Gimbal`, `Ceiling Hydraulic Crusher`).
- **Character Movement**: Continuous mouse-look turns both the over-the-shoulder camera and character directly (no right-click hold required), with pointer-lock on combat click and fallback unlocked delta-steering. Build mode frees the cursor to aim directly at floor tiles and wall/ceiling hardpoints.
- **Upgrade Tree**: Sensible, interconnected 3-branch upgrade tree (**Arsenal**, **Fortress**, **Command**) covering player weapons, tower evolutions, traps, and tactical/economy synergies. **The entire upgrade tree is visible in the showcase level.**
- **Tech Stack**: Three.js, TypeScript, Vite, procedural canvas PBR texture/normal synthesis, procedural Web Audio SFX, custom HTML/CSS/SVG tactical HUD. Zero runtime external asset dependencies.

## Showcase Features
- Live animated title backdrop inside the active dungeon.
- Playable 3rd-person combat with pointer-lock AND fallback cursor/drag aiming (smoothly usable in embedded browsers).
- Pre-built showcase killbox demonstrating barricades, traps, and every tower type in action, plus live placement/upgrade/selling.
- Dedicated **Specimen Lab** turntable inspector inside the live 3D scene to examine all 6 alien species up close with animation and lighting toggles.
- Full interactive **Upgrade Tree** overlay (`U` / `Tab`) with live stat effects and a Showcase "Unlock All" toggle.
- Tactical overview map camera (`M`), HUD minimap with live hostiles and portal-breach flash, and wave escalation controls (`Send Next Wave`, `Boss Showcase`, `All-Species Surge`).

## Planning & Story Roadmap
- See [planning/story_and_vertical_slice_plan.md](planning/story_and_vertical_slice_plan.md) for the approved storyline (**XENOCRYPT: *The Last Custodian*** — heartwarming & witty sci-fi tone aboard **USV *Aegis-IX***), the **M-08 "PATCH"** robot redesign, the **3-wing persistent expanding spaceship** vertical slice around the high-ceiling **Grand Aegis Atrium**, all **6 interactive tactical room props** (`KeyF`, keeping `KeyE` for upgrading towers), the **`SOLARIS` + `PATCH` radio comms** system, and the 5-milestone implementation/verification plan.

## Conventions & Architecture
- Keep modules cleanly separated under `src/`:
  - `src/graphics/` — procedural PBR textures, normal maps, studio PMREM environment, soft volumetric light
  - `src/audio/` — procedural Web Audio synthesizer
  - `src/world/` — grid dungeon builder, dynamic A* pathfinding, props, lighting, particles
  - `src/entities/` — aliens, player trooper, weapons, towers/traps, projectiles & VFX
  - `src/game/` — state, upgrade tree DAG, wave definitions, main simulation engine
  - `src/ui/` — HUD, weapon wheel/bar, build dock, upgrade tree SVG overlay, specimen lab UI
- **Never use cone-like lighting.** No light beam, shaft, searchlight, marker column, engine plume or flame may be a plain transparent cone or cylinder (`MeshBasicMaterial` + `opacity`): its silhouette and cutoff show as hard edges. Light must look natural, with no hard edges. Use `createSoftBeamMaterial` from `src/graphics/softLight.ts` on open-ended geometry, and ground downward light with a `createSoftLightPoolTexture` floor pool.
- Use clean, readable TypeScript with strict typing (`npx tsc --noEmit` should pass).
- Verify builds with `npm run build`.
- Test thoroughly in the T3 Code in-app browser (checking console errors, visuals of the dungeon, close-ups of aliens, combat shooting, tower placement/upgrades, and the full upgrade tree).
- Make sensible, descriptive git commits as each milestone is completed.
