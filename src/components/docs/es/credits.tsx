// from: src/app/(site)/docs/credits/page.tsx ac8f927a7ec8

import { LDRAW, MATPILOT_SOURCE, NOTICE_FILE, OTHER_CREDITS, STUDIO } from '@/lib/links';
import { TRADEMARK_DISCLAIMER } from '@/lib/project';
import { PybricksCreditEs } from './PybricksCreditEs';

type Credit = (typeof OTHER_CREDITS)[number]['name'];

/** What each open-source project does for MatPilot, in Spanish: `what` in src/lib/links.ts. */
const WHAT: Readonly<Record<Credit, string>> = {
  Blockly: 'el editor de bloques',
  'CodeMirror and Lezer': 'el editor de Python, y convertir Python de nuevo en bloques',
  MicroPython: 'ejecutar un programa en un tapete, en el navegador',
  'three.js': 'un modelo LEGO® en 3D',
  'PDF.js': 'dibujar un tapete a partir de su PDF',
  Rapier: 'los objetos que el robot puede empujar en un tapete',
  'The Anthropic and OpenAI SDKs': 'las preguntas que envía el ayudante de IA',
  'Next.js and React': 'las páginas',
};

/** The names that hold an English word. */
const NAME: Partial<Record<Credit, string>> = {
  'CodeMirror and Lezer': 'CodeMirror y Lezer',
  'The Anthropic and OpenAI SDKs': 'Los SDK de Anthropic y OpenAI',
  'Next.js and React': 'Next.js y React',
};

/**
 * Credits (/docs/credits) in Spanish (ADR 0061). The trademark notice is shown in Spanish, as at the
 * foot of every page (`footer.trademarks`), then in its own English (TRADEMARK_DISCLAIMER in
 * src/lib/project.ts), which stays the notice that counts.
 */
export default function CreditsDocsEs() {
  return (
    <>
      <h1>Créditos</h1>
      <p className="home-lead">
        MatPilot es pequeño. Se apoya en el trabajo de muchas personas que lo comparten gratis.
        Gracias.
      </p>

      <PybricksCreditEs />

      <section className="doc-section" aria-labelledby="ldraw-title">
        <h2 id="ldraw-title">La LDraw Parts Library</h2>
        <p>
          Las formas y los tamaños de las piezas LEGO® que MatPilot usa para medir un modelo y
          dibujarlo en 3D vienen de la{' '}
          <a href={LDRAW.site} target="_blank" rel="noopener">
            LDraw Parts Library
          </a>
          , dibujada a lo largo de muchos años por personas voluntarias: el archivo de cada pieza
          dice quiénes son sus autores. Se comparte bajo la licencia Creative Commons{' '}
          <a href={LDRAW.ccBy4} target="_blank" rel="noopener">
            CC BY 4.0
          </a>
          , y algunas piezas más antiguas también bajo{' '}
          <a href={LDRAW.ccBy2} target="_blank" rel="noopener">
            CC BY 2.0
          </a>
          . MatPilot ofrece una parte de ella sin cambios, con{' '}
          <a href={LDRAW.readme}>sus archivos de licencia</a>, y una tabla con el tamaño de todas
          las piezas, calculada a partir de ella, que sí está modificada respecto del original.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="studio-title">
        <h2 id="studio-title">BrickLink Studio</h2>
        <p>
          <a href={STUDIO.download} target="_blank" rel="noopener">
            BrickLink Studio
          </a>{' '}
          es el programa gratuito del Grupo LEGO para construir modelos LEGO® en una computadora.
          MatPilot lee los archivos LDraw que Studio exporta. MatPilot no está hecho por BrickLink
          ni por el Grupo LEGO.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="open-title">
        <h2 id="open-title">Software de código abierto</h2>
        <ul className="doc-notes">
          {OTHER_CREDITS.map((credit) => (
            <li key={credit.name}>
              <a href={credit.url} target="_blank" rel="noopener">
                {NAME[credit.name] ?? credit.name}
              </a>
              : {WHAT[credit.name]}.
            </li>
          ))}
        </ul>
        <p>
          La licencia de cada uno, y lo que MatPilot usa exactamente de cada uno, están en{' '}
          <a href={NOTICE_FILE}>NOTICE</a>, que este sitio ofrece junto con ellos (y{' '}
          <a href={`${MATPILOT_SOURCE}/blob/main/NOTICE`} target="_blank" rel="noopener">
            en GitHub
          </a>
          ). MatPilot también es de código abierto, bajo la licencia MIT:{' '}
          <a href={MATPILOT_SOURCE} target="_blank" rel="noopener">
            su código en GitHub
          </a>
          .
        </p>
      </section>

      <section className="doc-section" aria-labelledby="marks-title">
        <h2 id="marks-title">Marcas comerciales</h2>
        <p className="muted">
          LEGO® es una marca comercial del grupo de empresas LEGO, que no patrocina, autoriza ni
          respalda este sitio. SPIKE, MINDSTORMS, Technic y BrickLink son marcas comerciales del
          Grupo LEGO. Xbox es una marca comercial de Microsoft Corporation. WRO es una marca
          comercial de la World Robot Olympiad Association. “Python” y los logotipos de Python son
          marcas comerciales o marcas registradas de la Python Software Foundation. Otros nombres,
          como GitHub, Claude, OpenAI, DeepSeek, Chrome y Edge, pertenecen a sus dueños y se usan
          solo para decir con qué funciona MatPilot. MatPilot es un proyecto independiente y no está
          afiliado a ninguna de estas organizaciones ni al proyecto Pybricks, ni cuenta con su
          patrocinio o respaldo.
        </p>
        <p className="muted" lang="en">
          {TRADEMARK_DISCLAIMER}
        </p>
      </section>
    </>
  );
}
