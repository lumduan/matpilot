'use client';

// from: src/components/docs/PybricksCredit.tsx 7e2ddabef751

import { MATPILOT_SOURCE, PYBRICKS } from '@/lib/links';
import { HeartIcon } from '../icons';

/**
 * ../PybricksCredit.tsx in Spanish (ADR 0061): the same facts and the same links, from the same
 * sources (cited there). Pybricks' names (DriveBase, Motor, ColorSensor) stay as they are.
 */
export function PybricksCreditEs({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className="doc-credit" id="pybricks" aria-labelledby="pybricks-title">
      <Heading id="pybricks-title">Construido sobre Pybricks</Heading>
      <p>
        MatPilot no podría existir sin{' '}
        <a href={PYBRICKS.site} target="_blank" rel="noopener">
          <strong>Pybricks</strong>
        </a>
        , software gratuito y de código abierto para hubs LEGO®, creado por Laurens Valk y David
        Lechner con contribuciones de personas de todo el mundo. Pybricks hace las partes difíciles;
        MatPilot les agrega bloques, robots y tapetes:
      </p>
      <ul className="doc-credit-list">
        <li>
          <strong>El firmware de tu hub</strong> es Pybricks. Ejecuta todos los programas y hace que
          los motores y los sensores sigan funcionando.
        </li>
        <li>
          <strong>Para conectar y ejecutar</strong> se usa el protocolo de Pybricks, de la misma
          manera en que la propia app de Pybricks se comunica con el hub.
        </li>
        <li>
          <strong>Cada bloque crea Python de Pybricks</strong>: <code>DriveBase</code>,{' '}
          <code>Motor</code>, <code>ColorSensor</code> y los demás son nombres de Pybricks.
        </li>
        <li>
          <strong>El compilador de Pybricks</strong> convierte ese Python en el código que ejecuta
          el hub, directamente en tu navegador.
        </li>
      </ul>
      <p>
        Las partes de Pybricks que MatPilot usa, el firmware y el Python, son gratuitas para todo el
        mundo, y lo siguen siendo gracias a quienes apoyan a Pybricks. Si MatPilot le ayuda a tu
        equipo, por favor{' '}
        <a href={PYBRICKS.sponsor} target="_blank" rel="noopener">
          patrocina a Pybricks en GitHub
        </a>{' '}
        o{' '}
        <a href={PYBRICKS.patreon} target="_blank" rel="noopener">
          en Patreon
        </a>
        .
      </p>
      <p className="doc-actions">
        <a className="button" href={PYBRICKS.site} target="_blank" rel="noopener">
          pybricks.com
        </a>
        <a className="button" href={PYBRICKS.github} target="_blank" rel="noopener">
          Pybricks en GitHub
        </a>
        <a className="button" href={PYBRICKS.sponsor} target="_blank" rel="noopener">
          <HeartIcon />
          Apoyar a Pybricks
        </a>
      </p>
      <p className="muted">
        MatPilot no está hecho por el equipo de Pybricks. Por favor, haz tus preguntas sobre
        MatPilot{' '}
        <a href={`${MATPILOT_SOURCE}/issues`} target="_blank" rel="noopener">
          en el GitHub de MatPilot
        </a>
        , no al equipo de Pybricks.
      </p>
    </section>
  );
}
