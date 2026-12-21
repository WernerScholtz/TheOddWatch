import type { ComputedModifiers, UpgradeNodeDef } from '../types';
import { UPGRADE_TREE } from './data';

export class UpgradeState {
  public ranks: Record<string, number> = {};

  constructor() {
    for (const node of UPGRADE_TREE) {
      this.ranks[node.id] = 0;
    }
  }

  public getRank(id: string): number {
    return this.ranks[id] ?? 0;
  }

  public canPurchase(node: UpgradeNodeDef, scrap: number): boolean {
    const r = this.getRank(node.id);
    if (r >= node.maxRank) return false;
    if (scrap < node.cost) return false;
    return node.requires.every((req) => this.getRank(req) > 0);
  }

  public isUnlocked(node: UpgradeNodeDef): boolean {
    return node.requires.every((req) => this.getRank(req) > 0);
  }

  public purchase(id: string, scrap: number): { ok: boolean; cost: number } {
    const node = UPGRADE_TREE.find((n) => n.id === id);
    if (!node || !this.canPurchase(node, scrap)) return { ok: false, cost: 0 };
    this.ranks[id] = this.getRank(id) + 1;
    return { ok: true, cost: node.cost };
  }

  public unlockAll(): void {
    for (const node of UPGRADE_TREE) {
      this.ranks[node.id] = node.maxRank;
    }
  }

  public reset(): void {
    for (const node of UPGRADE_TREE) {
      this.ranks[node.id] = 0;
    }
  }

  public getTotalRanks(): number {
    return Object.values(this.ranks).reduce((a, b) => a + b, 0);
  }

  public getMaxRanks(): number {
    return UPGRADE_TREE.reduce((a, b) => a + b.maxRank, 0);
  }

  public isAllMaxed(): boolean {
    return UPGRADE_TREE.every((n) => this.getRank(n.id) >= n.maxRank);
  }

  public getTotalSpent(): number {
    return UPGRADE_TREE.reduce((sum, n) => sum + this.getRank(n.id) * n.cost, 0);
  }

  public computeModifiers(): ComputedModifiers {
    const r = (id: string) => this.getRank(id);
    const arsBase = r('ars_base');
    const arsPierce = r('ars_pierce');
    const arsCrit = r('ars_crit');
    const arsThermal = r('ars_thermal');
    const arsBlast = r('ars_blast');
    const arsApex = r('ars_apex');

    const fortBase = r('fort_base');
    const fortArc = r('fort_arc');
    const fortCryo = r('fort_cryo');
    const fortSpikes = r('fort_spikes');
    const fortRange = r('fort_range');
    const fortRotary = r('fort_rotary');
    const fortApex = r('fort_apex');

    const cmdBase = r('cmd_base');
    const cmdAegis = r('cmd_aegis');
    const cmdExo = r('cmd_exo');
    const cmdDiscount = r('cmd_discount');
    const cmdCombo = r('cmd_combo');
    const cmdApex = r('cmd_apex');

    const maxTowerTier: 1 | 2 | 3 = fortApex > 0 ? 3 : fortBase > 0 ? 2 : 1;
    const sentryBarrelCount: 1 | 3 | 6 = fortRotary >= 2 ? 6 : fortRotary === 1 ? 3 : 1;
    const sentryFireRateMult = fortRotary >= 2 ? 2.0 : fortRotary === 1 ? 1.45 : 1;

    return {
      weaponDamageMult: 1 + arsBase * 0.15 + arsThermal * 0.1 + arsApex * 0.45,
      weaponFireRateMult: 1 + arsBase * 0.1 + arsApex * 0.25,
      critChance: 0.08 + arsCrit * 0.1,
      critMult: 1.65 + arsCrit * 0.35,
      pierceBonus: arsPierce,
      aoeMult: 1 + arsBlast * 0.25,
      laserWidthMult: 1 + arsThermal * 0.35,
      singularityPullMult: 1 + arsBlast * 0.3,

      towerDamageMult: 1 + fortBase * 0.15 + fortApex * 0.35,
      towerFireRateMult: 1 + fortRange * 0.16,
      towerRangeMult: 1 + fortRange * 0.18,
      maxTowerTier,
      sentryBarrelCount,
      sentryFireRateMult,
      arcChainBonus: fortArc,
      arcStunBonus: fortArc * 0.4,
      cryoSlowBonus: fortCryo * 0.14,
      cryoDurationBonus: fortCryo * 1.6,
      spikeCooldownMult: Math.pow(0.75, fortSpikes),
      barricadeThorns: fortSpikes * 24,
      barricadeHpMult: 1 + fortBase * 0.2 + fortSpikes * 0.2,

      scrapMult: 1 + cmdBase * 0.2 + cmdApex * 0.4,
      coreRegenPerSec: cmdAegis * 6,
      coreMaxShield: cmdAegis * 120,
      playerDashCooldownMult: Math.pow(0.75, cmdExo),
      playerMoveSpeedMult: 1 + cmdExo * 0.15,
      thermalShockMult: 1 + cmdCombo * 0.4 + cmdApex * 0.5,
      weakpointStunBonus: 1 + cmdCombo * 0.25 + cmdApex * 0.3,
      passiveScrapPerSec: cmdBase * 4,
      buildDiscount: Math.min(0.25, cmdDiscount * 0.1),
      unlockedWeaponMaxTier: this.isAllMaxed() ? 6 : 1, // Story unlocks are tracked in engine.ts; Unlock All overrides
    };
  }
}
