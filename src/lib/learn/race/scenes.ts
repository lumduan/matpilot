/**
 * The small drawn place above each plan of a race (docs/adr/0040-race-levels.md), at a moment of its
 * run: a kitchen, a counter, a factory, a bridge, a lift, and a bench with two arms. SVG for a
 * 360 by 160 picture, made from numbers alone. `--race-…` are the page's colours (globals.css), so a
 * scene is right in light and dark.
 */
import { floorOf, type JobId } from './jobs';
import { flatSlice, slice, slider } from './pictures';
import type { RaceId } from './races';
import type { Outcome, Step } from './run';

const mix = (a: number, b: number, part: number) => a + (b - a) * part;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const fixed = (x: number) => Math.round(x * 100) / 100;

/** How far through a job is, and whether it is going on. */
const partOf = (step: Step, time: number) => clamp((time - step.from) / (step.to - step.from || 1));
const isOn = (step: Step, time: number) => time >= step.from && time < step.to;
const stepOf = (outcome: Outcome, job: JobId): Step =>
  outcome.steps.find((step) => step.job === job)!;

const TABLE =
  '<rect x="-400" y="118" width="1160" height="142" fill="var(--race-wood)"/><rect x="-400" y="118" width="1160" height="4" fill="#0002"/>';

function dial(x: number, y: number, part: number, colour: string): string {
  const angle = 2 * Math.PI * Math.min(part, 0.999);
  const [ex, ey] = [fixed(x + 10 * Math.sin(angle)), fixed(y - 10 * Math.cos(angle))];
  return `<circle cx="${x}" cy="${y}" r="13" fill="var(--race-card)" stroke="#5a6675" stroke-width="2"/><path d="M${x} ${y}L${x} ${y - 10}A10 10 0 ${part > 0.5 ? 1 : 0} 1 ${ex} ${ey}Z" fill="${colour}"/>`;
}

const steam = (x: number, y: number, time: number): string =>
  [0, 1, 2]
    .map((i) => {
      const sway = fixed(4 * Math.sin(time * 3 + i));
      return `<path d="M${x - 10 + i * 10} ${y}q${sway} -7 0 -14q${-sway} -6 0 -11" fill="none" stroke="var(--race-mute)" stroke-width="2" stroke-linecap="round" opacity=".6"/>`;
    })
    .join('');

const crash = (x: number, y: number): string =>
  `<path d="M${x} ${y - 24}l6 13 14-6-6 13 13 6-13 6 6 13-14-6-6 13-6-13-14 6 6-13-13-6 13-6-6-13 14 6z" fill="#ffcf3f" stroke="#c53030" stroke-width="2.5"/>`;

const tick = (x: number, y: number) =>
  `<path d="m${x - 7} ${y} 5 6 9-12" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="m${x - 7} ${y} 5 6 9-12" fill="none" stroke="#1d7a43" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const cross = (x: number, y: number) =>
  `<path d="m${x - 6} ${y - 6} 12 12m0-12-12 12" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="m${x - 6} ${y - 6} 12 12m0-12-12 12" fill="none" stroke="#d12c2c" stroke-width="4.5" stroke-linecap="round"/>`;

/** A pot on its stove, its fire on or off. */
const pot = (x: number, fire: boolean) =>
  `<path d="M${x - 47} 84h94" stroke="#7c8894" stroke-width="7" stroke-linecap="round"/><path d="M${x - 35} 75h70v34a7 7 0 0 1-7 7h-56a7 7 0 0 1-7-7z" fill="#c9d3de" stroke="#6b7886" stroke-width="2"/><rect x="${x - 37}" y="115" width="74" height="5" rx="2" fill="${fire ? '#ff7a2e' : '#4a5562'}"/>`;

/** The cook: a white hat, a blue shirt; `look` 1 turns the head to the right. */
const cook = (x: number, arms: string, look = 0) =>
  `<g transform="translate(${x} 0)"><circle cx="0" cy="26" r="15" fill="#f0c27b"/><path d="M-15 20a15 15 0 0 1 30 0z" fill="#fff" stroke="#9aa5b1"/><circle cx="${-5 + 6 * look}" cy="27" r="1.8" fill="#222"/><circle cx="${5 + 6 * look}" cy="27" r="1.8" fill="#222"/><path d="M-14 44h28v16h-28z" fill="#1f5fbf"/>${arms}</g>`;

function eggs(outcome: Outcome, time: number): string {
  const step = (job: JobId) => stepOf(outcome, job);
  const boil = step('boil');
  const busy = (['pot', 'chop', 'toast'] as const).find((job) => isOn(step(job), time));
  const x = busy ? { pot: 75, chop: 190, toast: 292 }[busy] : 132;
  const cooking = isOn(boil, time);
  const egg = (ex: number, ey: number) =>
    `<ellipse cx="${ex}" cy="${ey}" rx="9" ry="11" fill="#fff6ea" stroke="#c9a27a" stroke-width="1.5"/>`;
  const cut = partOf(step('chop'), time) * 4;
  const shake = fixed(3 * Math.sin(time * 9));
  return `${TABLE}${egg(56, 72)}${egg(94, 72)}${egg(75, 69)}${pot(75, cooking)}${dial(75, 95, partOf(boil, time), '#e0ac2e')}${cooking || time >= boil.to ? steam(75, 55, time) : ''}
    <rect x="155" y="108" width="72" height="11" rx="3" fill="#b98a55"/>${[0, 1, 2, 3].map((i) => `<rect x="${164 + i * 14}" y="100" width="${cut > i ? 5 : 11}" height="9" rx="2" fill="#4fae62"/>`).join('')}
    <ellipse cx="288" cy="112" rx="34" ry="7" fill="#3c4550"/><rect x="318" y="108" width="34" height="6" rx="3" fill="#3c4550"/>${time >= step('toast').from ? flatSlice(288, 105, 38, partOf(step('toast'), time) > 0.5) : ''}
    ${cook(x, busy ? `<path d="M-14 47L-20 ${88 + shake}M14 47L18 ${88 - shake}" stroke="#f0c27b" stroke-width="6" stroke-linecap="round"/>` : '<path d="M-16 50h32" stroke="#f0c27b" stroke-width="7" stroke-linecap="round"/>')}`;
}

/** A guest at the counter: `press` is their hand on the bell. */
const guest = (x: number, colour: string, press: boolean) =>
  `<circle cx="${x}" cy="62" r="11" fill="#f0c27b" stroke="#8a5f22" stroke-width="1.2"/><circle cx="${x - 5}" cy="62" r="1.5" fill="#222"/><circle cx="${x + 2}" cy="62" r="1.5" fill="#222"/><path d="M${x - 13} 104V88q0-13 13-13t13 13v16z" fill="${colour}" stroke="#1b1f24" stroke-width="1"/>${press ? `<path d="M${x - 9} 88L${x - 21} 97" stroke="#f0c27b" stroke-width="6" stroke-linecap="round"/>` : ''}`;

function bell(outcome: Outcome, time: number): string {
  const stir = outcome.steps.find((step) => step.job.startsWith('stir') && isOn(step, time));
  const eyes = outcome.steps.filter((step) => step.job.startsWith('look'));
  // A look lasts a moment: the picture keeps it for half a second, or nobody would see it.
  const looking = eyes.some((eye) => eye.to - eye.from < 0.1 && Math.abs(time - eye.from) < 0.3);
  const listens = eyes.some((eye) => eye.to - eye.from > 0.1);
  const noticed = outcome.guests.some(
    (each) => each.seen !== null && time >= each.seen && time < each.seen + 1.6,
  );
  const spoon = stir ? time * 5 : 0.6;
  const [sx, sy] = [fixed(75 + 17 * Math.cos(spoon)), fixed(74 + 4 * Math.sin(spoon))];
  const colours = ['#8d74dd', '#4fae62', '#e0708d'];
  const people = outcome.guests.map((each, i) => {
    const x = 236 + i * 46;
    const pressing = time >= each.from && time < Math.max(each.to, each.from + 0.5);
    const mark =
      each.seen !== null && time >= each.seen
        ? tick(x, 38)
        : each.seen === null && time >= Math.max(each.to, each.from + 0.5)
          ? cross(x, 38)
          : pressing
            ? `<path d="M${x - 32} 82q-6 5-6 12m8-17q-10 7-10 18" fill="none" stroke="#1f5fbf" stroke-width="2.5" stroke-linecap="round"/>`
            : '';
    const ring = `<path d="M${x - 34} 107a8 9 0 0 1 16 0z" fill="#f7c531" stroke="#8a6200" stroke-width="1.5"/><circle cx="${x - 26}" cy="${pressing ? 97 : 95.5}" r="2.4" fill="#d9412f"/>`;
    return `${guest(x, colours[i]!, pressing)}${ring}${mark}`;
  });
  return `${TABLE}${pot(75, true)}<ellipse cx="75" cy="76" rx="33" ry="5" fill="#f28a2e" stroke="#b9561a" stroke-width="1.5"/>${steam(100, 62, time)}
    ${cook(62, `<path d="M-14 47L-20 60" stroke="#f0c27b" stroke-width="6" stroke-linecap="round"/><path d="M14 47L${fixed(sx - 60)} 58" stroke="#f0c27b" stroke-width="6" stroke-linecap="round"/>`, looking || noticed ? 1 : 0)}
    <path d="M${sx} ${sy}L${fixed(sx + 3)} 48" stroke="#8a5a22" stroke-width="5" stroke-linecap="round"/>
    <path d="M150 118V${noticed ? 34 : 70}" stroke="#4a5562" stroke-width="4" stroke-linecap="round"/>${noticed ? '<path d="M152 34h34l-9 11 9 11h-34z" fill="#1d7a43" stroke="#0d3b20" stroke-width="1.5"/>' : '<path d="M152 70l12 30-12-4z" fill="#8fb79d"/>'}
    ${looking ? '<path d="M92 26H212" stroke="#1f5fbf" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>' : ''}
    <rect x="192" y="106" width="168" height="14" rx="3" fill="#8a6a45"/>
    ${listens ? '<path d="M150 118v8H330v-6M238 126v-6M284 126v-6" fill="none" stroke="#1f5fbf" stroke-width="2.5"/>' : ''}
    ${people.join('')}`;
}

function tray(outcome: Outcome, time: number): string {
  const { round } = outcome;
  const work = round - 1;
  const at = Math.min(time, outcome.end - 1e-6);
  const turns = Math.floor(at / round);
  const now = at - turns * round;
  const turn = Math.max(0, now - work);
  const over = time >= outcome.end;
  const places = [90, 180, 270] as const;
  const colours = ['#5b94e6', '#e0708d', '#8d74dd'];
  const blocks = [-1, 0, 1, 2].map((q) => {
    const x = fixed(places[0] + (q + turn) * 90);
    if (x < 24 || x > 336) return '';
    return `<rect x="${x - 14}" y="92" width="28" height="16" rx="3" fill="${q + turn >= 1.5 ? '#e0708d' : '#f4d583'}" stroke="#0004"/>`;
  });
  const machines = (['press', 'stamp', 'check'] as const).map((job, i) => {
    const step = stepOf(outcome, job);
    const takes = step.to - step.from;
    const works = time >= 0 && !over && now < takes;
    const down = works && job !== 'check' ? 26 * Math.sin((Math.PI * now) / takes) : 0;
    const x = places[i]!;
    return `<rect x="${x - 5}" y="14" width="10" height="${fixed(26 + down)}" fill="#5a6675"/><rect x="${x - 19}" y="${fixed(38 + down)}" width="38" height="16" rx="4" fill="${colours[i]}"/>${job === 'check' && works ? `<path d="M${x - 8} 56L${x - 14} 90h28L${x + 8} 56z" fill="#ffe27a" opacity=".55"/>` : ''}`;
  });
  return `${TABLE}<rect x="30" y="108" width="300" height="12" rx="6" fill="#8b97a5"/>${blocks.join('')}${machines.join('')}`;
}

const RED = '#d9412f';
const BLUE = '#2f6fd0';

/** Where the two sliders of race 4 are: across, up or down the picture, and what they show. */
interface Slider {
  readonly x: number;
  readonly y: number;
  readonly mark?: 'stuck' | 'waits' | 'done';
}
/** At its own bank, nose to nose in the middle, and across, out of the way: red's x. */
const [BANK, MIDDLE, ACROSS] = [42, 157, 322];
const LANE = 84;

function bridge(outcome: Outcome, time: number): string {
  const { steps } = outcome;
  const sideOf = (c: 0 | 1) => steps.filter((step) => step.branch === c);
  const mirror = (at: Slider, c: 0 | 1): Slider => (c === 0 ? at : { ...at, x: 360 - at.x });
  const crossing = (part: number): Slider => ({
    // It stays on the other bank, where it can be seen: both are across.
    x: mix(BANK, ACROSS, clamp(part)),
    // Off the bridge, it makes room for the one who comes the other way.
    y: mix(LANE, 38, clamp((part - 0.84) / 0.16)),
    ...(part >= 1 ? { mark: 'done' as const } : {}),
  });
  const own = steps.some((step) => step.job.endsWith('Back'));
  const signs: { left: string | null; right: string | null } = { left: null, right: null };

  const where = ([0, 1] as const).map((c): Slider => {
    const mine = sideOf(c);
    if (own) {
      // The AI's: in, nose to nose, back, wait, and again (or over, once one waits longer).
      const now = outcome.never ? Math.max(0, time) % outcome.round : time;
      const [back, wait, over] = mine;
      if (over && now >= over.from) return mirror(crossing(partOf(over, now)), c);
      if (now >= wait!.from) return mirror({ x: BANK, y: LANE, mark: 'waits' }, c);
      const part = partOf(back!, now);
      const inside = part < 0.43 ? part / 0.43 : part < 0.57 ? 1 : (1 - part) / 0.43;
      const at = { x: mix(BANK, MIDDLE, clamp(inside)), y: LANE };
      return mirror(part >= 0.43 && part < 0.57 ? { ...at, mark: 'stuck' } : at, c);
    }
    for (const step of mine) {
      const half = step.job.endsWith('Left') ? 'left' : 'right';
      const letGo = step.never ? Infinity : mine.at(-1)!.to;
      if (!step.never && time >= step.from && time < letGo) signs[half] = c === 0 ? RED : BLUE;
      // Stuck: the first half is held for ever.
      if (outcome.never && !step.never && time >= step.from) signs[half] = c === 0 ? RED : BLUE;
    }
    const [first, second] = mine;
    if (!outcome.never) {
      if (time < first!.from) {
        return mirror(time < 0 ? { x: BANK, y: LANE } : { x: BANK, y: LANE, mark: 'waits' }, c);
      }
      return mirror(crossing((time - first!.from) / (second!.to - first!.from)), c);
    }
    // Each has one half and wants the other's. The one who took the far half cannot even go in.
    const near = first!.job === (c === 0 ? 'redLeft' : 'blueRight');
    const part = near ? partOf(first!, time) : 0;
    const at = { x: mix(BANK, MIDDLE, part), y: LANE };
    return mirror(time >= first!.to ? { ...at, mark: 'stuck' } : at, c);
  });
  const mark = ({ x, y, mark: what }: Slider) => {
    if (what === 'done') return tick(x, y - 24);
    if (what === 'stuck') {
      return `<path d="M${x} ${y - 44}v13" stroke="#d12c2c" stroke-width="6" stroke-linecap="round"/><circle cx="${x}" cy="${y - 23}" r="3.5" fill="#d12c2c"/>`;
    }
    if (what === 'waits') {
      return `<g transform="translate(${x - 11} ${y - 45}) scale(.46)"><path d="M12 3h24M12 47h24" stroke="#5b4630" stroke-width="5" stroke-linecap="round"/><path d="M15 5h18c0 9-7 14-7 20s7 11 7 20H15c0-9 7-14 7-20s-7-11-7-20z" fill="#fff" stroke="#5b6876" stroke-width="3"/><path d="M17 44c.5-7 5-9 7-12 2 3 6.5 5 7 12z" fill="#e0ac2e"/></g>`;
    }
    return '';
  };
  const half = (x: number, holder: string | null) =>
    `<rect x="${x}" y="68" width="100" height="36" fill="#c9a36a" stroke="#6d4f27" stroke-width="2"/>${[20, 40, 60, 80].map((dx) => `<path d="M${x + dx} 69v34" stroke="#a37f49" stroke-width="1.5"/>`).join('')}<path d="M${x + 50} 68V44" stroke="#4a5562" stroke-width="3"/><rect x="${x + 36}" y="28" width="28" height="18" rx="4" fill="${holder ?? '#fff'}" stroke="#1b1f24" stroke-width="2"/>`;
  return `<rect x="-400" y="-100" width="1160" height="360" fill="#8cc3ea"/>${[20, 56, 118, 144].map((y, i) => `<path d="M${96 + i * 12} ${y}q9-6 18 0t18 0M${196 + i * 9} ${y + 5}q9-6 18 0t18 0" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>`).join('')}
    <path d="M-400 -100H76V0q8 40-2 80t4 80V260H-400zM760 -100H284V0q-8 40 2 80t-4 80V260H760z" fill="#8fc98a" stroke="#4f8a55" stroke-width="2"/>
    ${half(80, signs.left)}${half(180, signs.right)}
    ${slider(where[1]!.x, where[1]!.y, BLUE, -1, 1.7)}${slider(where[0]!.x, where[0]!.y, RED, 1, 1.7)}${where.map(mark).join('')}`;
}

/** Somebody at a floor's door; the longer they wait, the longer their beard. */
const waiting = (x: number, base: number, waited: number, colour: string) => {
  const beard = clamp((waited - 3) / 12) * 11;
  return `<path d="M${x - 6} ${base}v-7q0-5 6-5t6 5v7z" fill="${colour}" stroke="#1b1f24" stroke-width=".8"/><circle cx="${x}" cy="${base - 16.5}" r="5.2" fill="#f0c27b" stroke="#8a5f22" stroke-width=".8"/>${beard > 1 ? `<path d="M${x - 4.5} ${base - 15.5}q4.5 3 9 0l-1.5 ${fixed(beard * 0.7)}-3 ${fixed(beard * 0.3)}-3-${fixed(beard * 0.3)}z" fill="#fff" stroke="#7c8894" stroke-width=".8"/>` : ''}`;
};

function lift(outcome: Outcome, time: number): string {
  const HEIGHT = 30;
  const base = (floor: number) => 154 - (floor - 1) * HEIGHT;
  const colours = ['', '#cfd8e6', '#97d6a3', '#f4d583', '#ffb26b', '#c7b8f0'];
  const { visits, act } = outcome;
  const now = visits.find((visit) => time < visit.to) ?? null;
  const before = now ? visits[visits.indexOf(now) - 1] : visits.at(-1);
  const from = before ? floorOf(before.job)! : 1;
  const to = now ? floorOf(now.job)! : from;
  const part = now ? clamp((time - now.from) / (now.to - now.from)) : 0;
  const y = fixed(mix(base(from), base(to), part));

  const people = [1, 2, 3, 4, 5].map((floor) => {
    const stops = visits.filter((visit) => floorOf(visit.job) === floor);
    if (act === 0 ? stops.length === 0 : ![1, 2, 5].includes(floor)) return '';
    const done = stops.filter((visit) => visit.to <= time);
    // On the quiet day everybody has gone once they were fetched; on the busy one more come.
    if (act === 0 && done.length > 0) return '';
    const since = done.at(-1)?.to ?? 0;
    const waited = Math.max(0, time) - since;
    if (done.length > 0 && waited < 0.4) return '';
    return waiting(222, base(floor), waited, colours[floor]!);
  });
  const riders = act === 0 ? visits.filter((visit) => visit.to <= time).length : 0;
  const forgotten = outcome.waits?.longest === null && time >= outcome.end;
  return `<rect x="96" y="3" width="168" height="151" rx="4" fill="var(--race-card)" stroke="#5b6876" stroke-width="3"/>
    ${[1, 2, 3, 4, 5].map((floor) => `<path d="M97 ${base(floor)}h166" stroke="#9aa5b1" stroke-width="2"/><circle cx="118" cy="${base(floor) - 15}" r="9.5" fill="#1b2736"/><text x="118" y="${base(floor) - 10}" text-anchor="middle" font-size="14" font-weight="700" fill="#ffd84d">${floor}</text>`).join('')}
    <rect x="146" y="5" width="44" height="148" fill="#aab4c0"/><path d="M168 5V${y - 27}" stroke="#1b1f24" stroke-width="2"/>
    <rect x="149" y="${y - 28}" width="38" height="28" rx="2" fill="#ffe9a8" stroke="#1b1f24" stroke-width="2.5"/>${Array.from({ length: riders }, (_, i) => `<circle cx="${155.5 + i * 8.5}" cy="${y - 13}" r="3.8" fill="#f0c27b" stroke="#8a5f22" stroke-width=".8"/><path d="M${152 + i * 8.5} ${y - 1.5}v-4q0-4 3.5-4t3.5 4v4z" fill="${colours[floorOf(visits[i]!.job)!]}"/>`).join('')}
    ${people.join('')}${forgotten ? cross(244, base(5) - 14) : ''}
    <rect x="-400" y="154" width="1160" height="106" fill="var(--race-wood)"/>`;
}

function dinner(outcome: Outcome, time: number): string {
  const step = (job: JobId) => stepOf(outcome, job);
  const [bread, breadOn, egg, eggOn] = [step('bread'), step('breadOn'), step('egg'), step('eggOn')];
  /** An arm's way to the plate, there and back: 0 at its side, 1 over the plate. */
  const reach = ({ from }: Step) => {
    const at = time - from;
    return at < 0 ? 0 : at < 1 ? at : at < 2 ? 1 : at < 3 ? 3 - at : 0;
  };
  const crashed = outcome.fault?.crash ?? false;
  const [a, b] = [reach(breadOn), reach(eggOn)].map((at) =>
    crashed ? Math.min(at, 0.78) : at,
  ) as [number, number];
  const toastDown = time >= breadOn.from + 1.5 && !crashed;
  const eggDown = time >= eggOn.from + 1.5 && !crashed;
  const hand = (side: number, at: number) =>
    [
      fixed(mix(side, 180, at)),
      fixed(78 - 26 * Math.sin(Math.PI * Math.min(at, 1) * 0.5) * (at < 1 ? 1 : 0.35)),
    ] as const;
  const [ax, ay] = hand(118, a);
  const [bx, by] = hand(242, b);
  const arm = (post: number, x: number, y: number, colour: string) =>
    `<path d="M${post} 18L${x} ${y}" stroke="#2c3440" stroke-width="13" stroke-linecap="round"/><path d="M${post} 18L${x} ${y}" stroke="${colour}" stroke-width="9" stroke-linecap="round"/><circle cx="${post}" cy="18" r="9" fill="#5a6675"/>`;
  return `${TABLE}${time < breadOn.from + 0.5 || (crashed && a < 0.1) ? slice(70, 88, 34, 24, time >= bread.to) : ''}<rect x="42" y="92" width="56" height="28" rx="6" fill="#e9edf2" stroke="#7c8894" stroke-width="2"/><rect x="99" y="${isOn(bread, time) ? 106 : 97}" width="7" height="6" rx="2" fill="#5a6675"/>${dial(70, 136, partOf(bread, time), '#e0ac2e')}
    <ellipse cx="290" cy="114" rx="34" ry="7" fill="#3c4550"/>${dial(290, 137, partOf(egg, time), '#f28a2e')}${isOn(egg, time) ? steam(290, 104, time) : ''}${time >= egg.from && !eggDown && b <= 0.1 ? '<ellipse cx="290" cy="110" rx="19" ry="5" fill="#fff"/><circle cx="290" cy="107" r="6" fill="#f5a623"/>' : ''}
    <ellipse cx="180" cy="120" rx="44" ry="9" fill="#fff" stroke="#9aa5b1" stroke-width="2"/>${toastDown ? flatSlice(180, 113, 52, true) : ''}${eggDown ? '<ellipse cx="180" cy="107" rx="19" ry="5" fill="#fff" stroke="#ddd"/><circle cx="180" cy="104" r="6" fill="#f5a623"/>' : ''}
    ${arm(28, ax, ay, '#f6c92e')}${a > 0.1 && !toastDown ? flatSlice(ax, ay + 7, 34, true) : ''}${arm(332, bx, by, '#3b82e0')}${b > 0.1 && !eggDown ? `<ellipse cx="${bx}" cy="${by + 7}" rx="14" ry="5" fill="#fff" stroke="#bbb"/><circle cx="${bx}" cy="${by + 4}" r="5" fill="#f5a623"/>` : ''}
    ${crashed && time >= outcome.fault!.at + 0.7 ? crash(180, 70) : ''}${outcome.ok && time >= outcome.end && outcome.cold <= 1 ? steam(180, 90, time) : ''}`;
}

const SCENES: Readonly<Record<RaceId, (outcome: Outcome, time: number) => string>> = {
  eggs,
  bell,
  tray,
  bridge,
  lift,
  dinner,
};

/** The race's place at a moment of a plan's run; a time below 0 is before it starts. */
export const sceneOf = (outcome: Outcome, time: number): string =>
  SCENES[outcome.race](outcome, Math.min(time, outcome.end));
