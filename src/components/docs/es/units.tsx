// from: src/app/(site)/docs/teaching/units/page.tsx bc58fba6cb4f

import { DocsNext } from '../DocsNav';
import { UnitSheets } from '../UnitSheets';
import SHEETS from './unit-sheets.json';

/**
 * Unit by unit (/docs/teaching/units) in Spanish (ADR 0061). The sheets' words are in
 * ./unit-sheets.json, each with the fingerprint of the English it says again.
 */
export default function UnitsDocsEs() {
  return (
    <>
      <h1>Unidad por unidad</h1>
      <p className="home-lead">
        Una hoja para cada unidad: de qué trata, dos minutos sin computadora, qué preguntar y dónde
        es fácil equivocarse. Imprime la de la próxima unidad que vas a enseñar.
      </p>
      <UnitSheets texts={SHEETS} />
      <section className="doc-section" aria-labelledby="sheets-title">
        <h2 id="sheets-title">Sobre las hojas</h2>
        <ul className="doc-notes">
          <li>
            <strong>Preguntas, no respuestas.</strong> Las niñas y los niños encuentran la
            respuesta. Las pistas de cada nivel están ahí para cuando alguien se atasca.
          </li>
          <li>
            <strong>Donde es fácil equivocarse</strong> sale de los niveles: es un error que
            muestra, a propósito, el nivel que se nombra al lado. Nadie ha contado cada cuánto lo
            cometen las niñas y los niños.
          </li>
          <li>
            <strong>Niveles, no minutos.</strong> Cuánto tarda un nivel depende de cada niña o niño,
            así que las hojas dicen cuántos hay y cuáles pueden esperar.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/teaching/units" />
    </>
  );
}
