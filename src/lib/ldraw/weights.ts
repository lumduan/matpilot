/**
 * A robot's weight from its LEGO model (ADR 0020, D6 as amended on 2026-12-01): the parts'
 * published weights added up, until the maintainer weighs the SPIKE parts on a kitchen scale.
 *
 * The figures were looked up on 2026-12-01:
 * - the hub without its battery is LEGO Education's own figure (its tech spec sheet);
 * - everything else is from BrickLink's catalogue, which calls its weights a general guide. Each
 *   has its catalogue page. For the angular motors the catalogue item includes the cable; for the
 *   small motor and the sensors the page does not say.
 * A part with no figure here counts by the size of its box (./parts.ts), at PLASTIC_G_PER_MM3.
 * A part the size table does not know counts nothing, and the result says how many there were.
 * A hub counts with its battery, because a robot carries one whether its model shows it or not;
 * a battery placed on its own (BrickLink Studio places it so) counts nothing.
 */
import { place, type LdrawModel, type Vec3 } from './model';
import { partBox, type BoxTable } from './parts';

export interface PartWeight {
  readonly grams: number;
  /** What was weighed, and where the figure comes from. */
  readonly what: string;
  /** The pages that give it. */
  readonly sources: readonly string[];
}

const BRICKLINK = 'https://www.bricklink.com/v2/catalog/catalogitem.page?P=';
const HUB_SPEC =
  'https://assets.education.lego.com/v3/assets/blt293eea581807678a/bltf512a371e82f6420/5f8801baf4f4cf0fa39d2feb/techspecs_techniclargehub.pdf';
const BATTERY_G = 86.7;

/** A figure from one BrickLink catalogue page. */
const catalogue = (grams: number, item: string, what: string): PartWeight => ({
  grams,
  what: `${what} (BrickLink ${item})`,
  sources: [`${BRICKLINK}${item}`],
});

/** By the part's LDraw name without its pattern or assembly ending (as ./parts.ts finds sizes). */
export const PART_WEIGHTS: ReadonlyMap<string, PartWeight> = new Map<string, PartWeight>([
  [
    '45601',
    {
      grams: 63 + BATTERY_G,
      what: `the SPIKE Prime hub, 63 g without its battery (LEGO Education’s tech spec: “Hub Weight 63 g (without battery)”), and its battery, ${BATTERY_G} g (BrickLink 55422c01)`,
      sources: [HUB_SPEC, `${BRICKLINK}55422c01`],
    },
  ],
  [
    '67718',
    {
      grams: 63.12 + BATTERY_G,
      what: `the Robot Inventor hub, 63.12 g (BrickLink 67718c01, the same figure as the SPIKE hub’s entry), and its battery, ${BATTERY_G} g (BrickLink 67704c01)`,
      sources: [`${BRICKLINK}67718c01`, `${BRICKLINK}67704c01`],
    },
  ],
  ['54675', catalogue(70.98, '54675c01', 'the large angular motor with its cable')],
  ['54696', catalogue(49.53, '54696c01', 'the medium angular motor with its cable')],
  ['68488', catalogue(23, '68488c01', 'the small angular motor')],
  ['37308', catalogue(12.85, '37308c01', 'the colour sensor')],
  ['37316', catalogue(34.38, '37316c01', 'the distance sensor')],
  ['37312', catalogue(18.81, '37312c01', 'the force sensor')],
  ['39367', catalogue(14.3, '39367pb01', 'the 56 mm wheel with its moulded tyre')],
  ['49295', catalogue(27.2, '49295pb01', 'the 88 mm wheel with its moulded tyre')],
  ['39370c01', catalogue(9.04, '39370c01', 'the ball caster with its 19 mm ball')],
  // BrickLink Studio places the ball caster as its two parts.
  ['39370', catalogue(4.11, '39370', 'the ball caster’s H-shaped beam, without its ball')],
  ['52629', catalogue(4.99, '52629', 'the ball caster’s 19 mm ball')],
  [
    '45610',
    {
      grams: 0,
      what: `the hub’s battery on its own: counted with the hub, which always counts its ${BATTERY_G} g battery`,
      sources: [`${BRICKLINK}55422c01`],
    },
  ],
  ['39369', catalogue(55.91, '39369', 'the panel plate 11 × 19')],
  ['39790', catalogue(12.96, '39790', 'the frame 11 × 15')],
  ['64179', catalogue(5.3, '64179', 'the frame 5 × 7')],
  ['18654', catalogue(0.17, '18654', 'the beam 1')],
  ['60483', catalogue(0.54, '60483', 'the beam 2 with an axle hole')],
  ['32523', catalogue(0.7, '32523', 'the beam 3')],
  ['32316', catalogue(1.25, '32316', 'the beam 5')],
  ['32524', catalogue(1.74, '32524', 'the beam 7')],
  ['40490', catalogue(2.59, '40490', 'the beam 9')],
  ['32525', catalogue(2.8, '32525', 'the beam 11')],
  ['41239', catalogue(3.3, '41239', 'the beam 13')],
  ['32278', catalogue(4, '32278', 'the beam 15')],
  ['32526', catalogue(1.77, '32526', 'the L-shaped beam 3 × 5')],
  ['32449', catalogue(0.55, '32449', 'the thin beam 4 with axle holes')],
  ['11478', catalogue(0.7, '11478', 'the thin beam 5 with axle holes')],
  ['32184', catalogue(0.64, '32184', 'the cross block 3 with a middle pin hole')],
  ['2780', catalogue(0.2, '2780', 'the pin with friction')],
  ['6558', catalogue(0.37, '6558', 'the long pin with friction')],
  ['3673', catalogue(0.16, '3673', 'the pin')],
  ['43093', catalogue(0.26, '43093', 'the axle pin with friction')],
  ['3705', catalogue(0.59, '3705', 'the axle 4')],
  ['32073', catalogue(0.66, '32073', 'the axle 5')],
  ['3706', catalogue(0.86, '3706', 'the axle 6')],
  ['44294', catalogue(1.05, '44294', 'the axle 7')],
  ['3707', catalogue(1.18, '3707', 'the axle 8')],
  ['3737', catalogue(1.49, '3737', 'the axle 10')],
  ['3708', catalogue(1.82, '3708', 'the axle 12')],
  ['32062', catalogue(0.26, '32062', 'the axle 2 notched')],
  ['3713', catalogue(0.14, '3713', 'the bush')],
  ['3648', catalogue(1.17, '3648', 'the gear with 24 teeth')],
  ['94925', catalogue(0.7, '94925', 'the gear with 16 teeth')],
]);

/**
 * Grams for each cubic millimetre of a part's box, for parts with no figure: the middle of the
 * plastic parts above (their weight over their box's volume, 0.15 for the open frames to 0.8 for
 * the axles; the test works it out again).
 */
export const PLASTIC_G_PER_MM3 = 0.00055;

const LDU_MM = 0.4;

/** A part's figure: by its name, or the plain part it starts with (as partBox does). */
export function partWeight(name: string): PartWeight | null {
  let shorter = name;
  for (let step = 0; step < 4; step += 1) {
    const found = PART_WEIGHTS.get(shorter);
    if (found) return found;
    const next = shorter.replace(/(p[a-z0-9]{1,4}|c\d{1,2}|[a-z])$/, '');
    if (next === shorter || next === '') break;
    shorter = next;
  }
  return null;
}

export interface ModelWeight {
  /** The whole model, g. */
  readonly grams: number;
  /** Parts with a published figure, and how much they weigh. */
  readonly listed: number;
  readonly listedGrams: number;
  /** Parts counted by the size of their box. */
  readonly bySize: number;
  readonly bySizeGrams: number;
  /** Parts the size table does not know: counted as nothing. */
  readonly unknown: number;
}

/** One part's grams: its figure, or its box's volume times PLASTIC_G_PER_MM3; `null` when unknown. */
function gramsOf(name: string, table: BoxTable): { grams: number; listed: boolean } | null {
  const figure = partWeight(name);
  if (figure) return { grams: figure.grams, listed: true };
  const box = partBox(name, table);
  if (!box) return null;
  const volume = [0, 1, 2].reduce((v, i) => v * (box.max[i]! - box.min[i]!) * LDU_MM, 1);
  return { grams: volume * PLASTIC_G_PER_MM3, listed: false };
}

/** The model's weight: every part's figure, or its box's volume times PLASTIC_G_PER_MM3. */
export function modelWeight(model: LdrawModel, table: BoxTable): ModelWeight {
  let listed = 0;
  let listedGrams = 0;
  let bySize = 0;
  let bySizeGrams = 0;
  let unknown = 0;
  for (const part of model.parts) {
    const found = gramsOf(part.name, table);
    if (!found) unknown += 1;
    else if (found.listed) {
      listed += 1;
      listedGrams += found.grams;
    } else {
      bySize += 1;
      bySizeGrams += found.grams;
    }
  }
  return {
    grams: listedGrams + bySizeGrams,
    listed,
    listedGrams,
    bySize,
    bySizeGrams,
    unknown,
  };
}

export interface CentreOfMass {
  /** In the model's own (LDraw) frame, LDU. */
  readonly point: Vec3;
  /** The grams it places: parts with no size are left out. */
  readonly grams: number;
}

/**
 * Where the model's weight is (ADR 0020, D6): each part's grams, as modelWeight counts them, at the
 * middle of its box. A part's weight is not spread as its box is (a motor's or the hub's battery
 * may sit nearer one end), so the point is good to a few millimetres; `null` for no parts.
 */
export function centreOfMass(model: LdrawModel, table: BoxTable): CentreOfMass | null {
  let grams = 0;
  const sum = [0, 0, 0];
  for (const part of model.parts) {
    const found = gramsOf(part.name, table);
    const box = partBox(part.name, table);
    if (!found || !box || found.grams === 0) continue;
    const middle: Vec3 = [
      (box.min[0] + box.max[0]) / 2,
      (box.min[1] + box.max[1]) / 2,
      (box.min[2] + box.max[2]) / 2,
    ];
    const at = place(part.m, part.t, middle);
    for (let axis = 0; axis < 3; axis += 1) sum[axis] = sum[axis]! + found.grams * at[axis]!;
    grams += found.grams;
  }
  if (grams === 0) return null;
  return { point: [sum[0]! / grams, sum[1]! / grams, sum[2]! / grams], grams };
}
