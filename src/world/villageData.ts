import type { IngredientType, ZoneId } from '../types';
import type { ZoneHost } from '../zones/types';
import { COMPLETED_FLAG, progress } from '../state/progress';
import { GridBuilder } from './gridBuilder';

/**
 * The three villages of "Evermore | Legend of Goudvis" and the continuous
 * south-to-north journey linking every area:
 *
 *  Cloverstead  → Prehistoria Valley → (ruin stairs) → Spider Lair (approach + Thraxx)
 *  → Mossvale   → (chapel stairs)    → Twilight Crypt
 *  → Frosthollow → Frost Lake        → Sun Altar → Sunless Summit (ending)
 *
 * Layout legend: '.' ground · ',' path · 'T' tree/pine (solid) · '~' pond (solid)
 *                'i' frozen pond (walkable) · 'f' flowers · 'b' bush (solid)
 * Positions are in tiles; houses/props are anchored bottom-centre at (col, row).
 */

export type VillageId = 'village_home' | 'village_moss' | 'village_snow';

export interface DialogueResult {
  lines: string[];
  onEnd?: () => void;
}

export interface NpcDef {
  id: string;
  name: string;
  /** Key in NPC_LOOKS (sprite `npc-<look>`). */
  look: string;
  col: number;
  row: number;
  talk: (host: ZoneHost) => DialogueResult;
  /** Shows a "!" above the NPC while they have something new to say. */
  hasNews?: () => boolean;
}

export interface PropDef {
  tex: string;
  col: number;
  row: number;
  solid?: boolean;
  anim?: string;
  tint?: number;
  readable?: { title: string; lines: string[] };
}

export interface InteriorDef {
  id: string;
  name: string;
  floor: 'tile-wood' | 'tile-stonefloor';
  props: PropDef[];
  npcs: NpcDef[];
}

export interface HouseDef {
  /** Door tile: the house image's bottom-centre sits on this tile. */
  col: number;
  row: number;
  style: string;
  interior: InteriorDef;
}

export interface VillageExit {
  /** Trigger area in tiles (inclusive). */
  col: number;
  row: number;
  w: number;
  h: number;
  target: ZoneId;
  /** Gate tiles that stay solid until the exit opens. */
  gate?: Array<{ col: number; row: number }>;
  isOpen: () => boolean;
  lockedText: () => string;
}

export interface VillageDef {
  id: VillageId;
  name: string;
  theme: 'green' | 'moss' | 'snow';
  cols: number;
  rows: number;
  layout: string[];
  houses: HouseDef[];
  npcs: NpcDef[];
  props: PropDef[];
  exit: VillageExit;
  heroSpawn: { col: number; row: number };
  dogSpawn: { col: number; row: number };
  sniffSpots: Array<{ col: number; row: number; ingredient: IngredientType }>;
  intro: string;
  objective: () => string;
}

/** Interior room size (tiles). Door gap is in the bottom wall, cols 6-7. */
export const INTERIOR_COLS = 14;
export const INTERIOR_ROWS = 10;

const say = (...lines: string[]): DialogueResult => ({ lines });

// =====================================================================
// 1. CLOVERSTEAD — home village
// =====================================================================

const sunIsBack = (): boolean => progress.has(COMPLETED_FLAG);

const brem: NpcDef = {
  id: 'brem',
  name: 'Gran Brem',
  look: 'brem',
  col: 8,
  row: 4,
  hasNews: () => !progress.has('brem_quest') || (sunIsBack() && !progress.has('brem_thanks')),
  talk: () => {
    if (sunIsBack()) {
      return {
        lines: [
          'I felt the sun on my face before I had even opened the door. I knew it was the two of you.',
          'And Goudvis... come here, you. There is a whole fish waiting by the hearth. The golden kind.',
          'The road is still out there, child. It will always be there, for you and for her.',
        ],
        onEnd: () => progress.set('brem_thanks'),
      };
    }
    if (!progress.has('brem_quest')) {
      return {
        lines: [
          'Ah, there you are — and Goudvis too, of course.',
          'Can you feel it? The sun grows colder every day. Our crops are already freezing in the fields.',
          'Long ago, the Sunstone rested on the Sun Altar far north across Frost Lake. Now it lies shattered into five shards.',
          'To restore it, follow the north road through Prehistoria Valley, descend beneath its ruins into the Spider Lair, and cross the dark Twilight Crypt.',
          'First, visit Blacksmith Joris in the blue-roofed house to the east. You cannot leave empty-handed.',
        ],
        onEnd: () => progress.set('brem_quest'),
      };
    }
    if (!progress.has('got_club')) {
      return say('Blacksmith Joris lives in the house with the blue roof on the east side of town.');
    }
    return say('Stay safe out there, child. And trust Goudvis — her nose is sharper than anyone\'s.');
  },
};

const joris: NpcDef = {
  id: 'joris',
  name: 'Blacksmith Joris',
  look: 'joris',
  col: 9,
  row: 5,
  hasNews: () => progress.has('brem_quest') && !progress.has('got_club'),
  talk: (host) => {
    if (sunIsBack()) return say('Dented, sun-scorched, and still in one piece. That is my finest work, alright! The club too.');
    if (!progress.has('brem_quest')) {
      return say('Hm? I\'m busy right now. Go see Gran Brem first — she was looking for you.');
    }
    if (!progress.has('got_club')) {
      return {
        lines: [
          'So Gran Brem is sending you north... Then you\'ll need this.',
          'My finest Bone Club! Heavy, honest, and built to last.',
          'Hold [Space] to charge your swing. The more you fight with it, the stronger your Bone Club becomes.',
        ],
        onEnd: () => {
          progress.set('got_club');
          host.floatText(host.hero.x, host.hero.y - 28, '+ BONE CLUB!', '#ffe078');
        },
      };
    }
    return say('Bring it back in one piece, alright? Or at least most of the pieces.');
  },
};

const lies: NpcDef = {
  id: 'lies',
  name: 'Herbalist Lies',
  look: 'lies',
  col: 12,
  row: 16,
  hasNews: () => !progress.has('lies_gift'),
  talk: (host) => {
    if (!progress.has('lies_gift')) {
      return {
        lines: [
          'Heading out on a journey? Take a handful of alchemy herbs from my garden.',
          'Press [Q] to open your magic ring. Ash and Wax make a Fireball, Root and Water cast Heal.',
          'And don\'t forget Goudvis: press [E] and she\'ll sniff out hidden ingredients!',
        ],
        onEnd: () => {
          progress.set('lies_gift');
          host.addIngredients({ ash: 1, wax: 1, root: 1, water: 1 });
          host.floatText(host.hero.x, host.hero.y - 28, '+1 OF EACH HERB', '#8cf295');
        },
      };
    }
    if (sunIsBack()) return say('Look at my garden, everything is blooming at once! Goudvis has already picked her spot between the catnip.');
    return say('My garden hasn\'t bloomed in weeks... Please bring back the sun.');
  },
};

const pim: NpcDef = {
  id: 'pim',
  name: 'Pim',
  look: 'pim',
  col: 20,
  row: 19,
  talk: () =>
    sunIsBack() ? say('Goudvis found a golden SUN! So that\'s why she has a goldfish name!', 'Best. Cat. Ever.') : say(
      'Goudvis is a cat! Why is she named Goudvis — like a goldfish?',
      '...Weird name. Still a really good cat, though.',
    ),
};

const bas: NpcDef = {
  id: 'bas',
  name: 'Fisher Bas',
  look: 'bas',
  col: 25,
  row: 14,
  talk: () => sunIsBack() ? say('The pond has thawed and the fish are biting. The first one is for Goudvis. It always will be.') : say('The pond froze over this morning. In the middle of summer! I\'ve never seen anything like it.'),
};

const CLOVERSTEAD: VillageDef = {
  id: 'village_home',
  name: 'Cloverstead',
  theme: 'green',
  cols: 32,
  rows: 24,
  layout: new GridBuilder(32, 24, '.')
    .border('T')
    .rect(15, 0, 16, 21, ',')
    .rect(3, 12, 28, 13, ',')
    .rect(8, 11, 8, 11, ',')
    .rect(23, 11, 23, 11, ',')
    .rect(8, 20, 14, 20, ',')
    .rect(24, 16, 28, 20, '~')
    .set(4, 3, 'T')
    .set(27, 3, 'T')
    .set(3, 18, 'T')
    .set(29, 8, 'T')
    .set(4, 9, 'b')
    .set(12, 9, 'b')
    .set(19, 9, 'b')
    .set(12, 4, 'b')
    .set(23, 3, 'b')
    .set(21, 21, 'b')
    .set(12, 21, 'b')
    .set(22, 6, 'f')
    .set(18, 19, 'f')
    .set(27, 14, 'f')
    .set(11, 15, 'f')
    .set(12, 15, 'f')
    .set(13, 16, 'f')
    .set(11, 17, 'f')
    .set(4, 6, 'f')
    .set(26, 5, 'f')
    .build(),
  houses: [
    {
      col: 8,
      row: 10,
      style: 'red',
      interior: {
        id: 'brem_house',
        name: 'Gran Brem\'s Cottage',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-hearth', col: 2.5, row: 2, solid: true, anim: 'hearth-burn' },
          {
            tex: 'prop-shelf', col: 11, row: 1, solid: true,
            readable: {
              title: 'Old Book',
              lines: ['"The Sunstone was forged when Evermore was young. So long as it stays whole, the land remains warm."'],
            },
          },
          { tex: 'prop-bed', col: 11.7, row: 5, solid: true },
          { tex: 'prop-rug', col: 6.5, row: 7 },
          { tex: 'prop-table', col: 6.5, row: 5, solid: true },
          { tex: 'prop-plant', col: 1, row: 8, solid: true },
        ],
        npcs: [brem],
      },
    },
    {
      col: 23,
      row: 10,
      style: 'blue',
      interior: {
        id: 'smithy',
        name: 'Joris\'s Smithy',
        floor: 'tile-stonefloor',
        props: [
          { tex: 'prop-hearth', col: 2.5, row: 2, solid: true, anim: 'hearth-burn' },
          { tex: 'prop-anvil', col: 6.5, row: 4, solid: true },
          { tex: 'prop-barrel', col: 11, row: 3, solid: true },
          { tex: 'prop-barrel', col: 12, row: 3, solid: true },
          {
            tex: 'prop-shelf', col: 8.5, row: 1, solid: true,
            readable: {
              title: 'Weapon Rack',
              lines: ['Hammers, tongs, and a row of half-finished clubs. Joris\'s finest piece is no longer here.'],
            },
          },
        ],
        npcs: [joris],
      },
    },
    {
      col: 8,
      row: 19,
      style: 'green',
      interior: {
        id: 'pim_house',
        name: 'Pim\'s House',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-bed', col: 2, row: 4, solid: true },
          {
            tex: 'prop-shelf', col: 11, row: 1, solid: true,
            readable: {
              title: 'Storybook',
              lines: ['"The Cat Who Found Gold". On the cover sits a tuxedo cat holding a golden fish in her mouth.'],
            },
          },
          { tex: 'prop-table', col: 7, row: 5, solid: true },
          { tex: 'prop-plant', col: 12, row: 8, solid: true },
        ],
        npcs: [],
      },
    },
  ],
  npcs: [lies, pim, bas],
  props: [
    { tex: 'prop-well', col: 19.5, row: 16, solid: true },
    { tex: 'prop-lamp', col: 14, row: 11, solid: true },
    { tex: 'prop-lamp', col: 18, row: 11, solid: true },
    { tex: 'prop-barrel', col: 26.8, row: 10, solid: true },
    {
      tex: 'prop-sign', col: 18, row: 3, solid: true,
      readable: { title: 'Signpost', lines: ['North: Prehistoria Valley. Watch out for charging boars!'] },
    },
  ],
  exit: {
    col: 15,
    row: 0,
    w: 2,
    h: 1,
    target: 'valley',
    gate: [{ col: 15, row: 2 }, { col: 16, row: 2 }],
    isOpen: () => progress.has('brem_quest') && progress.has('got_club'),
    lockedText: () =>
      !progress.has('brem_quest')
        ? 'Gran Brem wants to see you first. She lives in the red-roofed cottage.'
        : 'You need a weapon before heading north. Blacksmith Joris lives in the blue-roofed house.',
  },
  heroSpawn: { col: 16, row: 21 },
  dogSpawn: { col: 14, row: 21 },
  sniffSpots: [
    { col: 5, row: 15, ingredient: 'root' },
    { col: 19, row: 6, ingredient: 'ash' },
  ],
  intro: 'CLOVERSTEAD — Your home village. The sun feels strangely cold today... Gran Brem was asking for you. Press [E] to talk.',
  objective: () =>
    sunIsBack() ? 'Enjoy the sunshine' : !progress.has('brem_quest')
      ? 'Visit Gran Brem (red roof)'
      : !progress.has('got_club')
        ? 'Get club from Joris (blue)'
        : 'Head north to Valley',
};

// =====================================================================
// 2. MOSSVALE — after emerging north from the Spider Lair
// =====================================================================

const ida: NpcDef = {
  id: 'ida',
  name: 'Mayor Ida',
  look: 'ida',
  col: 13,
  row: 18,
  hasNews: () => !progress.has('ida_quest'),
  talk: () => {
    if (!progress.has('ida_quest')) {
      return {
        lines: [
          'You defeated Thraxx inside the cavern? The giant webs around our village vanished all at once!',
          'Mossvale owes you everything. You\'re heading further north, aren\'t you?',
          'The road north runs beneath our old chapel: the Twilight Crypt. It is so dark down there you can\'t see your own hand.',
          'Sexton Ward keeps a lantern. You\'ll find him inside the purple-roofed chapel.',
        ],
        onEnd: () => progress.set('ida_quest'),
      };
    }
    if (!progress.has('got_lantern')) return say('Sexton Ward is inside the chapel. Step right in.');
    if (sunIsBack()) return say('The whole village danced until noon! We are naming the spring feast after your cat, you know.');
    return say('May the firelight watch over you, traveler.');
  },
};

const ward: NpcDef = {
  id: 'ward',
  name: 'Sexton Ward',
  look: 'ward',
  col: 6.5,
  row: 4,
  hasNews: () => progress.has('ida_quest') && !progress.has('got_lantern'),
  talk: () => {
    if (!progress.has('ida_quest')) {
      return say('The chapel is open to all who seek peace. Speak with Mayor Ida first.');
    }
    if (!progress.has('got_lantern')) {
      return {
        lines: [
          'Heading down into the Twilight Crypt? Then take this lantern.',
          'Be careful: its oil slowly burns down. Stand near any lit brazier to refill it.',
          'The wraiths below cannot be harmed in darkness. Only firelight makes them solid.',
          'Light all four braziers to unseal the northern stairs out of the crypt.',
        ],
        onEnd: () => progress.set('got_lantern'),
      };
    }
    return say('The stone stairs down into the crypt lie just east of the chapel.');
  },
};

const mina: NpcDef = {
  id: 'mina',
  name: 'Innkeeper Mina',
  look: 'mina',
  col: 10,
  row: 4,
  talk: () =>
    say(
      'Welcome to The Green Moss Inn! Warm up by the hearth.',
      'They say the five shards of the Sunstone lie scattered across Frost Lake. Who on earth would brave that ice?',
    ),
};

const gerrit: NpcDef = {
  id: 'gerrit',
  name: 'Gerrit',
  look: 'web',
  col: 9,
  row: 10,
  talk: () => say('I was stuck in spider silk for three days. Three whole days! I\'m still a little sticky.'),
};

const MOSSVALE: VillageDef = {
  id: 'village_moss',
  name: 'Mossvale',
  theme: 'moss',
  cols: 32,
  rows: 24,
  layout: new GridBuilder(32, 24, '.')
    .border('T')
    .rect(15, 8, 16, 23, ',')
    .rect(4, 12, 27, 13, ',')
    .rect(26, 7, 27, 11, ',')
    .rect(7, 21, 24, 21, ',')
    .set(4, 4, 'T')
    .set(10, 3, 'T')
    .set(21, 3, 'T')
    .set(29, 16, 'T')
    .set(12, 7, 'b')
    .set(21, 7, 'b')
    .set(23, 9, 'b')
    .set(30, 8, 'b')
    .set(6, 9, 'b')
    .set(3, 16, 'b')
    .set(12, 16, 'b')
    .set(19, 18, 'b')
    .set(24, 4, 'T')
    .set(7, 7, 'f')
    .set(22, 5, 'f')
    .set(3, 20, 'T')
    .set(20, 19, 'f')
    .set(11, 19, 'f')
    .build(),
  houses: [
    {
      col: 16,
      row: 7,
      style: 'chapel',
      interior: {
        id: 'chapel',
        name: 'The Old Chapel',
        floor: 'tile-stonefloor',
        props: [
          { tex: 'prop-altar-small', col: 6.5, row: 2, solid: true },
          {
            tex: 'prop-shelf', col: 2, row: 1, solid: true,
            readable: {
              title: 'Prayer Book',
              lines: ['"So long as fire burns within the crypt, shadow cannot claim the road north."'],
            },
          },
          { tex: 'prop-shelf', col: 11, row: 1, solid: true },
          { tex: 'prop-plant', col: 1, row: 8, solid: true },
          { tex: 'prop-plant', col: 12, row: 8, solid: true },
        ],
        npcs: [ward],
      },
    },
    {
      col: 7,
      row: 20,
      style: 'moss',
      interior: {
        id: 'inn',
        name: 'The Green Moss Inn',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-counter', col: 6.5, row: 3, solid: true },
          { tex: 'prop-hearth', col: 11.5, row: 2, solid: true, anim: 'hearth-burn' },
          { tex: 'prop-table', col: 3, row: 6, solid: true },
          { tex: 'prop-table', col: 10, row: 7, solid: true },
          { tex: 'prop-barrel', col: 1, row: 3, solid: true },
          { tex: 'prop-barrel', col: 2, row: 3, solid: true },
        ],
        npcs: [mina],
      },
    },
    {
      col: 24,
      row: 20,
      style: 'red',
      interior: {
        id: 'mayor_house',
        name: 'Mayor\'s House',
        floor: 'tile-wood',
        props: [
          {
            tex: 'prop-shelf', col: 3, row: 1, solid: true,
            readable: {
              title: 'Chronicle of Mossvale',
              lines: ['"The Twilight Crypt was once the vault of the Sun Priests, where sacred embers were kept for the long winter."'],
            },
          },
          { tex: 'prop-table', col: 7, row: 5, solid: true },
          { tex: 'prop-bed', col: 11.7, row: 5, solid: true },
          { tex: 'prop-rug', col: 7, row: 8 },
          { tex: 'prop-plant', col: 1, row: 8, solid: true },
        ],
        npcs: [],
      },
    },
  ],
  npcs: [ida, gerrit],
  props: [
    { tex: 'prop-crypt-door', col: 26.5, row: 6, solid: true },
    { tex: 'prop-lamp', col: 14, row: 11, solid: true },
    { tex: 'prop-lamp', col: 18, row: 11, solid: true },
    { tex: 'prop-well', col: 20.5, row: 16, solid: true },
    { tex: 'prop-barrel', col: 10.2, row: 20, solid: true },
    {
      tex: 'prop-sign', col: 24, row: 11, solid: true,
      readable: { title: 'Sign', lines: ['East: Twilight Crypt stairs. DO NOT ENTER WITHOUT LIGHT!'] },
    },
  ],
  exit: {
    col: 26,
    row: 7,
    w: 2,
    h: 1,
    target: 'shadow_crypt',
    isOpen: () => progress.has('got_lantern'),
    lockedText: () =>
      !progress.has('ida_quest')
        ? 'Stone stairs descending into pitch darkness... Someone in town must know more.'
        : 'You won\'t get far without a lantern. Sexton Ward is inside the chapel.',
  },
  heroSpawn: { col: 16, row: 21 },
  dogSpawn: { col: 14, row: 21 },
  sniffSpots: [
    { col: 5, row: 8, ingredient: 'wax' },
    { col: 29, row: 19, ingredient: 'water' },
  ],
  intro: 'MOSSVALE — Emerging from the Spider Lair, you reach a quiet village newly freed from Thraxx\'s webs.',
  objective: () =>
    sunIsBack() ? 'Enjoy the sunshine' : !progress.has('ida_quest')
      ? 'Talk to Mayor Ida'
      : !progress.has('got_lantern')
        ? 'Get lantern (Chapel)'
        : 'Enter Twilight Crypt (E)',
};

// =====================================================================
// 3. FROSTHOLLOW — the snow village before Frost Lake
// =====================================================================

const olaf: NpcDef = {
  id: 'olaf',
  name: 'Ice Fisher Olaf',
  look: 'olaf',
  col: 22,
  row: 15,
  hasNews: () => !progress.has('olaf_tip'),
  talk: () => {
    if (!progress.has('olaf_tip')) {
      return {
        lines: [
          'Heading out onto Frost Lake? Listen up.',
          'Solid lake ice is slick — steer early or you\'ll slide straight into open water.',
          'Thin ice cracks beneath your boots, but a light cat like Goudvis trots right across. Switch with [Tab]!',
        ],
        onEnd: () => progress.set('olaf_tip'),
      };
    }
    if (sunIsBack()) return say('Hear that dripping? Forty years on this lake, and I never heard a finer sound. Give that cat a herring from me.');
    return say('The ice is thicker this year than ever before. And twice as bitter.');
  },
};

const vera: NpcDef = {
  id: 'vera',
  name: 'Seer Vera',
  look: 'vera',
  col: 9.5,
  row: 4,
  hasNews: () => !progress.has('vera_told'),
  talk: () => {
    if (!progress.has('vera_told')) {
      return {
        lines: [
          'I saw you coming, along with your cat of the curious name.',
          'In my crystal ball shine five golden sparks on Frost Lake: the shards of the Sunstone.',
          'Two rest on islets ringed by thin ice. Only Goudvis can reach them.',
          'Bring all five to the Sun Altar beyond the ice gate, and the sun will return.',
          'Go now. The snow trail to the lake opens to the north.',
        ],
        onEnd: () => progress.set('vera_told'),
      };
    }
    if (sunIsBack()) return say('"She who finds the lost gold." The star map was never wrong. Look up tonight, child. The Cat will be right there, every night.');
    return say('The shards are calling to you. I can hear them singing in the frost.');
  },
};

const fien: NpcDef = {
  id: 'fien',
  name: 'Fien',
  look: 'sled',
  col: 12,
  row: 17,
  talk: () => sunIsBack() ? say('The snow went all soft! That is perfect for snow cats. I made one with a golden fish, look!') : say('I want to go sledding, but the hill is too slippery — even for a sled!'),
};

const FROSTHOLLOW: VillageDef = {
  id: 'village_snow',
  name: 'Frosthollow',
  theme: 'snow',
  cols: 32,
  rows: 24,
  layout: new GridBuilder(32, 24, '.')
    .border('T')
    .rect(15, 0, 16, 23, ',')
    .rect(3, 12, 28, 13, ',')
    .rect(8, 10, 8, 11, ',')
    .rect(24, 10, 24, 11, ',')
    .rect(8, 20, 14, 20, ',')
    .rect(20, 16, 26, 20, 'i')
    .set(4, 4, 'T')
    .set(28, 4, 'T')
    .set(4, 20, 'T')
    .set(28, 20, 'T')
    .set(12, 4, 'T')
    .set(20, 5, 'T')
    .set(13, 8, 'b')
    .set(20, 8, 'b')
    .set(4, 9, 'b')
    .set(29, 9, 'b')
    .set(18, 19, 'b')
    .set(12, 21, 'b')
    .build(),
  houses: [
    {
      col: 8,
      row: 9,
      style: 'snowblue',
      interior: {
        id: 'vera_house',
        name: 'Seer Vera\'s Home',
        floor: 'tile-wood',
        props: [
          {
            tex: 'prop-crystalball', col: 6.5, row: 4, solid: true,
            readable: { title: 'Crystal Ball', lines: ['Snow swirls inside the glass around five tiny golden suns.'] },
          },
          {
            tex: 'prop-shelf', col: 2, row: 1, solid: true,
            readable: {
              title: 'Star Chart',
              lines: ['An ancient sky map. Beside "The Cat" constellation, small ink reads: "she who finds the lost gold."'],
            },
          },
          { tex: 'prop-rug', col: 6.5, row: 7 },
          { tex: 'prop-plant', col: 12, row: 8, solid: true },
          { tex: 'prop-hearth', col: 11.5, row: 2, solid: true, anim: 'hearth-burn' },
        ],
        npcs: [vera],
      },
    },
    {
      col: 24,
      row: 9,
      style: 'snow',
      interior: {
        id: 'olaf_hut',
        name: 'Olaf\'s Cabin',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-hearth', col: 2.5, row: 2, solid: true, anim: 'hearth-burn' },
          {
            tex: 'prop-shelf', col: 10, row: 1, solid: true,
            readable: { title: 'Fishing Log', lines: ['"Day 41. Nothing caught again. Even the fish seem frozen solid."'] },
          },
          { tex: 'prop-barrel', col: 12, row: 3, solid: true },
          { tex: 'prop-table', col: 6.5, row: 5, solid: true },
        ],
        npcs: [],
      },
    },
    {
      col: 8,
      row: 19,
      style: 'snow',
      interior: {
        id: 'fien_house',
        name: 'Fien\'s House',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-bed', col: 2, row: 4, solid: true },
          { tex: 'prop-hearth', col: 11.5, row: 2, solid: true, anim: 'hearth-burn' },
          { tex: 'prop-table', col: 6.5, row: 5, solid: true },
          { tex: 'prop-plant', col: 1, row: 8, solid: true },
        ],
        npcs: [],
      },
    },
  ],
  npcs: [olaf, fien],
  props: [
    { tex: 'prop-lamp', col: 14, row: 11, solid: true },
    { tex: 'prop-lamp', col: 18, row: 11, solid: true },
    { tex: 'prop-barrel', col: 26, row: 10, solid: true },
    {
      tex: 'prop-sign', col: 18, row: 3, solid: true,
      readable: { title: 'Signpost', lines: ['North: Frost Lake. Thin ice ahead — do not enter without a cat.'] },
    },
  ],
  exit: {
    col: 15,
    row: 0,
    w: 2,
    h: 1,
    target: 'frost_lake',
    gate: [{ col: 15, row: 2 }, { col: 16, row: 2 }],
    isOpen: () => progress.has('vera_told'),
    lockedText: () => 'An icy gale howls from the lake. Seer Vera wants to speak with you first — look for the blue roof.',
  },
  heroSpawn: { col: 16, row: 21 },
  dogSpawn: { col: 14, row: 21 },
  sniffSpots: [
    { col: 5, row: 16, ingredient: 'ash' },
    { col: 28, row: 7, ingredient: 'root' },
  ],
  intro: 'FROSTHOLLOW — Emerging from the crypt stairs into biting snow. The final village before Frost Lake.',
  objective: () => sunIsBack() ? 'Enjoy the sunshine' : (!progress.has('vera_told') ? 'Visit Seer Vera (blue)' : 'Head north to Frost Lake'),
};

export const VILLAGES: Record<VillageId, VillageDef> = {
  village_home: CLOVERSTEAD,
  village_moss: MOSSVALE,
  village_snow: FROSTHOLLOW,
};

export function isVillageId(zone: ZoneId): zone is VillageId {
  return zone === 'village_home' || zone === 'village_moss' || zone === 'village_snow';
}
