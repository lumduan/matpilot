/** For the tests (vitest.config.mts): every language's words are in, as on a page showing them. */
import { SPANISH } from './spanish';
import { addWords } from './tables';
import { THAI } from './thai';

addWords('th', THAI);
addWords('es', SPANISH);
