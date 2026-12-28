/**
 * The course as a plan for a class or a club (/docs/teaching): its units in stretches, each with
 * the number the Learn map gives it. The words for each stretch are the page's own, in each
 * language; the units' names come from the word tables. ./plan.test.ts holds this to the course: a
 * new unit needs its place here.
 */
export const PLAN = [
  [
    { id: 'moves', number: 1 },
    { id: 'loops', number: 2 },
  ],
  [
    { id: 'sensors', number: 3 },
    { id: 'lines', number: 4 },
  ],
  [
    { id: 'functions', number: 5 },
    { id: 'variables', number: 6 },
  ],
  [
    { id: 'claw', number: 7 },
    { id: 'sure', number: 9 },
    { id: 'mission', number: 10 },
  ],
  [
    { id: 'controller', number: 8 },
    { id: 'inputs', number: 11 },
    { id: 'parking', number: 12 },
    { id: 'tables', number: 13 },
    { id: 'together', number: 14 },
    { id: 'team', number: 15 },
    { id: 'events', number: 16 },
    { id: 'where', number: 17 },
  ],
] as const;
