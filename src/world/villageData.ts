import type { IngredientType, ZoneId } from '../types';
import type { ZoneHost } from '../zones/types';
import { progress } from '../state/progress';
import { GridBuilder } from './gridBuilder';

/**
 * The three villages of "Evermore | Legend of Goudvis" and the story that
 * links the action levels:
 *
 *  Klaverhoeve  → Prehistoria-Dal → Spinnenburcht
 *  → Mosgrond   → Schemergewelf
 *  → Rijpdal    → Vorstmeer → Zonnealtaar (ending)
 *
 * Layout legend: '.' ground · ',' path · 'T' tree/pine (solid) · '~' pond (solid)
 *                'i' frozen pond (walkable) · 'f' flowers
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
// 1. KLAVERHOEVE — home village
// =====================================================================

const brem: NpcDef = {
  id: 'brem',
  name: 'Oma Brem',
  look: 'brem',
  col: 8,
  row: 4,
  hasNews: () => !progress.has('brem_quest'),
  talk: () => {
    if (!progress.has('brem_quest')) {
      return {
        lines: [
          'Ah, daar ben je — en Goudvis ook, natuurlijk.',
          'Voel je het? De zon geeft elke dag minder warmte. De oogst bevriest al op het veld.',
          'Vroeger rustte de Zonnesteen op het Zonnealtaar, ver in het noorden aan het Vorstmeer. Hij is in vijf scherven gebarsten.',
          'Wie hem wil herstellen, moet door het Prehistoria-Dal, langs de Spinnenburcht en door het donkere Schemergewelf.',
          'Ga eerst langs bij Smid Joris, in het huis met het blauwe dak. Met lege handen kom je niet ver.',
        ],
        onEnd: () => progress.set('brem_quest'),
      };
    }
    if (!progress.has('got_club')) return say('Smid Joris woont in het huis met het blauwe dak, aan de oostkant van het dorp.');
    return say('Wees voorzichtig, kind. En luister naar Goudvis — haar neus is beter dan die van wie ook.');
  },
};

const joris: NpcDef = {
  id: 'joris',
  name: 'Smid Joris',
  look: 'joris',
  col: 9,
  row: 5,
  hasNews: () => progress.has('brem_quest') && !progress.has('got_club'),
  talk: () => {
    if (!progress.has('brem_quest')) return say('Hm? Ik heb het druk. Ga eerst maar eens bij Oma Brem langs, ze zocht je.');
    if (!progress.has('got_club')) {
      return {
        lines: [
          'Dus Oma Brem stuurt je naar het noorden... Dan heb je dit nodig.',
          'Mijn beste Botknots! Zwaar, maar eerlijk.',
          'Houd [Spatie] ingedrukt om hem op te laden. Hoe vaker je hem gebruikt, hoe sterker hij wordt.',
        ],
        onEnd: () => progress.set('got_club'),
      };
    }
    return say('Breng hem heel terug, hè. Of in elk geval de meeste stukken.');
  },
};

const lies: NpcDef = {
  id: 'lies',
  name: 'Kruidenvrouw Lies',
  look: 'lies',
  col: 12,
  row: 16,
  hasNews: () => !progress.has('lies_gift'),
  talk: (host) => {
    if (!progress.has('lies_gift')) {
      return {
        lines: [
          'Ga je op reis? Neem wat kruiden mee uit mijn tuin.',
          'Met As en Was maak je een Vuurbal [1], met Wortel en Water een Genezing [2].',
          'En vergeet Goudvis niet: druk op [E] en ze snuffelt verborgen ingrediënten op!',
        ],
        onEnd: () => {
          progress.set('lies_gift');
          host.addIngredients({ ash: 1, wax: 1, root: 1, water: 1 });
          host.floatText(host.hero.x, host.hero.y - 18, '+1 VAN ELK KRUID', '#8cf295');
        },
      };
    }
    return say('Mijn tuin bloeit al weken niet meer... Breng de zon terug, wil je?');
  },
};

const pim: NpcDef = {
  id: 'pim',
  name: 'Pim',
  look: 'pim',
  col: 20,
  row: 19,
  talk: () => say('Goudvis is een kat! Waarom heet ze dan Goudvis?', '...Ik vind het een rare naam. Maar wel een goede kat.'),
};

const bas: NpcDef = {
  id: 'bas',
  name: 'Visser Bas',
  look: 'bas',
  col: 25,
  row: 14,
  talk: () => say('De vijver is \'s ochtends al bevroren. Midden in de zomer! Dat heb ik nog nooit meegemaakt.'),
};

const KLAVERHOEVE: VillageDef = {
  id: 'village_home',
  name: 'Klaverhoeve',
  theme: 'green',
  cols: 32,
  rows: 24,
  layout: new GridBuilder(32, 24, '.')
    .border('T')
    .rect(15, 0, 16, 21, ',')
    .rect(3, 12, 28, 13, ',')
    .rect(24, 16, 28, 20, '~')
    .set(4, 3, 'T')
    .set(27, 3, 'T')
    .set(3, 18, 'T')
    .set(29, 8, 'T')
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
        name: 'Huis van Oma Brem',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-hearth', col: 2.5, row: 2, solid: true, anim: 'hearth-burn' },
          {
            tex: 'prop-shelf', col: 11, row: 1, solid: true,
            readable: { title: 'Oud boek', lines: ['"De Zonnesteen werd gesmeed toen Evermore nog jong was. Zolang hij heel is, blijft het land warm."'] },
          },
          { tex: 'prop-bed', col: 12, row: 5, solid: true },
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
        name: 'Smederij van Joris',
        floor: 'tile-stonefloor',
        props: [
          { tex: 'prop-hearth', col: 2.5, row: 2, solid: true, anim: 'hearth-burn' },
          { tex: 'prop-anvil', col: 6.5, row: 4, solid: true },
          { tex: 'prop-barrel', col: 11, row: 3, solid: true },
          { tex: 'prop-barrel', col: 12, row: 3, solid: true },
          {
            tex: 'prop-shelf', col: 8.5, row: 1, solid: true,
            readable: { title: 'Wapenrek', lines: ['Hamers, tangen en een rij onafgemaakte knotsen. Joris\' beste werk ligt er niet meer bij.'] },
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
        name: 'Huis van Pim',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-bed', col: 2, row: 4, solid: true },
          {
            tex: 'prop-shelf', col: 11, row: 1, solid: true,
            readable: { title: 'Kinderboek', lines: ['"De Kat Die Goud Vond". Op de kaft staat een zwart-witte kat met een gouden vis in haar bek.'] },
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
    { tex: 'prop-barrel', col: 25.5, row: 10, solid: true },
    {
      tex: 'prop-sign', col: 18, row: 3, solid: true,
      readable: { title: 'Wegwijzer', lines: ['Noord: Prehistoria-Dal. Pas op voor wilde zwijnen!'] },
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
        ? 'Oma Brem wil je eerst spreken. Ze woont in het huis met het rode dak.'
        : 'Je hebt een wapen nodig. Smid Joris woont in het huis met het blauwe dak.',
  },
  heroSpawn: { col: 16, row: 21 },
  dogSpawn: { col: 14, row: 21 },
  sniffSpots: [
    { col: 5, row: 15, ingredient: 'root' },
    { col: 21, row: 5, ingredient: 'ash' },
  ],
  intro: 'KLAVERHOEVE — Je dorp. De zon is vreemd koud vandaag... Oma Brem zocht je. Praat met mensen met [E].',
  objective: () =>
    !progress.has('brem_quest')
      ? 'Praat met Oma Brem (rood dak)'
      : !progress.has('got_club')
        ? 'Haal je wapen bij Smid Joris'
        : 'Ga naar het noorden',
};

// =====================================================================
// 2. MOSGROND — after the Spinnenburcht
// =====================================================================

const ida: NpcDef = {
  id: 'ida',
  name: 'Burgemeester Ida',
  look: 'ida',
  col: 13,
  row: 18,
  hasNews: () => !progress.has('ida_quest'),
  talk: () => {
    if (!progress.has('ida_quest')) {
      return {
        lines: [
          'Jij hebt Thraxx verslagen? De webben rond ons dorp zijn ineens verdwenen!',
          'Mosgrond staat bij je in het krijt. Maar je zoekt de weg naar het noorden, nietwaar?',
          'Die loopt onder de oude kapel door: het Schemergewelf. Daar is het zo donker dat je je eigen hand niet ziet.',
          'Koster Ward heeft een lantaarn. Je vindt hem in de kapel met het paarse dak.',
        ],
        onEnd: () => progress.set('ida_quest'),
      };
    }
    if (!progress.has('got_lantern')) return say('Koster Ward is in de kapel. Ga gerust naar binnen.');
    return say('Moge het licht je beschermen, reiziger.');
  },
};

const ward: NpcDef = {
  id: 'ward',
  name: 'Koster Ward',
  look: 'ward',
  col: 6.5,
  row: 4,
  hasNews: () => progress.has('ida_quest') && !progress.has('got_lantern'),
  talk: () => {
    if (!progress.has('ida_quest')) return say('De kapel is open voor wie rust zoekt. Spreek eerst met burgemeester Ida.');
    if (!progress.has('got_lantern')) {
      return {
        lines: [
          'Je wilt het Schemergewelf in? Dan neem je deze lantaarn mee.',
          'Maar let op: de olie raakt op. Bij een brandende vuurschaal vul je hem weer bij.',
          'De schimmen daar beneden zijn ontastbaar in het donker. Alleen vuurlicht maakt ze kwetsbaar.',
          'Steek alle vier de vuurschalen aan, dan vind je de uitgang naar het noorden.',
        ],
        onEnd: () => progress.set('got_lantern'),
      };
    }
    return say('De ingang van het gewelf is de stenen trap ten oosten van de kapel.');
  },
};

const mina: NpcDef = {
  id: 'mina',
  name: 'Waardin Mina',
  look: 'mina',
  col: 10,
  row: 4,
  talk: () =>
    say(
      'Welkom in Het Groene Mos! Warm je op bij het vuur.',
      'Men zegt dat de Zonnesteen in vijf scherven over het Vorstmeer verspreid ligt. Maar wie gaat er nou naar het Vorstmeer?',
    ),
};

const gerrit: NpcDef = {
  id: 'gerrit',
  name: 'Gerrit',
  look: 'web',
  col: 9,
  row: 10,
  talk: () => say('Ik heb drie dagen in een spinnenweb vastgezeten. Drie dagen! Ik plak nog steeds een beetje.'),
};

const MOSGROND: VillageDef = {
  id: 'village_moss',
  name: 'Mosgrond',
  theme: 'moss',
  cols: 32,
  rows: 24,
  layout: new GridBuilder(32, 24, '.')
    .border('T')
    .rect(15, 8, 16, 21, ',')
    .rect(4, 12, 27, 13, ',')
    .rect(26, 7, 27, 11, ',')
    .set(4, 4, 'T')
    .set(10, 3, 'T')
    .set(21, 3, 'T')
    .set(29, 16, 'T')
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
        name: 'De oude kapel',
        floor: 'tile-stonefloor',
        props: [
          { tex: 'prop-altar-small', col: 6.5, row: 2, solid: true },
          {
            tex: 'prop-shelf', col: 2, row: 1, solid: true,
            readable: { title: 'Gebedenboek', lines: ['"Zolang er vuur brandt in het gewelf, kan de duisternis niet binnenkomen."'] },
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
      row: 16,
      style: 'moss',
      interior: {
        id: 'inn',
        name: 'Herberg Het Groene Mos',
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
      row: 17,
      style: 'red',
      interior: {
        id: 'mayor_house',
        name: 'Huis van de burgemeester',
        floor: 'tile-wood',
        props: [
          {
            tex: 'prop-shelf', col: 3, row: 1, solid: true,
            readable: {
              title: 'Kroniek van Mosgrond',
              lines: ['"Het Schemergewelf was ooit de voorraadkamer van de zonnepriesters. Zij bewaarden daar het vuur voor de lange winter."'],
            },
          },
          { tex: 'prop-table', col: 7, row: 5, solid: true },
          { tex: 'prop-bed', col: 12, row: 5, solid: true },
          { tex: 'prop-rug', col: 7, row: 8 },
          { tex: 'prop-plant', col: 1, row: 8, solid: true },
        ],
        npcs: [],
      },
    },
  ],
  npcs: [ida, gerrit],
  props: [
    { tex: 'prop-crypt-door', col: 27, row: 6, solid: true },
    { tex: 'prop-lamp', col: 14, row: 11, solid: true },
    { tex: 'prop-lamp', col: 18, row: 11, solid: true },
    { tex: 'prop-well', col: 20.5, row: 16, solid: true },
    { tex: 'prop-barrel', col: 10, row: 16, solid: true },
    {
      tex: 'prop-sign', col: 24, row: 11, solid: true,
      readable: { title: 'Bord', lines: ['Oost: Ingang Schemergewelf. ALLEEN MET LICHT BETREDEN!'] },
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
        ? 'Een stenen trap naar beneden... het is er pikdonker. Misschien weet iemand in het dorp meer.'
        : 'Zonder lantaarn kom je daar niet ver. Koster Ward is in de kapel.',
  },
  heroSpawn: { col: 16, row: 21 },
  dogSpawn: { col: 14, row: 21 },
  sniffSpots: [
    { col: 5, row: 8, ingredient: 'wax' },
    { col: 27, row: 20, ingredient: 'water' },
  ],
  intro: 'MOSGROND — Een dorp dat jarenlang in de webben van Thraxx gevangen zat. De mensen kijken je dankbaar aan.',
  objective: () =>
    !progress.has('ida_quest')
      ? 'Praat met burgemeester Ida'
      : !progress.has('got_lantern')
        ? 'Haal de lantaarn (kapel)'
        : 'Ga het Schemergewelf in (oost)',
};

// =====================================================================
// 3. RIJPDAL — the snow village before the Vorstmeer
// =====================================================================

const olaf: NpcDef = {
  id: 'olaf',
  name: 'IJsvisser Olaf',
  look: 'olaf',
  col: 22,
  row: 15,
  hasNews: () => !progress.has('olaf_tip'),
  talk: () => {
    if (!progress.has('olaf_tip')) {
      return {
        lines: [
          'Op weg naar het Vorstmeer? Dan moet je dit weten.',
          'Op het gewone meerijs glij je door — stuur op tijd bij, anders lig je zo in een wak.',
          'Het dunne ijs kraakt onder jou, maar een lichte kat als Goudvis loopt er zo overheen. Wissel met [Tab]!',
        ],
        onEnd: () => progress.set('olaf_tip'),
      };
    }
    return say('Het ijs is dit jaar dikker dan ooit. En kouder.');
  },
};

const vera: NpcDef = {
  id: 'vera',
  name: 'Ziener Vera',
  look: 'vera',
  col: 9.5,
  row: 4,
  hasNews: () => !progress.has('vera_told'),
  talk: () => {
    if (!progress.has('vera_told')) {
      return {
        lines: [
          'Ik zag je komen, samen met je kat met de vreemde naam.',
          'In mijn glazen bol zie ik vijf lichtpuntjes op het Vorstmeer: de scherven van de Zonnesteen.',
          'Twee liggen op eilandjes van dun ijs. Alleen Goudvis kan ze halen.',
          'Breng ze samen naar het Zonnealtaar achter de ijspoort. Dan keert de zon terug.',
          'Ga nu. Het pad naar het meer ligt in het noorden.',
        ],
        onEnd: () => progress.set('vera_told'),
      };
    }
    return say('De scherven roepen je. Ik hoor ze zingen in de vorst.');
  },
};

const fien: NpcDef = {
  id: 'fien',
  name: 'Fien',
  look: 'sled',
  col: 12,
  row: 17,
  talk: () => say('Ik wil sleeën, maar de heuvel is te glad. Zelfs voor een slee!'),
};

const RIJPDAL: VillageDef = {
  id: 'village_snow',
  name: 'Rijpdal',
  theme: 'snow',
  cols: 32,
  rows: 24,
  layout: new GridBuilder(32, 24, '.')
    .border('T')
    .rect(15, 0, 16, 21, ',')
    .rect(3, 12, 28, 13, ',')
    .rect(20, 16, 26, 20, 'i')
    .set(4, 4, 'T')
    .set(27, 4, 'T')
    .set(4, 20, 'T')
    .set(28, 20, 'T')
    .set(12, 4, 'T')
    .build(),
  houses: [
    {
      col: 8,
      row: 9,
      style: 'snowblue',
      interior: {
        id: 'vera_house',
        name: 'Huis van Ziener Vera',
        floor: 'tile-wood',
        props: [
          {
            tex: 'prop-crystalball', col: 6.5, row: 4, solid: true,
            readable: { title: 'Glazen bol', lines: ['In de bol dwarrelt sneeuw rond vijf kleine, gouden zonnetjes.'] },
          },
          {
            tex: 'prop-shelf', col: 2, row: 1, solid: true,
            readable: { title: 'Sterrenkaart', lines: ['Een oude kaart van de hemel. Bij het sterrenbeeld "De Kat" staat in kleine letters: "zij die het verloren goud vindt".'] },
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
        name: 'Hut van Olaf',
        floor: 'tile-wood',
        props: [
          { tex: 'prop-hearth', col: 2.5, row: 2, solid: true, anim: 'hearth-burn' },
          {
            tex: 'prop-shelf', col: 10, row: 1, solid: true,
            readable: { title: 'Visserslogboek', lines: ['"Dag 41. Weer niets gevangen. Zelfs de vissen lijken te bevriezen."'] },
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
        name: 'Huis van Fien',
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
      readable: { title: 'Wegwijzer', lines: ['Noord: het Vorstmeer. Dun ijs! Niet betreden zonder kat.'] },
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
    lockedText: () => 'Een ijzige wind blaast van het meer. Ziener Vera wil je eerst spreken — haar huis heeft een blauw dak.',
  },
  heroSpawn: { col: 16, row: 21 },
  dogSpawn: { col: 14, row: 21 },
  sniffSpots: [
    { col: 5, row: 16, ingredient: 'ash' },
    { col: 27, row: 7, ingredient: 'root' },
  ],
  intro: 'RIJPDAL — Het laatste dorp voor het Vorstmeer. Alles is wit, en de kou bijt in je wangen.',
  objective: () => (!progress.has('vera_told') ? 'Bezoek Ziener Vera (blauw dak)' : 'Ga naar het Vorstmeer (noord)'),
};

export const VILLAGES: Record<VillageId, VillageDef> = {
  village_home: KLAVERHOEVE,
  village_moss: MOSGROND,
  village_snow: RIJPDAL,
};

export function isVillageId(zone: ZoneId): zone is VillageId {
  return zone === 'village_home' || zone === 'village_moss' || zone === 'village_snow';
}
