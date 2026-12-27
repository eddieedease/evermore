import { INGREDIENT_META, type IngredientType, type Inventory } from '../types';

export type SpellId = 'fireball' | 'heal';

export interface SpellDef {
  id: SpellId;
  name: string;
  /** Texture key of the 16x16 ring icon. */
  icon: string;
  color: string;
  description: string;
  cost: Partial<Record<IngredientType, number>>;
}

/**
 * Every spell in the magic ring, in ring order. To add one: add its id above,
 * an entry here, a 16x16 icon texture, and its effect in GameScene.castSpell.
 */
export const SPELLS: SpellDef[] = [
  {
    id: 'fireball',
    name: 'Fireball',
    icon: 'icon-fireball',
    color: '#ffb469',
    description: 'Explodes on the nearest foe',
    cost: { ash: 1, wax: 1 },
  },
  {
    id: 'heal',
    name: 'Heal',
    icon: 'icon-heal',
    color: '#8cf295',
    description: 'Mends you and Goudvis',
    cost: { root: 1, water: 1 },
  },
];

const costEntries = (spell: SpellDef) =>
  Object.entries(spell.cost) as Array<[IngredientType, number]>;

export function canAfford(inv: Inventory, spell: SpellDef): boolean {
  return costEntries(spell).every(([k, n]) => inv[k] >= n);
}

export function payCost(inv: Inventory, spell: SpellDef): void {
  for (const [k, n] of costEntries(spell)) inv[k] -= n;
}

/** e.g. "1 Ash + 1 Wax" */
export function costText(spell: SpellDef): string {
  return costEntries(spell)
    .map(([k, n]) => `${n} ${INGREDIENT_META[k].label}`)
    .join(' + ');
}

/** Everything in the bag, e.g. "Ash 3   Wax 0   Root 1   Water 2" */
export function bagText(inv: Inventory): string {
  return (Object.keys(INGREDIENT_META) as IngredientType[])
    .map((k) => `${INGREDIENT_META[k].label} ${inv[k]}`)
    .join('   ');
}
