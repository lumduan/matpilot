/**
 * Boards on a USB cable that run MicroPython (an ESP32 first): the connection only, for the page
 * /lab/esp32. No blocks, no robots, nothing stored on a board.
 */
export { benchReport } from './report';
export {
  Bench,
  describePort,
  INITIAL_BENCH_STATE,
  pinToTry,
  type BenchState,
  type BenchStatus,
  type OtherBoard,
  type PinsNow,
  type ReadBack,
  type RunEnd,
  type RunKind,
  type RunRecord,
} from './bench';
export { browserSerial } from './board-port';
export { lightPins, readablePins, type Chip } from './chips';
export { PROGRAM_LIMIT } from './guard';
export type { BoardFacts, Guess } from './probe';
export { EXAMPLES, type ExampleId, type LightAction, type ReadKind } from './programs';
