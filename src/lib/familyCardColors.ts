/**
 * Stable visual tint per clan/house (persons.family_name) so spouses from different lines read as different cards.
 */
import type { CSSProperties } from "react";

function hashFamilyKey(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Hues spread around the wheel for distinct families in dark and light themes. */
const HUES = [200, 145, 35, 285, 95, 320, 55, 250, 175, 110, 22, 305] as const;

export function clanCardTint(familyName: string | null | undefined): CSSProperties | undefined {
  const t = familyName?.trim();
  if (!t) return undefined;
  const hue = HUES[hashFamilyKey(t.toLowerCase()) % HUES.length]!;
  return {
    background: `color-mix(in oklch, oklch(0.52 0.12 ${hue}) 22%, var(--color-surface-2))`,
    borderColor: `color-mix(in oklch, oklch(0.55 0.14 ${hue}) 45%, var(--color-border))`,
  };
}
