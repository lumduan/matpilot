// from: src/app/(site)/docs/lines-and-walls/page.tsx c1a7c2897a29

import Link from 'next/link';
import { entryId, referenceEntries } from '@/lib/blocks/reference';
import { CLOSE_READINGS, MAX_MAT_LINES } from '@/lib/mats/lines';
import { WALL_APPROACH_MM, WALL_SLIDE_DEG } from '@/lib/mats/path';
import { PATH_SPREAD_RUNS } from '@/lib/mats/path-spread';
import {
  DEFAULT_LINE,
  LINE_SEARCH_DEFAULT_MM,
  LINE_WIDTH_DEFAULT_MM,
} from '@/lib/robots/line-program';
import { WALL_PUSH_DEFAULT, WALL_SECONDS_DEFAULT } from '@/lib/robots/wall-program';
import { BlockChip } from '../BlockChip';
import { BlockQuotes } from '../BlockQuotes';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';
import {
  BetweenDiagramEs,
  EdgeDiagramEs,
  JunctionDiagramEs,
  LineUpDiagramEs,
  WallDiagramEs,
} from './PlaceDiagramsEs';

/** The blocks a path's moves become (src/lib/blocks/incoming.ts), as Every block shows them. */
const PATH_BLOCKS = [
  'mp_line_set',
  'mp_move_until',
  'mp_follow_line',
  'mp_follow_line_until',
  'mp_follow_between',
  'mp_follow_between_until',
  'mp_line_up',
  'mp_square_wall',
] as const;

/** The blocks, as the English page and ../th/lines-and-walls.tsx show them. */
function PathBlocks() {
  const entries = referenceEntries();
  return (
    <ul className="doc-block-list">
      {PATH_BLOCKS.map((type) => {
        const entry = entries.find((each) => each.block.type === type);
        if (!entry) throw new Error(`Every block has no entry for ${type}`);
        const { block, category } = entry;
        return (
          <li key={type}>
            <Link href={`/docs/every-block#${entryId(block)}`}>
              <BlockChip
                words={block.words}
                shape={block.shape}
                colour={block.colour ?? category.colour}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** The sensors' best spacing for following between two (spacingAdvice in line-program.ts). */
const SPACING = `${Math.round(LINE_WIDTH_DEFAULT_MM * 1.5)} a ${Math.round(LINE_WIDTH_DEFAULT_MM * 1.75)} mm`;

/**
 * Lines and walls (/docs/lines-and-walls) in Spanish (ADR 0061). The Mats page's tabs, buttons and
 * choices are named as the page shows them in Spanish; the blocks as the blocks read, in English
 * or, once translated, in Spanish (../BlockQuotes.tsx); the path list's “✓ resets” is “✓ se
 * corrige”, as the Path tab says it.
 */
export default function LinesAndWallsDocsEs() {
  return (
    <BlockQuotes>
      <h1>Líneas y paredes</h1>
      <p className="home-lead">
        Vuelve a encontrar el lugar del robot durante el recorrido. En la página{' '}
        <Link href="/docs/mats">Tapetes</Link>, una ruta puede ir hasta una línea, seguirla,
        alinearse con ella o enderezarse contra la pared. MatPilot muestra dónde se detiene el robot
        y qué tan confiable es ese punto, y lo convierte todo en bloques.
      </p>

      <section className="doc-section" aria-labelledby="why-title">
        <h2 id="why-title">¿Por qué volver a encontrar el lugar?</h2>
        <p>
          Cada avance y cada giro agregan un pequeño error, y los errores se suman. Una línea del
          tapete y la pared que lo rodea están siempre en el mismo lugar. Por eso, un robot que se
          detiene en una línea, o que se endereza contra la pared, vuelve a saber dónde está, sin
          importar lo que haya pasado antes. Los robots de competencia lo hacen una y otra vez:
          recorridos cortos entre lugares que pueden encontrar.
        </p>
        <p>
          En la pestaña <strong>Ruta</strong>, cuatro de las imágenes son movimientos que hacen
          esto. En la lista, un movimiento así tiene un ✓ verde en su imagen. Presiónalo y te dice
          qué <strong>se corrige</strong>: lo que el robot vuelve a saber después de ese movimiento.
        </p>
        <ul className="doc-notes">
          <li>
            <strong>Hasta una línea</strong> se mueve hasta que un sensor de color ve la línea.
            Corrige la posición del robot a lo largo de su camino.
          </li>
          <li>
            <strong>Seguir línea</strong> se mueve a lo largo de la línea. Corrige la posición del
            robot a lo ancho de la línea, y el robot termina mirando a lo largo de ella. Cuando se
            detiene en una línea que cruza, corrige también su posición a lo largo de la línea.
          </li>
          <li>
            <strong>Alinearse</strong> se mueve hasta que dos sensores están sobre la línea. Corrige
            hacia dónde mira el robot (en ángulo recto con la línea) y su posición a lo largo de su
            camino.
          </li>
          <li>
            <strong>Pared</strong> retrocede hasta la pared del tapete y empuja. Corrige hacia dónde
            mira el robot (en ángulo recto con la pared) y su distancia a la pared.
          </li>
        </ul>
        <Shot
          name="mats-lines"
          alt="La pestaña Ruta: las cuatro imágenes de los movimientos que encuentran el lugar del robot, y una ruta que va hasta la línea, gira y la sigue."
          marks={[
            { at: 'follow', label: 'Seguir línea.' },
            { at: 'toline', label: 'Hasta una línea.' },
            {
              at: 'lineup',
              label:
                'Alinearse: aquí está en gris, porque este robot tiene un solo sensor de color.',
            },
            { at: 'wall', label: 'Pared.' },
            {
              at: 'stop',
              label: 'Dónde se detiene el robot, calculado con la imagen del tapete.',
            },
            { at: 'resets', label: 'Lo que corrige el movimiento.' },
          ]}
        />
        <p className="doc-tip">
          Estos movimientos usan los sensores de color que miran hacia abajo, configurados en la
          página <Link href="/docs/robots">Robots</Link>: uno para Hasta una línea y Seguir línea,
          dos para Alinearse y para seguir la línea entre dos sensores. Cuando falta alguno, la
          imagen está en gris, y el texto que está cerca de las imágenes dice por qué.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="lines-title">
        <h2 id="lines-title">Primero, la línea de tu tapete</h2>
        <p>
          Los movimientos necesitan saber cómo ve la línea el sensor de color. En la pestaña{' '}
          <strong>Tapete</strong>, presiona <strong>Líneas de este tapete</strong> para abrir esa
          parte:
        </p>
        <ol className="doc-numbered">
          <li>
            Presiona <strong>+ Elegir una línea</strong> y toca la línea en el tapete, cerca de
            donde se junta con el tapete que la rodea.
          </li>
          <li>
            MatPilot calcula lo que leería el sensor de color en la línea y en el tapete junto a
            ella, en %. La fila dice <strong>estimado</strong>: el valor sale de la imagen del
            tapete, y un sensor real ve una línea impresa de forma un poco diferente. Al elegir la
            línea también se mide su ancho, para seguirla con dos sensores (más abajo).
          </li>
          <li>
            Si las dos lecturas tienen menos de {CLOSE_READINGS} puntos de diferencia, una nota
            naranja dice que quizá el sensor no distinga esta línea del tapete. Prueba con una línea
            más oscura, o mide en el tapete real.
          </li>
          <li>
            Un tapete tiene como máximo {MAX_MAT_LINES} líneas. Los movimientos buscan la que tiene
            marcado su botón redondo.
          </li>
        </ol>
        <p>
          Si no hay ninguna línea elegida, los movimientos buscan una línea negra en un tapete
          blanco: {DEFAULT_LINE.onLine}% en la línea y {DEFAULT_LINE.onMat}% en el tapete, una
          suposición.
        </p>
        <Shot
          name="lines-mat"
          alt="La pestaña Tapete: la línea negra elegida en el tapete, sus lecturas en la fila abierta Líneas de este tapete, y Paredes alrededor del tapete."
          marks={[
            { at: 'pick', label: '+ Elegir una línea; luego toca la línea en el tapete.' },
            { at: 'line', label: 'La línea: tócala cerca de su borde.' },
            {
              at: 'estimate',
              label: 'estimado: sale de la imagen. Si se midió en el tapete real, dice medido.',
            },
            {
              at: 'readings',
              label: 'Lo que lee el sensor en la línea y en el tapete junto a ella.',
            },
            { at: 'measure', label: 'Medir en el tapete real (más abajo).' },
            { at: 'walls', label: 'Paredes alrededor del tapete (más abajo).' },
          ]}
        />

        <h3 id="measure-title">Medir en el tapete real</h3>
        <p>
          Los números estimados son un buen comienzo. Para tener los que tu robot lee de verdad,
          mídelos con su sensor.
        </p>
        <div className="doc-pair">
          <div>
            <ol className="doc-numbered">
              <li>
                Pon el robot en el tapete real y presiona <strong>Medir en el tapete real</strong>.
              </li>
              <li>
                Conecta el hub, por Bluetooth o con un cable USB. Si el robot tiene dos sensores de
                color, elige cuál.
              </li>
              <li>
                Pon el sensor sobre la línea y presiona <strong>Leer</strong>. Luego ponlo sobre el
                tapete, al lado de la línea, y presiona <strong>Leer</strong> otra vez.
              </li>
              <li>
                Presiona <strong>Usar estas lecturas</strong>.
              </li>
            </ol>
            <ul className="doc-notes">
              <li>Nada se mueve: MatPilot solo lee el sensor.</li>
              <li>
                Entonces la fila dice <strong>medido</strong>, con el robot, el puerto del sensor y
                la fecha. Las lecturas se guardan solo para ese robot: el sensor de otro robot puede
                estar más alto o más bajo, y leer números diferentes.
              </li>
              <li>El programa las recibe en el bloque “fijar la línea”.</li>
            </ul>
          </div>
          <Shot
            name="lines-measure"
            alt="Medir en el tapete real: Conectar hub, el sensor que se va a leer, y un botón Leer para la línea y otro para el tapete."
            marks={[
              { at: 'connect', label: 'Conecta el hub: Conectar hub, o USB si usas un cable.' },
              { at: 'sensor', label: 'Qué sensor de color, cuando el robot tiene dos.' },
              { at: 'now', label: 'Lo que el sensor lee ahora, cuando el hub ya está conectado.' },
              { at: 'line', label: 'Leer, con el sensor sobre la línea…' },
              { at: 'mat', label: '…y sobre el tapete, al lado de ella.' },
              { at: 'use', label: 'Usar estas lecturas: las guarda con la línea.' },
            ]}
          />
        </div>
      </section>

      <section className="doc-section" aria-labelledby="walls-title">
        <h2 id="walls-title">Paredes alrededor del tapete</h2>
        <p>
          También en la pestaña Tapete, <strong>Paredes alrededor del tapete</strong> indica si el
          tapete está junto a paredes, como en una mesa de competencia. Al principio está como lo
          elegiste al agregar el tapete. Con esta opción activada, en un recorrido en el tapete, las
          paredes detienen al robot, el sensor de distancia las ve, y <strong>Pared</strong>{' '}
          endereza el robot contra ellas. Desactívala para un tapete de práctica en el piso:
          entonces, en un recorrido, el robot sigue más allá del borde, y Pared está en gris.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="to-line-title">
        <h2 id="to-line-title">Hasta una línea</h2>
        <p>
          En la pestaña Ruta, presiona <strong>Hasta una línea</strong>. El robot se mueve en línea
          recta hasta que un sensor de color ve la línea, y entonces se detiene.
        </p>
        <ul className="doc-notes">
          <li>
            Elige <strong>hacia adelante</strong> o <strong>hacia atrás</strong>, qué sensor mira y
            qué busca: la línea elegida en la pestaña Tapete, o rojo, amarillo, verde, azul o
            blanco, como un cuadro de color en el tapete.
          </li>
          <li>
            El tapete muestra dónde se detiene el robot, calculado con la imagen del tapete. Todos
            los movimientos que siguen empiezan ahí: si después tocas un punto, el robot va a él
            desde la línea, y no desde el lugar al que quizá se desvió.
          </li>
          <li>
            <strong>✓ se corrige</strong> dice lo que encontró: la posición del robot a lo largo de
            su camino.
          </li>
          <li>
            Una nota naranja dice qué puede salir mal: no hay ninguna línea en{' '}
            {LINE_SEARCH_DEFAULT_MM} mm, antes está el borde del tapete, o el sensor se detiene en
            otra cosa que se ve oscura, como el borde de un área de inicio. En ese caso, primero
            avanza hasta pasarla.
          </li>
        </ul>
        <Shot
          name="lines-to-line"
          alt="Hasta una línea en la pestaña Ruta: el robot sube por el tapete hasta que su sensor de color ve la línea, luego gira a la derecha y sigue avanzando."
          marks={[
            { at: 'button', label: 'Hasta una línea.' },
            { at: 'way', label: 'Hacia adelante o hacia atrás.' },
            { at: 'target', label: 'La línea o un color.' },
            {
              at: 'stop',
              label: 'Dónde se detiene el robot: con su sensor en el borde de la línea.',
            },
            { at: 'after', label: 'Los movimientos que siguen empiezan ahí.' },
            { at: 'resets', label: 'Lo que corrige.' },
          ]}
        />
        <p className="doc-tip">
          Un robot real se detiene un poco después del borde de la línea, y más lejos cuando va más
          rápido. Usa siempre la misma velocidad, para que se detenga en el mismo lugar.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="follow-title">
        <h2 id="follow-title">Seguir línea</h2>
        <p>
          En la pestaña Ruta, presiona <strong>Seguir línea</strong>. El robot se mueve a lo largo
          de la línea por una distancia (<strong>− 50 mm</strong> y <strong>+ 50 mm</strong>, o
          presiona el movimiento en la lista y escríbela), o hasta que encuentra una línea que
          cruza. El tapete dibuja la curva que recorre, y todos los movimientos que siguen empiezan
          donde termina. Elige cómo la sigue: con un sensor en un borde, o con dos sensores y la
          línea entre ellos.
        </p>

        <h3 id="follow-edge-title">Un sensor, en un borde</h3>
        <p>
          Elige <strong>un sensor, en un borde</strong>, el sensor y el borde que sigue:{' '}
          <strong>izquierda</strong> o <strong>derecha</strong>.
        </p>
        <EdgeDiagramEs />
        <ul className="doc-notes">
          <li>Al empezar el movimiento, el sensor debe estar en el borde que va a seguir.</li>
          <li>
            Con un segundo sensor de color, puede detenerse cuando ese sensor ve una línea que
            cruza: “hasta que … vea una línea que cruza”.
          </li>
          <li>
            Es para líneas rectas y curvas suaves. En una esquina cerrada, el sensor pierde el
            borde: detente en el cruce y gira.
          </li>
          <li>
            Una nota naranja avisa cuando el robot pierde la línea, da la vuelta en lugar de
            seguirla, llega al borde del tapete o no encuentra ninguna línea que cruce.
          </li>
        </ul>
        <Shot
          name="lines-follow-edge"
          alt="Seguir línea con un sensor: el robot sube hasta la línea, gira a la derecha y sigue el borde derecho de la línea por 500 mm."
          marks={[
            { at: 'mode', label: 'Un sensor, en un borde.' },
            { at: 'edge', label: 'Qué borde: izquierda o derecha.' },
            {
              at: 'until',
              label: 'Qué distancia, o hasta que un segundo sensor vea una línea que cruza.',
            },
            { at: 'curve', label: 'La curva que recorre el robot, por el borde de la línea.' },
            { at: 'resets', label: 'Lo que corrige.' },
          ]}
        />

        <h3 id="follow-between-title">Dos sensores, con la línea en medio</h3>
        <p>
          Con dos sensores de color que miran hacia abajo, Seguir línea empieza con{' '}
          <strong>dos sensores, con la línea en medio</strong>. El robot corrige su dirección para
          que los dos sensores lean lo mismo, y así la línea se mantiene en el medio, entre ellos.
          Va más recto que por un borde.
        </p>
        <BetweenDiagramEs />
        <ul className="doc-notes">
          <li>
            Al empezar, la línea debe estar entre los dos sensores. Elige qué sensor está a la
            izquierda y cuál a la derecha.
          </li>
          <li>
            Pon los sensores separados más o menos una vez y media el ancho de la línea, de centro a
            centro: {SPACING} para una línea de {LINE_WIDTH_DEFAULT_MM} mm. Si la separación es más
            del doble del ancho de la línea, el robot va en zigzag; si es menor que el ancho de la
            línea, va de un lado a otro en las curvas.
          </li>
          <li>
            Una nota gris en el movimiento avisa cuando los sensores están demasiado lejos o
            demasiado cerca uno del otro. Usa el ancho que MatPilot midió cuando elegiste la línea (
            {LINE_WIDTH_DEFAULT_MM} mm cuando no tiene ninguno). Es solo un consejo: el movimiento
            funciona de todos modos.
          </li>
          <li>
            Elige <strong>por una distancia</strong> o{' '}
            <strong>hasta que los dos vean una línea que cruza</strong>.
          </li>
        </ul>
        <Shot
          name="lines-follow-between"
          alt="Seguir línea con dos sensores: el robot sigue la línea hasta que los dos sensores ven la línea que cruza, atraviesa el cruce y luego vuelve a seguir la línea."
          marks={[
            { at: 'mode', label: 'Dos sensores, con la línea en medio.' },
            {
              at: 'until',
              label: 'Por una distancia, o hasta que los dos vean una línea que cruza.',
            },
            { at: 'stop', label: 'Se detiene donde los dos sensores ven la línea que cruza.' },
            {
              at: 'through',
              label: 'Un Avanzar corto atraviesa el cruce, y luego vuelve a seguir la línea.',
            },
            {
              at: 'resets',
              label: 'Lo que corrige: en el medio de la línea, mirando a lo largo de ella.',
            },
          ]}
        />

        <h3 id="junction-title">En un cruce: detente y luego atraviésalo</h3>
        <p>
          Un robot que sigue la línea y entra en un cruce donde la línea se divide toma una de las
          ramas, ya sea con un sensor o con dos. Por eso, detente en el cruce, atraviésalo y vuelve
          a seguir la línea después, como en la imagen de arriba.
        </p>
        <JunctionDiagramEs />
      </section>

      <section className="doc-section" aria-labelledby="line-up-title">
        <h2 id="line-up-title">Alinearse</h2>
        <p>
          <strong>Alinearse</strong> pone el robot en ángulo recto con una línea que cruza su
          camino. Necesita dos sensores de color que miren hacia abajo, uno a cada lado del robot.
        </p>
        <LineUpDiagramEs />
        <ul className="doc-notes">
          <li>
            Primero acércate a la línea, más o menos de frente a ella: el robot se alinea despacio a
            propósito, para detenerse cerca del borde.
          </li>
          <li>
            Elige <strong>hacia adelante</strong> o <strong>hacia atrás</strong>, y qué sensor está
            a la izquierda del robot y cuál a su derecha. Si están al revés, una nota naranja dice
            que los intercambies.
          </li>
          <li>
            <strong>✓ se corrige</strong>: justo de frente a la línea, con los dos sensores en su
            borde. Todos los movimientos que siguen empiezan ahí.
          </li>
          <li>
            Qué tan cerca del ángulo recto termina depende de la separación entre los dos sensores.
            Cada uno encuentra el borde con un error de hasta un milímetro, más o menos, y cuanto
            más cerca están uno del otro, más gira el robot por ese milímetro. En la simulación de
            la página, si empieza girado hasta 15°, termina en ángulo recto con un error de hasta
            2.5°, más o menos, con los sensores a 32 mm uno del otro, de hasta 1° a 48 mm y de hasta
            0.6° a 80 mm.
          </li>
          <li>
            Una nota naranja avisa cuando los sensores no encuentran ninguna línea en{' '}
            {LINE_SEARCH_DEFAULT_MM} mm, llegan al borde del tapete o nunca se quedan quietos en el
            borde de la línea.
          </li>
        </ul>
        <Shot
          name="lines-line-up"
          alt="Alinearse en la pestaña Ruta: el robot empieza un poco girado, más abajo que la línea, y termina en ángulo recto con ella, con los dos sensores en su borde."
          marks={[
            { at: 'button', label: 'Alinearse.' },
            { at: 'ports', label: 'Qué sensor está a la izquierda y cuál a la derecha.' },
            { at: 'start', label: 'Dónde empieza el robot, un poco girado.' },
            { at: 'end', label: 'Dónde termina: en ángulo recto con la línea.' },
            { at: 'resets', label: 'Lo que corrige.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="spacing-title">
        <h2 id="spacing-title">Qué tan separados poner dos sensores de color</h2>
        <p>
          Para seguir la línea entre dos sensores conviene que estén cerca uno del otro; para
          Alinearse, que estén lejos. Sugerimos ponerlos cerca: separados más o menos una vez y
          media el ancho de la línea, de centro a centro, que son 32 mm, cuatro agujeros, para una
          línea de {LINE_WIDTH_DEFAULT_MM} mm. Un robot pasa mucho más tiempo siguiendo líneas que
          alineándose, y seguir la línea entre dos sensores lo mantiene mucho más estable que seguir
          un solo borde.
        </p>
        <ul className="doc-notes">
          <li>
            A 32 mm uno del otro: es la mejor separación para seguir la línea, y Alinearse termina
            en ángulo recto con un error de hasta 2.5°, más o menos.
          </li>
          <li>
            A 48 mm uno del otro: Alinearse termina con un error de hasta 1°, más o menos, pero el
            robot va en zigzag cuando sigue la línea.
          </li>
          <li>
            A 80 mm uno del otro: Alinearse termina con un error de hasta 0.6°, más o menos, pero a
            la línea le sobra demasiado espacio entre los sensores: mejor sigue un solo borde.
          </li>
        </ul>
        <p className="doc-tip">
          2.5° se convierten en unos 22 mm hacia un lado después de avanzar 500 mm. Después de
          Alinearse con los sensores cerca uno del otro, haz que el robot siga la línea, o que se
          enderece contra una pared, antes de un avance largo en línea recta.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="wall-title">
        <h2 id="wall-title">Pared</h2>
        <p>
          <strong>Pared</strong> endereza el robot contra la pared del tapete. El robot retrocede (o
          avanza) hacia la pared que su parte de atrás (o su frente) encuentra primero, se detiene a{' '}
          {WALL_APPROACH_MM} mm de ella y luego empuja con las dos ruedas por {WALL_SECONDS_DEFAULT}{' '}
          segundo al {WALL_PUSH_DEFAULT}% de la potencia, para quedar bien pegado a la pared.
        </p>
        <WallDiagramEs />
        <ul className="doc-notes">
          <li>
            <strong>− 0.5 s</strong> y <strong>+ 0.5 s</strong> cambian cuánto tiempo empuja.
          </li>
          <li>
            <strong>✓ se corrige</strong>: hacia dónde mira el robot y su distancia a esa pared. No
            su posición a lo largo de la pared: esa la encuentra una línea, o una segunda pared en
            ángulo recto con la primera.
          </li>
          <li>
            En un giro justo al lado de la pared, las esquinas del robot chocarían con ella. Primero
            aléjate de la pared; si se te olvida, una nota naranja en el giro lo dice.
          </li>
          <li>
            Otras notas naranjas: el robot llega a la pared girado más de {WALL_SLIDE_DEG}° (puede
            resbalar a lo largo de ella: primero gira para quedar de frente a la pared), un empuje
            demasiado corto para llegar a la pared, o un tapete sin paredes (Paredes alrededor del
            tapete, más arriba).
          </li>
          <li>
            Se convierte en dos bloques: un “mover hacia atrás … mm” que se detiene a{' '}
            {WALL_APPROACH_MM} mm de la pared, y luego “enderezarse contra la pared yendo hacia
            atrás por {WALL_SECONDS_DEFAULT} segundos”.
          </li>
          <li>
            ¿No sabes bien a qué distancia está la pared? Con bloques, “empezar a moverse hacia
            atrás”, “esperar hasta que el robot está atascado” y “dejar de moverse” hacen retroceder
            al robot hasta que la pared lo detiene (mira{' '}
            <Link href="/docs/blocks#place-title">Bloques</Link>).
          </li>
        </ul>
        <Shot
          name="lines-wall"
          alt="Pared en la pestaña Ruta: el robot retrocede hasta la pared de abajo y termina bien pegado a ella; el giro que sigue tiene una nota naranja."
          marks={[
            { at: 'button', label: 'Pared.' },
            { at: 'push', label: 'Cuánto tiempo empuja.' },
            { at: 'end', label: 'Dónde termina: bien pegado a la pared de abajo.' },
            { at: 'resets', label: 'Lo que corrige.' },
            {
              at: 'problem',
              label:
                'Una nota naranja: aquí, un giro chocaría con la pared, así que primero aléjate.',
            },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="sure-title">
        <h2 id="sure-title">Qué tan confiable es</h2>
        <p>
          Un robot real nunca se mueve exactamente igual dos veces. Cuando el desvío de tu robot ya
          está en la página Robots (<strong>Medir en el piso</strong> lo encuentra), la pestaña Ruta
          muestra qué tan desviado puede quedar el robot real después de cada movimiento.
        </p>
        <ul className="doc-notes">
          <li>
            {PATH_SPREAD_RUNS} recorridos de ensayo, cada uno con un robot un poco distinto, hacen
            estos mismos movimientos. Así, Hasta una línea, Seguir línea, Alinearse y Pared
            responden según dónde está de verdad cada robot de ensayo, como lo haría el robot real.
          </li>
          <li>
            Presiona un movimiento de la lista: dice qué tan cerca terminan 9 de cada 10, “9 de cada
            10 a menos de … mm, con ±…° de rumbo”.
          </li>
          <li>
            Entonces el tapete dibuja dónde están los robots de ensayo después de ese movimiento, y
            el círculo que contiene a 9 de cada 10.
          </li>
          <li>
            El círculo crece con los avances y los giros, y se hace más pequeño donde un movimiento
            vuelve a encontrar el lugar del robot, en lo que ese movimiento corrige. Después de
            Hasta una línea, los robots de ensayo quedan en fila a lo largo de la línea: ya se
            encontró su posición a lo largo de su camino, pero todavía no su posición hacia los
            lados.
          </li>
          <li>
            Debajo de la lista, presiona <strong>Qué tan confiable es</strong> para abrir esa parte.
            Compara el final con las correcciones de la ruta y sin ellas: la misma ruta hecha solo
            con distancias y ángulos.
          </li>
          <li>
            Cuando los recorridos de ensayo terminan más separados después de una corrección que
            antes de ella, el movimiento no encuentra el lugar de forma confiable, y una nota
            naranja lo dice en lugar de ✓ se corrige.
          </li>
          <li>
            Una corrección tampoco es perfecta. Mientras no se mida en el tapete real, MatPilot
            supone un error de hasta 2 mm a lo largo del camino al encontrar una línea, de hasta 1°
            con una pared y de hasta 0.5° al alinearse (9 de cada 10).
          </li>
        </ul>
        <Shot
          name="lines-how-sure"
          alt="Qué tan confiable es en la pestaña Ruta: después de Hasta una línea, los robots de ensayo están en fila a lo largo de la línea; el movimiento abierto dice qué tan cerca terminan, y Qué tan confiable es compara el final con las correcciones y sin ellas."
          caption="Los números de aquí vienen de un desvío de ejemplo, no de un robot real."
          marks={[
            {
              at: 'circle',
              label:
                'El círculo del movimiento elegido: después de Hasta una línea, sus robots de ensayo en fila.',
            },
            { at: 'toline', label: 'Qué tan cerca terminan después de ese movimiento.' },
            { at: 'sure', label: 'Qué tan confiable es: presiónalo para abrirlo.' },
            { at: 'compare', label: 'Al final, con las correcciones y sin ellas.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="blocks-title">
        <h2 id="blocks-title">Enviar a Bloques</h2>
        <p>
          <strong>Enviar a Bloques</strong> convierte los movimientos en bloques y abre la página
          Bloques. Ahí, abre tú la pestaña donde van y presiona{' '}
          <strong>Agregar al final de …</strong>. Cuando los movimientos buscan la línea, “fijar la
          línea” va primero, con las lecturas que usaron: las medidas o las estimadas. Estos son los
          bloques:
        </p>
        <PathBlocks />
        <p>
          Toca uno para ver qué hace y el Python que crea, en{' '}
          <Link href="/docs/every-block">Todos los bloques</Link>. Para usarlos sin la página
          Tapetes, mira <Link href="/docs/blocks#place-title">Encontrar el lugar del robot</Link> en
          la página Bloques.
        </p>
      </section>
      <DocsNext from="/docs/lines-and-walls" />
    </BlockQuotes>
  );
}
