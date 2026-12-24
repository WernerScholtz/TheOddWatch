import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSoftBeamMaterial } from '../graphics/softLight';
import type { TextureLibrary } from '../graphics/textures';
import type { InteractivePropKind, PropPromptInfo, WingId } from '../types';
import type { PropAnchorDef } from '../game/shipLayout';
import type { SectorDef } from '../game/sectors';
import { sectorGridToWorld } from '../game/sectors';
import { dressingOf } from './dressing';
import { hangingLoad, loadHeight } from './props/loads';
import { getSectorTerrain } from './terrain';
import type {
  CargoDropState,
  PropActivationResult,
  PropRuntimeState,
  ShipPropsSystem,
} from './props';

export interface SectorShipPropsSystem extends ShipPropsSystem {
  dispose: () => void;
}

function makeScreenTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#07121c';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < c.height; y += 6) ctx.fillRect(0, y, c.width, 2);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.fillStyle = accent;
  ctx.fillRect(16, 16, c.width - 32, 24);
  ctx.fillStyle = '#071018';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Ready', c.width * 0.5, 33);

  ctx.fillStyle = '#eef8ff';
  ctx.font = 'bold 18px monospace';
  const short = title.length > 18 ? title.slice(0, 17) + '…' : title;
  ctx.fillText(short, c.width * 0.5, 84);

  ctx.fillStyle = accent;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(subtitle, c.width * 0.5, 116);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 24; x <= 232; x += 8) {
    const y = 138 + Math.sin(x * 0.16) * 5;
    if (x === 24) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDropZoneTexture(accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.setLineDash([22, 14]);
  ctx.strokeRect(18, 18, 220, 220);
  ctx.setLineDash([]);

  ctx.fillStyle = accent;
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DROP ZONE', 128, 122);
  ctx.font = 'bold 18px monospace';
  ctx.fillText('CLEAR DECK', 128, 152);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCooldownRing(radius: number, accentColor: THREE.Color) {
  const uniforms = {
    uProgress: { value: 1.0 },
    uState: { value: 1.0 }, // 1=ready, 2=active, 3=cooldown
    uTime: { value: 0.0 },
    uColor: { value: accentColor.clone() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uProgress;
      uniform float uState;
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float dash = smoothstep(0.06, 0.1, abs(fract(atan(p.y, p.x) / 6.2831853 * 24.0) - 0.5));
        float ring = smoothstep(0.875, 0.89, r) * smoothstep(0.945, 0.93, r) * dash;
        float tick = smoothstep(0.95, 0.98, r) * smoothstep(1.0, 0.985, r);
        if (ring + tick < 0.01) discard;

        float normAng = fract((atan(p.y, p.x) + 1.5707963) / 6.2831853);
        vec3 col = uColor;
        float alpha = 0.0;
        if (uState < 1.5) {
          float pulse = 0.76 + 0.24 * sin(uTime * 3.8);
          col = mix(uColor, vec3(0.4, 1.0, 0.65), 0.35);
          alpha = (ring * 0.6 + tick * 0.3) * pulse;
        } else if (uState < 2.5) {
          float wave = 0.6 + 0.4 * sin(normAng * 18.84 - uTime * 9.0);
          col = mix(uColor, vec3(1.0), 0.38);
          alpha = (ring * 0.95 + tick * 0.65) * wave;
        } else {
          float filled = step(normAng, uProgress);
          col = mix(vec3(0.24, 0.2, 0.16), vec3(1.0, 0.72, 0.22), filled);
          alpha = ring * mix(0.22, 0.78, filled);
        }
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.075;
  return { mesh, uniforms, geo, mat };
}

interface SectorPropEntry {
  def: PropAnchorDef;
  consolePos: THREE.Vector3;
  targetPos: THREE.Vector3;
  statusLightMat: THREE.MeshStandardMaterial;
  beaconLight?: THREE.PointLight;
  ringUniforms: {
    uProgress: { value: number };
    uState: { value: number };
    uTime: { value: number };
    uColor: { value: THREE.Color };
  };
  cooldownRemaining: number;
  activeRemaining: number;
  onUpdate: (dt: number, elapsed: number, activeRatio: number, isActive: boolean) => void;
  onActivate: () => void;
  onReset: () => void;
}

const KIND_SUBTITLES: Record<InteractivePropKind, string> = {
  airlock_vent: 'VACUUM SUCTION',
  cargo_drop: 'ORBITAL DROP',
  cryo_valve: 'N2 FLASH FREEZE',
  holo_decoy: 'DECOY BEACON',
  blast_shutter: 'LANE SEAL',
  repair_terminal: 'TURRET OVERDRIVE',
};

/** `pace`: how long the levers take to be ready again, 1 = as marked */
export function createSectorProps(tex: TextureLibrary, sector: SectorDef, pace = 1): SectorShipPropsSystem {
  const group = new THREE.Group();
  group.name = `SectorProps_${sector.id}`;

  const disposablesGeo: THREE.BufferGeometry[] = [];
  const disposablesMat: THREE.Material[] = [];
  const disposablesTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposablesGeo.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposablesMat.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposablesTex.push(t);
    return t;
  };

  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x202834,
      roughness: 0.42,
      metalness: 0.82,
      normalMap: tex.gratedSteel.normalMap,
      roughnessMap: tex.gratedSteel.roughnessMap,
    })
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tex.hazardTrim,
      roughness: 0.52,
      metalness: 0.3,
    })
  );

  // Adapt SectorPropPlacement[] to PropAnchorDef[] for exact ShipPropsSystem compatibility
  const props: PropAnchorDef[] = sector.props.map((p) => ({
    id: p.id,
    kind: p.kind,
    wing: 'atrium' as WingId,
    label: p.label,
    description: p.description,
    col: p.col,
    row: p.row,
    offsetX: 0,
    offsetZ: 0,
    targetCol: p.targetCol,
    targetRow: p.targetRow,
    effectRadius: p.effectRadius,
    cooldown: p.cooldown * pace,
    activeDuration: p.activeDuration,
    accentColor: p.accentColor,
  }));

  const entries = new Map<string, SectorPropEntry>();
  const cargoDropState: CargoDropState = {
    active: false,
    falling: false,
    hitFloor: false,
    centerX: 0,
    centerZ: 0,
    bottomY: 9.0,
    floorY: 0,
    halfW: 1.9,
    halfD: 1.4,
    effectRadius: 11.0,
  };

  const pedestalBaseGeo = trackGeo(new THREE.BoxGeometry(1.45, 0.24, 1.45));
  const pedestalColGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.38, 1.15, 8));
  const headGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.72, 0.24));
  const screenGeo = trackGeo(new THREE.PlaneGeometry(1.04, 0.6));
  const beaconGeo = trackGeo(new THREE.CapsuleGeometry(0.11, 0.16, 4, 10));
  const LAMP_Y = 3.05;
  const mastParts = [
    new THREE.CylinderGeometry(0.045, 0.07, 1.4, 8).translate(0, 2.1, -0.32),
    new THREE.CylinderGeometry(0.035, 0.035, 0.4, 6).rotateX(Math.PI / 2 - 0.3).translate(0, 2.76, -0.16),
    new THREE.CylinderGeometry(0.17, 0.17, 0.07, 12).translate(0, LAMP_Y - 0.24, 0),
    new THREE.CylinderGeometry(0.06, 0.19, 0.12, 12).translate(0, LAMP_Y + 0.28, 0),
    ...[0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.014, 0.014, 0.5, 4).translate(Math.cos((i * Math.PI) / 2) * 0.16, LAMP_Y, Math.sin((i * Math.PI) / 2) * 0.16)),
  ];
  const mastGeo = trackGeo(mergeGeometries(mastParts, false) as THREE.BufferGeometry);

  const terrain = getSectorTerrain(sector);
  for (let idx = 0; idx < props.length; idx++) {
    const def = props[idx];
    const [cx, cz] = sectorGridToWorld(sector, def.col, def.row);
    const [tx, tz] = sectorGridToWorld(sector, def.targetCol, def.targetRow);
    const consolePos = new THREE.Vector3(cx, terrain.heightAt(cx, cz), cz);
    const targetPos = new THREE.Vector3(tx, terrain.heightAt(tx, tz), tz);
    const accent = new THREE.Color(def.accentColor);

    const pGroup = new THREE.Group();
    pGroup.position.copy(consolePos);
    group.add(pGroup);

    // Industrial glowing console pedestal
    const base = new THREE.Mesh(pedestalBaseGeo, hazardMat);
    base.position.y = 0.12;
    base.castShadow = true;
    base.receiveShadow = true;
    pGroup.add(base);

    const col = new THREE.Mesh(pedestalColGeo, darkSteelMat);
    col.position.y = 0.8;
    col.castShadow = true;
    pGroup.add(col);

    const head = new THREE.Mesh(headGeo, darkSteelMat);
    head.position.set(0, 1.52, 0.08);
    head.rotation.x = -0.35;
    pGroup.add(head);

    const screenTex = trackTex(makeScreenTexture(def.label, KIND_SUBTITLES[def.kind], def.accentColor));
    const screenMat = trackMat(new THREE.MeshBasicMaterial({ map: screenTex }));
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0, 1.56, 0.21);
    screen.rotation.x = -0.35;
    pGroup.add(screen);

    // Back-side mirror screen so Patch can read it from any approach angle
    const screenBack = new THREE.Mesh(screenGeo, screenMat);
    screenBack.position.set(0, 1.474, -0.045);
    screenBack.rotation.y = Math.PI;
    screenBack.rotation.x = -0.35;
    pGroup.add(screenBack);

    const statusLightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );
    const beacon = new THREE.Mesh(beaconGeo, statusLightMat);
    beacon.position.y = LAMP_Y;
    pGroup.add(beacon);

    // Lamp mast: a caged light with a halo, so the console is easy to find across a big room
    const mast = new THREE.Mesh(mastGeo, darkSteelMat);
    mast.castShadow = true;
    pGroup.add(mast);
    const glowMat = trackMat(
      new THREE.SpriteMaterial({ map: tex.particleSoft, color: accent, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(2.3);
    glow.position.y = LAMP_Y;
    pGroup.add(glow);

    // Diegetic cooldown floor ring
    const ring = createCooldownRing(2.15, accent);
    trackGeo(ring.geo);
    trackMat(ring.mat);
    pGroup.add(ring.mesh);

    let beaconLight: THREE.PointLight | undefined;
    if (idx < 3) {
      beaconLight = new THREE.PointLight(accent.getHex(), 18, 18, 1.4);
      beaconLight.position.y = 2.8;
      pGroup.add(beaconLight);
    }

    // Kind-specific diegetic world effect rig
    let onUpdate = (_dt: number, elapsed: number, _activeRatio: number, isActive: boolean) => {
      glowMat.opacity = isActive ? 0.6 : 0.22 + 0.08 * Math.sin(elapsed * 2.5 + idx);
    };
    let onActivate = () => {};
    let onReset = () => {};

    if (def.kind === 'airlock_vent') {
      const dir = new THREE.Vector3().subVectors(targetPos, consolePos);
      if (dir.lengthSq() < 0.01) dir.set(-1, 0, 0);
      dir.normalize();
      const vortexMat = trackMat(
        createSoftBeamMaterial({ color: accent, opacity: 0, sourceFade: 0.3, tailFade: 0.45, tailLevel: 0.3 })
      );
      const vortex = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(def.effectRadius * 0.34, 18, 20, 1, true)),
        vortexMat
      );
      vortex.position.copy(targetPos).add(new THREE.Vector3(0, 2.2, 0));
      vortex.lookAt(consolePos.x, targetPos.y + 2.2, consolePos.z);
      vortex.rotateX(Math.PI * 0.5);
      group.add(vortex);

      onUpdate = (_dt, elapsed, _ar, isActive) => {
        glowMat.opacity = isActive ? 0.6 : 0.24;
        vortexMat.uniforms.uTime.value = elapsed * 18.0;
        vortexMat.uniforms.uOpacity.value = isActive ? 0.55 + 0.25 * Math.sin(elapsed * 18.0) : 0;
        vortex.rotation.z = elapsed * 6.5;
      };
    } else if (def.kind === 'cargo_drop') {
      const dropZoneTex = trackTex(makeDropZoneTexture(def.accentColor));
      const dropMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: dropZoneTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      );
      const dropDecal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 5.2)), dropMat);
      dropDecal.rotation.x = -Math.PI * 0.5;
      dropDecal.position.set(targetPos.x, targetPos.y + 0.04, targetPos.z);
      group.add(dropDecal);

      const crateMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: tex.barricadeArmor.map,
          normalMap: tex.barricadeArmor.normalMap,
          color: sector.id === 'smelter' ? 0xff9a5c : 0xb4c8dc,
          emissive: sector.id === 'smelter' ? 0xff4510 : 0x0a1420,
          emissiveIntensity: sector.id === 'smelter' ? 0.22 : 0.2,
          roughness: 0.48,
          metalness: 0.74,
        })
      );
      const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 2.9, 2.8)), crateMat);
      const hoverY = loadHeight(targetPos.y, sector.ceilingHeight);
      crate.position.set(targetPos.x, hoverY, targetPos.z);
      crate.castShadow = true;
      // Furnished maps hang something worth looking at here (`props/loads.ts`)
      if (!dressingOf(sector)) group.add(crate);
      hangingLoad.y = hoverY;
      hangingLoad.rest = hoverY;

      let crateY = hoverY;
      let crateVy = 0;
      let settled = false;

      onActivate = () => {
        crateY = hoverY;
        crateVy = 0;
        settled = false;
        cargoDropState.active = true;
        cargoDropState.falling = true;
        cargoDropState.hitFloor = false;
        cargoDropState.centerX = targetPos.x;
        cargoDropState.centerZ = targetPos.z;
        cargoDropState.floorY = targetPos.y;
        cargoDropState.bottomY = crateY - 1.45;
        cargoDropState.effectRadius = def.effectRadius;
      };
      onReset = () => {
        crateY = hoverY;
        crateVy = 0;
        settled = false;
        crate.position.y = hoverY;
        cargoDropState.active = false;
        cargoDropState.falling = false;
        cargoDropState.hitFloor = false;
      };
      onUpdate = (dt, elapsed, _ar, isActive) => {
        if (isActive) {
          if (!settled) {
            crateVy -= 56 * dt;
            crateY += crateVy * dt;
            if (crateY <= targetPos.y + 1.45) {
              crateY = targetPos.y + 1.45;
              settled = true;
              cargoDropState.falling = false;
              cargoDropState.hitFloor = true;
            }
            cargoDropState.bottomY = crateY - 1.45;
          }
          crate.position.y = crateY;
          dropMat.opacity = 0.92;
        } else {
          crateY = THREE.MathUtils.lerp(crateY, hoverY, Math.min(1, dt * 3.5));
          crate.position.y = crateY + Math.sin(elapsed * 1.4) * 0.16;
          dropMat.opacity = 0.42 + 0.18 * Math.sin(elapsed * 3.0);
          cargoDropState.active = false;
          cargoDropState.falling = false;
          cargoDropState.hitFloor = false;
        }
        hangingLoad.y = crate.position.y;
      };
    } else if (def.kind === 'cryo_valve') {
      const mistMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x7ef2ff,
          map: tex.particleSoft,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const mistDisc = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(def.effectRadius * 0.85, 32)),
        mistMat
      );
      mistDisc.rotation.x = -Math.PI * 0.5;
      mistDisc.position.set(targetPos.x, targetPos.y + 0.25, targetPos.z);
      group.add(mistDisc);

      onUpdate = (_dt, elapsed, _ar, isActive) => {
        mistMat.opacity = isActive ? 0.34 + 0.1 * Math.sin(elapsed * 6.0) : 0;
        if (isActive) mistDisc.rotation.z = elapsed * 0.8;
      };
    } else if (def.kind === 'holo_decoy') {
      const holoMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: 0,
          wireframe: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mugPivot = new THREE.Group();
      mugPivot.position.set(targetPos.x, targetPos.y + 3.8, targetPos.z);
      const mugBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 0.95, 2.2, 16)), holoMat);
      const mugHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.65, 0.18, 8, 16)), holoMat);
      mugHandle.position.set(1.25, 0, 0);
      mugPivot.add(mugBody, mugHandle);
      group.add(mugPivot);

      onUpdate = (_dt, elapsed, _ar, isActive) => {
        holoMat.opacity = isActive ? 0.65 + 0.25 * Math.sin(elapsed * 8.0) : 0;
        mugPivot.rotation.y = elapsed * 2.2;
        mugPivot.position.y = targetPos.y + 3.6 + Math.sin(elapsed * 2.8) * 0.45;
      };
    } else if (def.kind === 'repair_terminal') {
      const domeMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          transparent: true,
          opacity: 0,
          wireframe: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(def.effectRadius * 0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        domeMat
      );
      dome.position.copy(targetPos);
      group.add(dome);

      onUpdate = (_dt, elapsed, activeRatio, isActive) => {
        if (isActive) {
          domeMat.opacity = 0.22 * (0.4 + 0.6 * activeRatio);
          dome.scale.setScalar(0.65 + 0.55 * (1 - activeRatio));
          dome.rotation.y = elapsed * 0.45;
        } else {
          domeMat.opacity = 0;
        }
      };
    } else if (def.kind === 'blast_shutter') {
      const warnMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xff4f5e,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const warnRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.6, 3.8, 28)), warnMat);
      warnRing.rotation.x = -Math.PI * 0.5;
      warnRing.position.set(targetPos.x, targetPos.y + 0.06, targetPos.z);
      group.add(warnRing);

      onUpdate = (_dt, elapsed, _ar, isActive) => {
        warnMat.opacity = isActive ? 0.48 + 0.35 * Math.sin(elapsed * 12.0) : 0;
      };
    }

    entries.set(def.id, {
      def,
      consolePos,
      targetPos,
      statusLightMat,
      beaconLight,
      ringUniforms: ring.uniforms,
      cooldownRemaining: 0,
      activeRemaining: 0,
      onUpdate,
      onActivate,
      onReset,
    });
  }

  function update(dt: number, elapsed: number, _unlockedWings: Iterable<WingId>): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    for (const entry of entries.values()) {
      if (entry.activeRemaining > 0) entry.activeRemaining = Math.max(0, entry.activeRemaining - safeDt);
      if (entry.cooldownRemaining > 0) entry.cooldownRemaining = Math.max(0, entry.cooldownRemaining - safeDt);

      const isActive = entry.activeRemaining > 0;
      const isCooling = !isActive && entry.cooldownRemaining > 0;
      entry.ringUniforms.uTime.value = elapsed;
      if (isActive) {
        entry.ringUniforms.uState.value = 2.0;
        entry.ringUniforms.uProgress.value = entry.activeRemaining / Math.max(0.1, entry.def.activeDuration);
        entry.statusLightMat.emissiveIntensity = 2.8;
      } else if (isCooling) {
        entry.ringUniforms.uState.value = 3.0;
        entry.ringUniforms.uProgress.value = 1 - entry.cooldownRemaining / Math.max(0.1, entry.def.cooldown);
        entry.statusLightMat.emissiveIntensity = 0.5;
      } else {
        entry.ringUniforms.uState.value = 1.0;
        entry.ringUniforms.uProgress.value = 1.0;
        entry.statusLightMat.emissiveIntensity = 1.7 + 0.45 * Math.sin(elapsed * 4.0);
      }

      const activeRatio = isActive ? entry.activeRemaining / Math.max(0.1, entry.def.activeDuration) : 0;
      entry.onUpdate(safeDt, elapsed, activeRatio, isActive);
    }
  }

  function getNearestProp(
    x: number,
    z: number,
    maxDist: number,
    _unlockedWings: Iterable<WingId>
  ): PropPromptInfo | null {
    let best: SectorPropEntry | null = null;
    let bestD = maxDist;
    for (const entry of entries.values()) {
      const d = Math.hypot(entry.consolePos.x - x, entry.consolePos.z - z);
      if (d <= bestD) {
        bestD = d;
        best = entry;
      }
    }
    if (!best) return null;
    return {
      id: best.def.id,
      kind: best.def.kind,
      label: best.def.label,
      key: 'F',
      ready: best.cooldownRemaining <= 0 && best.activeRemaining <= 0,
      cooldownRemaining: best.cooldownRemaining,
      cooldownDuration: best.def.cooldown,
      activeRemaining: best.activeRemaining,
      wing: best.def.wing,
      worldPos: [best.consolePos.x, best.consolePos.y + 1.8, best.consolePos.z],
    };
  }

  function tryActivateProp(id: string): PropActivationResult {
    const entry = entries.get(id);
    if (!entry) {
      return {
        ok: false,
        prop: props[0],
        targetWorldPos: new THREE.Vector3(),
      };
    }
    if (entry.cooldownRemaining > 0 || entry.activeRemaining > 0) {
      return { ok: false, prop: entry.def, targetWorldPos: entry.targetPos.clone() };
    }
    entry.activeRemaining = entry.def.activeDuration;
    entry.cooldownRemaining = entry.def.cooldown;
    entry.onActivate();
    return { ok: true, prop: entry.def, targetWorldPos: entry.targetPos.clone() };
  }

  function getPropState(id: string): PropRuntimeState | null {
    const entry = entries.get(id);
    if (!entry) return null;
    return {
      id: entry.def.id,
      def: entry.def,
      ready: entry.cooldownRemaining <= 0 && entry.activeRemaining <= 0,
      locked: false,
      cooldownRemaining: entry.cooldownRemaining,
      activeRemaining: entry.activeRemaining,
      consoleWorldPos: entry.consolePos.clone(),
      targetWorldPos: entry.targetPos.clone(),
    };
  }

  function getCargoDropState(): CargoDropState {
    return { ...cargoDropState };
  }

  function reset(): void {
    for (const entry of entries.values()) {
      entry.cooldownRemaining = 0;
      entry.activeRemaining = 0;
      entry.onReset();
    }
    cargoDropState.active = false;
    cargoDropState.falling = false;
    cargoDropState.hitFloor = false;
  }

  function dispose(): void {
    for (const g of disposablesGeo) g.dispose();
    for (const m of disposablesMat) m.dispose();
    for (const t of disposablesTex) t.dispose();
  }

  return {
    group,
    props,
    update,
    getNearestProp,
    tryActivateProp,
    getPropState,
    getCargoDropState,
    reset,
    dispose,
  };
}
