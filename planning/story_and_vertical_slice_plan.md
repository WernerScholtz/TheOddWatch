# XENOCRYPT: *The Last Custodian* — Story & 3-Wing Vertical Slice Plan

## 1. Vision & Creative Direction
- **Setting**: **USV *Aegis-IX*** — a colossal, cathedral-scale deep-space ark carrying **40,000 cryo-sleeping colonists**.
- **Tone**: **Heartwarming & witty sci-fi** (*WALL-E* meets *Alien*): scary, wet-obsidian bio-horror contrasted against an earnest, fiercely loyal little maintenance robot fighting to protect his ship and "40,000 loud roommates."
- **Protagonist**: **M-08 "PATCH"** — a completely redesigned, expressive custodial/welding robot replacing the generic armored trooper in `src/entities/player.ts`.
- **Ship AI**: **`SOLARIS`** — warm, lightly glitching shipboard AI who guides Patch through live radio banter, unlocks wings, bolts illegal weapons onto his tool arm, and reacts to chaos.
- **Persistent Ship Architecture**: One expanding spaceship centered on a monumental high-ceiling **Grand Aegis Atrium**. New wings unlock live behind sliding armored bulkheads while **every previously placed barricade, turret, spike plate, wall saw, and ceiling rig remains active and keeps defending**.

> Existing Showcase tools (`T` tactical cam, `U`/`Tab` Upgrade Tree, Specimen Lab, `Unlock All`, wave triggers) stay intact. Story mode unlocks weapons/wings cleanly as you play, while Showcase overrides remain available anytime for testing and inspection.

---

## 2. Full Campaign Storyline (3-Act Mystery)

1. **Act I — *A Hull Breach***: An unscheduled drop out of slipstream tears open the starboard hull. What looks like a standard parasitic stowaway outbreak turns out to be coordinated—something is *cutting* through specific bulkheads rather than blindly feeding.
2. **Act II — *The Xenocrypt Secret***: Hidden beneath the engine keel is a clandestine corporate vault—**Project XENOCRYPT**—containing a dormant alien *Star-Egg*. The ship's **Aegis Core** bio-quantum dream net is accidentally broadcasting the exact lullaby frequency of a newborn Hive Queen. **The aliens aren't invading to eat the crew—they're coming to reclaim a royal cradle.**
3. **Act III — *The Quiet Stars***: Earth's frontier beacon stopped answering 11 years ago. The *Aegis-IX* may hold the **last living human minds in the galaxy**. The **Brood Matriarch** wakes beneath the hull and tears straight toward the Grand Atrium.
   - *Ending A — Sacrifice Memory Core*: Patch channels the emergency jump through his own drive, saving all 40,000 humans and Solaris, awakening centuries later with a cracked lens and a kid handing him a new sticker.
   - *Ending B — Secret Ending ("Clean Sweep")*: Unlock all 3 Upgrade Tree capstones and keep every wing's traps operational to route the surge through the ship's defense grid—saving both the crew and Patch.

### Full 7-Wing Spaceship Roadmap
| Level | Ship Wing Unlocked | New Alien Threat | New Weapon | New Defenses Unlocked |
| :--- | :--- | :--- | :--- | :--- |
| **1. First Sweep** | **Cargo Airlock & Hive Breach** (industrial amber steel, biomass) | **Skitter Drone** | **MK-I Pulse Pistol** | Blast Barricade, Gatling Sentry, Impale Spike Trap |
| **2. Cold Sleep** | **Cryo Foundry & Med-Bay** (ice-blue pods, N2 mist) | **Xeno Stalker** | **M41 Breach Shotgun** | Cryo Slow Vent, Wall Sawblade Ripper |
| **3. Furnace Heart** | **Magma Smelter & Engineering Vault** (molten slag, brass gauges) | **Bile Spitter** | **ARC-9 Plasma Rifle** | Arc Stun Pylon, Wall Incinerator |
| **4. Green Lung** | **Bio-Hydroponics Conservatory** (glass skylights, overgrown dome) | **Cephalid Mind-Squid** | **HELION Tri-Beam Laser** | Ceiling Beam Gimbal |
| **5. Heavy Metal** | **Crew Commons, Galley & Transit Overpass** (retro-futuristic neon, monorail) | **Carapace Juggernaut** | **CRYO-VEX Frost Cannon** | Rail Obelisk, Ceiling Hydraulic Crusher |
| **6. Silent Beacon** | **Starlight Command Bridge** (panoramic nebula viewport, holo-tables) | **Multi-Wing Surge** | **NOVA Singularity Launcher** | Tier 3 Bastion Overdrive |
| **7. Cradle of Stars** | **Sub-Deck Xenocrypt & Warp Ring** (abyssal violet void, monolith) | **Brood Matriarch** (Boss) | Full **HYPER-ARSENAL** | Full Upgrade Tree active |

---

## 3. Vertical Slice Architecture (First Playable Expansion)

```mermaid
flowchart LR
    W1["Wing 1: Cargo Airlock & Hive Breach (Open at Start)"]
    HUB["CENTER: Grand Aegis Atrium (22m High Vaulted Ceiling + Aegis Core)"]
    W2["Wing 2: Cryo Foundry & Med-Bay (Unlocks Live in Act II)"]
    FUTURE["Future Wings 3-7 (Smelter, Hydroponics, Commons, Bridge, Xenocrypt)"]

    W1 --> HUB
    W2 -. "Sliding Blast Bulkhead" .-> HUB
    FUTURE -. "Data-Driven Wing Hook" .-> HUB
```

---

## 4. Implementation Milestones

### Milestone 1 — Complete M-08 "PATCH" Robot Redesign
**Target**: `src/entities/player.ts`, `src/graphics/textures.ts`

Replace the current boxy humanoid trooper with a distinctive, high-charm industrial robot (~1.6m tall) built with clearcoat PBR materials and custom canvas decals:
- **Rounded Industrial Chassis**: Enameled safety-yellow & ceramic-white rounded torso shell (`MeshPhysicalMaterial` + clearcoat + subtle scratches/grime normal/roughness maps), stamped stencil **`M-08`**, hazard trim bands, and a tiny cheerful **band-aid / smiley sticker decal** on his chest plate.
- **Expressive Oversized Optical Visor**: Recessed dark smoked glass faceplate with twin glowing LED eyes drawn onto a dynamic `CanvasTexture` for live mood expressions:
  - `idle` — friendly rounded cyan eyes with periodic blinks & curious tilt
  - `combat` — angled determined amber/cyan eyes
  - `hit` / `dash` — surprised wide rings / squinted speed arcs
  - `build` — focused reticle/sparkle eyes while inspecting placements
  - `happy` — curved `^ ^` cheerful crescents after wave clears, prop triggers, or upgrades
- **Articulated Silhouette & Charm Props**:
  - Compact chunky reverse-joint hydraulic legs with wide magnetic floor boots
  - Left utility gripper arm that animates holding a tiny holographic wrench/scanner ring in build mode
  - Right modular **hardpoint weapon mount** with visible braided power cable connecting each of the 6 sci-fi weapons cleanly to his backpack
  - Rear **custodial dome canister + pressurized core ring**, a bouncy **radio antenna with pulsing beacon tip**, and twin angled **micro-thrusters** producing dual exhaust plumes on dash
- **Procedural Personality Animation**: Waddle-sprint body lean, squash-and-stretch anticipation on jump/dash, head look-tracking toward camera pitch/yaw, idle lens-wipe/antenna-bob fidgets, and a celebratory bounce on `triggerHappyBounce()`.
- Keep the existing `PlayerVisualRig` API compatible with `src/game/engine.ts`, adding optional `setMood(mood)` and `triggerHappyBounce()`.

---

### Milestone 2 — Persistent 3-Wing Expanding Spaceship & Dynamic Unlocking
**Target**: `src/types.ts`, `src/game/data.ts`, `src/world/dungeon.ts`, `src/world/pathfinding.ts`

Re-architect the vertical slice around **3 dramatically distinct, interconnected spaceship zones** using a data-driven `SHIP_WINGS` registry (so Wings 3–7 plug into the same unlock architecture later):

1. **Grand Aegis Atrium (Center Hub — Open at Start)**
   - Massive **high-ceiling vaulted rotunda (~22m tall)** towering above the standard wing corridors for dramatic vertical scale.
   - Multi-level upper catwalks, glowing skylight observation shafts, hanging golden-amber reactor chandeliers, suspended transit crossings over chasm trenches, and the central monumental **Aegis Core** altar.
   - Dedicated elevated ceiling trap hardpoints spanning vertical sightlines.
2. **Wing 1: Cargo Airlock & Hive Breach (West — Open at Start)**
   - Weathered industrial amber steel deck, hazard-striped bay doors, stacked freight pallets, torn shipping crates, flickering emergency strobes, and creeping wet green alien biomass around the breached airlock spawn portals.
3. **Wing 2: Cryo Foundry & Med-Bay (North-West / North — Sealed Behind Sliding Bulkhead, Unlocks Live in Act II)**
   - Frosted ice-blue tiled surgical & sleeper chamber, rows of illuminated **cryo-pods containing sleeping colonist silhouettes**, overhead liquid-nitrogen piping, sterile glass quarantine dividers, misting floor vents, and a cracked pod leaking bioluminescent slime (the Act II Stalker flank).
   - **Live Bulkhead Animation**: Heavy two-leaf armored blast door framed in amber/red chevron strobes physically slides apart with pneumatic hiss, steam bursts, and warm light spill when Act II begins.

**Dynamic Pathfinding & Zero-Reset Guarantee**:
- Add `WingId = 'atrium' | 'airlock' | 'cryo'` and `wingUnlockMask` / `bulkheadDoorMask` support to `src/world/pathfinding.ts`.
- Locked wing tiles and closed blast shutters act as static walls for ground pathing and player collision.
- Calling `pathfinder.setUnlockedWings(set)` or `pathfinder.setTemporaryShutterClosed(id, closed)` updates static masks and recomputes the 4 size-tier Dijkstra fields in-place **without removing or resetting any existing placed defense**.
- New spawn portals in Wing 2 become active alongside Wing 1's airlock portals once unlocked, forcing aliens to pressure new flanks while old Wing 1 & Atrium traps continue shredding waves.

---

### Milestone 3 — Rich Environmental Dressing & All 6 Interactive Tactical Props
**Target**: `src/world/props.ts` *(new module)*, `src/world/dungeon.ts`, `src/game/engine.ts`

Use **`KeyF`** to interact with nearby props (`KeyE` remains reserved for upgrading towers to avoid keybind conflicts). Add diegetic floating world prompts (`[F] VENT AIRLOCK`), glowing status beacons, and visual cooldown rings on every device.

**All 6 Interactive Props (Built for the Vertical Slice)**:
| Prop | Wing | Effect & Tactical Payoff | Visual / Audio Feedback |
| :--- | :--- | :--- | :--- |
| **Airlock Vent Lever** | Cargo Airlock | Opens emergency suction vortex for 4.5s, dragging nearby small/medium aliens back toward the breach portal & dealing wind ticks | Flashing red beacons, swirling wind streaks, roaring decompression hiss |
| **Cargo Drop Switch** | Cargo Airlock | Drops a suspended heavy freight crate onto the main choke lane (22s CD), dealing heavy AoE smash damage + brief stun | Overhead cable release, slamming impact crater decal, dust puff & metallic boom |
| **Liquid-N2 Burst Valve** | Cryo Med-Bay | Ruptures overhead coolant line (18s CD), blanketing the hall in thick frost fog that flash-freezes/brittle-slows aliens for 5s (primes Thermal Shock combos) | Expanding frost plume particles, icy shimmer ground decal, pressurized pipe shriek |
| **Holo-Decoy Pager** | Cryo Med-Bay | Emits a cheerful *"FREE COFFEE IN SECTOR B"* chime + spinning holo mug figure for 6s, pulling nearby Stalkers/Drones off cryo-pods into traps | Cyan hologram emitter ring, witty radio ping, confused alien reroute arcs |
| **Blast Shutter Console** | Grand Atrium | Slams an emergency armored shutter across one side-lane for 14s (30s CD), dynamically rerouting ground waves through your strongest killbox | Heavy hydraulic gate slam, rotating warning lamp, live Dijkstra reroute |
| **Aegis Repair & Boost Terminal** | Grand Atrium | Restores a burst of Patch HP + nearby barricade HP and overcharges nearby turrets (+35% fire rate for 8s) | Golden energy pulse wave across the floor, turret halo arcs, Patch happy chime |

**Rich Storytelling Props (Non-Interactive Dressing)**:
- **Airlock**: stacked shipping containers, tipped pallet jack, dangling amber work lights, *"SECTOR 09 — MIND THE GAP"* stencil, spilled coffee mug & crushed mini vacuum-cart near Patch's spawn.
- **Grand Atrium**: arched support ribs reaching 22m high, hanging brass/steel chandelier coils, holographic ship-status monolith, suspended monorail track stub, potted artificial palms (with a little `"M-08"` watering label), floor drains and grating over the abyss.
- **Cryo Med-Bay**: glowing vertical/horizontal cryo-pods with frosted glass & misty interiors, medical monitor screens, biohazard storage lockers, cracked containment tank with green ooze trail, kid's crayon drawing taped near a sleeping pod wall.

---

### Milestone 4 — Story Engine, `SOLARIS` + `PATCH` Radio HUD & Progressive Unlocks
**Target**: `src/game/story.ts` *(new module)*, `src/ui/hud.ts`, `src/styles.css`, `src/game/data.ts`

- **Lightweight Non-Blocking Radio Comms System (`src/game/story.ts`)**:
  - Bottom-left / top-center translucent sci-fi comms card displaying speaker portrait (`PATCH` animated SVG eye-face matching his current mood, or `SOLARIS` golden-cyan waveform orb), witty short line, subtle chime SFX, and auto-dismiss timer.
  - Never freezes combat or blocks the crosshair.
- **3-Act Vertical Slice Progression**:
  - **Act I — "First Sweep"** *(Airlock + Atrium Open)*: *Skitter Drones* rush the breach. Patch starts with **MK-I Pulse Pistol**, **Blast Barricade**, **Gatling Sentry**, and **Impale Spike Trap**.
  - **Act II — "Cold Sleep"** *(Wing 2 Bulkhead Slides Open Live)*: Alert triggers as **Cryo Foundry & Med-Bay** opens automatically between waves (plus a Showcase button to toggle/unlock Wing 2 anytime). *Xeno Stalkers* flank from the cracked cryo-pod. Unlocks **M41 Breach Shotgun**, **Cryo Slow Vent**, and **Wall Sawblade Ripper**.
  - **Act III — "Cross-Deck Surge"** *(Both Wings Active Simultaneously)*: Introduces **Bile Spitter**, **Cephalid Mind-Squid**, **Carapace Juggernaut** escalation (and optional **Brood Matriarch** boss showcase beat).
- **Quarantine Notebook Flavor**: Reframe the **Specimen Lab** title/flavor text as **Patch's Quarantine Field Guide** with witty custodial notes alongside the alien stats.

---

### Milestone 5 — Procedural Audio & Polish
**Target**: `src/audio/sound.ts`

Add cozy-meets-tactical Web Audio SFX:
- **Patch voice synth**: `playPatchChirp('happy' | 'curious' | 'alert' | 'hurt')` (melodic dual-oscillator robot trills/boops).
- **Bulkhead unlock**: deep sub-bass rumble + pneumatic air hiss + heavy latch clank.
- **Prop SFX**: vacuum suction roar, freight crate crash, pressurized nitrogen shriek, playful `"coffee ping"` decoy chime, hydraulic shutter slam, golden turret overcharge chord.
- **Ambient ship mood**: subtle low ventilation hum when entering Atrium/Cryo rooms.

---

## 5. Verification Plan
1. **Type & Build Checks**: Run `npx tsc --noEmit` and `npm run build` after each milestone.
2. **In-App Browser Verification** (`preview_*` tools):
   - Capture & inspect **M-08 "PATCH" close-ups** from front/side/rear, verifying clearcoat finish, `M-08` decals, antenna, weapon mounts, dash plumes, and dynamic visor eye moods.
   - Verify the **Grand Aegis Atrium's 22m vertical scale**, skylight shafts, chandelier lighting, and dramatic contrast between amber **Cargo Airlock** and frost-blue **Cryo Med-Bay**.
   - Test **live Wing 2 bulkhead unlocking** mid-match: confirm doors animate open, new spawn lane activates, Dijkstra reroutes cleanly, and **previously placed Wing 1 towers/traps keep firing and accumulating kills**.
   - Trigger **all 6 interactive props** (`KeyF`) and confirm cooldown rings, world prompts, audio/VFX cues, and real gameplay effects.
   - Confirm **`SOLARIS` & `PATCH` radio comms** animate cleanly without blocking aiming/HUD, and check zero console errors throughout.
3. **Git Checkpoints**: Commit cleanly at each milestone (M1 Patch rig, M2 3-wing ship & dynamic unlock, M3 interactive props & dressing, M4 story comms & progression, M5 audio & verification polish).
