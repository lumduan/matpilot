// from: src/app/(site)/docs/mats/page.tsx 2d5f70e9a61d

import Link from 'next/link';
import { BlockQuotes } from '../BlockQuotes';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';

/**
 * Mats (/docs/mats) in Spanish (ADR 0061). The Mats page's buttons, tabs and labels are named as the
 * page shows them in Spanish (docs/translation/spanish.md); the blocks as the blocks read, in English
 * or, once translated, in Spanish (../BlockQuotes.tsx).
 */
export default function MatsDocsEs() {
  return (
    <BlockQuotes>
      <h1>Tapetes</h1>
      <p className="home-lead">
        Pon en la pantalla el tapete de tu competencia, en su tamaño real. Coloca tu robot en él,
        mide, dibuja una ruta y prueba un programa en el tapete antes de probarlo en la mesa.
      </p>

      <section className="doc-section" aria-labelledby="add-title">
        <h2 id="add-title">Agrega un tapete</h2>
        <ol className="doc-numbered">
          <li>
            Abre <Link href="/mats">Tapetes</Link> y presiona <strong>Agregar tapete</strong>.
          </li>
          <li>
            Elige el PDF del tapete, el archivo para imprimir que da la competencia: MatPilot lee de
            ahí su tamaño real. También sirve una foto o una imagen; en ese caso, tú escribes su
            tamaño.
          </li>
          <li>
            Presiona la imagen que muestra dónde está puesto:{' '}
            <strong>Sobre una mesa con paredes</strong>, como en una competencia, o{' '}
            <strong>En el piso</strong>.
          </li>
          <li>
            Elige las reglas de la competencia, si las hay, para revisar el tamaño de tu robot.
          </li>
        </ol>
        <p>El robot que está abierto en la página Robots aparece en el centro del tapete nuevo.</p>
        <p>
          ¿No tienes el archivo de un tapete? Mientras la página no tenga tapetes, presiona{' '}
          <strong>Probar un ejemplo</strong>: MatPilot agrega su propio tapete,{' '}
          <strong>Example – Harbour Town</strong>, tan grande como una mesa de competencia. Ya están
          marcados el garaje para empezar, cuatro casas para hacer entregas, un estanque en el que
          no hay que entrar y la línea negra del tapete, y el robot que está abierto en la página
          Robots aparece en el garaje.
        </p>
        <Shot
          name="mats-page"
          alt="La página Tapetes: el tapete con un robot encima y, a la derecha, los ajustes del tapete y del robot."
          marks={[
            { at: 'add', label: 'Agregar tapete, y Abrir o Guardar uno.' },
            {
              at: 'robot',
              label: 'Tu robot en el tapete: arrástralo, o gíralo con su punto redondo.',
            },
            { at: 'pose', label: 'Su lugar en números: presiónalo para escribir dónde está.' },
            { at: 'tools', label: 'Mover, Regla y Área.' },
            { at: 'tabs', label: 'Tapete, Ruta y Ejecutar: lo que muestra el panel.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="tools-title">
        <h2 id="tools-title">Las herramientas</h2>
        <p>
          En la pestaña <strong>Tapete</strong>:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>Mover</strong>: arrastra el robot, o arrastra el tapete para ver otras partes.
          </li>
          <li>
            <strong>Regla</strong>: mide de un punto a otro, en milímetros.
          </li>
          <li>
            <strong>Área</strong>: marca el área de inicio y los objetivos, un rectángulo a la vez.
            El primero es el área de inicio, y el robot va y se coloca en ella.
          </li>
        </ul>
        <p>
          Cada área tiene una fila en <strong>Áreas</strong>. Presiona su imagen para abrirla y
          elige:
        </p>
        <ul className="doc-notes">
          <li>
            qué es: <strong>Área de inicio</strong>, <strong>Objetivo</strong>,{' '}
            <strong>No pasar</strong>, <strong>Objeto sólido</strong> u <strong>Otra</strong>;
          </li>
          <li>
            su color: <strong>Del tapete</strong>, el color que tiene el tapete ahí, o uno de siete.
            No pasar siempre es la señal roja y blanca.
          </li>
        </ul>
        <p>Dos filas más:</p>
        <ul className="doc-notes">
          <li>
            <strong>Líneas de este tapete</strong>: la línea que busca el sensor de color, elegida
            en el tapete y medida en el real.
          </li>
          <li>
            <strong>Paredes alrededor del tapete</strong>: actívalo cuando el tapete está puesto
            contra paredes, como en una mesa de competencia.
          </li>
        </ul>
        <p>
          Las dos sirven para volver a encontrar el lugar del robot: mira{' '}
          <Link href="/docs/lines-and-walls#lines-title">Líneas y paredes</Link>.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="path-title">
        <h2 id="path-title">Crea una ruta</h2>
        <p>
          Abre la pestaña <strong>Ruta</strong>. Ahí, cada movimiento es una imagen. En un celular,
          las imágenes también están en una barra sobre el tapete, así que ves el tapete mientras
          las presionas.
        </p>
        <ol className="doc-numbered">
          <li>
            En <strong>Toca el tapete, y el robot va ahí</strong>, presiona <strong>Avanzar</strong>{' '}
            (<strong>Ir a</strong> en la barra de un celular). Luego toca en el tapete, punto por
            punto, los lugares a los que debe ir el robot. El robot gira para mirar hacia cada punto
            y luego va hasta él en línea recta. Arrastra el número de un punto para moverlo.
          </li>
          <li>
            Si ahí presionas <strong>Retroceder</strong> (<strong>Retroceder a</strong> en un
            celular), el robot le da la espalda al punto y retrocede hasta él. El tapete muestra esa
            parte en naranja.
          </li>
          <li>
            En <strong>Agregar un movimiento</strong>, <strong>Avanzar</strong>,{' '}
            <strong>Retroceder</strong>, <strong>Girar</strong>, <strong>Velocidad</strong> y{' '}
            <strong>Esperar</strong> agregan un movimiento después del que elegiste. Lo que le
            puedes cambiar está justo debajo de las imágenes.
            <ul className="doc-notes">
              <li>
                Un giro pone un punto redondo junto al robot: arrástralo alrededor de él, y un robot
                casi transparente gira también, con el ángulo escrito en el tapete. O toca una
                imagen: un cuarto de vuelta, un octavo o media vuelta.
              </li>
              <li>
                Un movimiento recto tiene un punto delante de la nariz del robot: arrástralo para
                que el movimiento sea más largo o más corto.
              </li>
              <li>
                Una espera tiene − y + para medio segundo menos o más; una velocidad tiene una
                palanca que va de lento a rápido.
              </li>
            </ul>
          </li>
          <li>
            La lista muestra todos los movimientos en orden. Presiona un movimiento para elegirlo y
            abrirlo: hay cuadros para escribir números exactos, y ↑ y ↓ para cambiar el orden. Los
            movimientos nuevos van después del que elegiste, y el robot casi transparente muestra
            dónde está el robot en ese momento. La flecha redonda de abajo,{' '}
            <strong>Deshacer</strong>, anula el último cambio.
          </li>
          <li>
            Presiona el botón <strong>Ejecutar</strong> de esta pestaña para ver la ruta en el
            tapete. <strong>Enviar a Bloques</strong> la convierte en bloques y abre la página
            Bloques: abre la pestaña donde van y presiona <strong>Agregar al final de …</strong>. Si
            ahí solo está nuestro programa de ejemplo, el botón dice{' '}
            <strong>Usar esta ruta en lugar del ejemplo</strong>.
          </li>
        </ol>
        <Shot
          name="mats-path"
          alt="La pestaña Ruta: los movimientos como imágenes, una ruta en el tapete con una parte hacia atrás en naranja, y el punto redondo de un giro junto al robot."
          marks={[
            { at: 'tap', label: 'Avanzar o Retroceder: cómo va el robot a donde tocas.' },
            { at: 'add', label: 'Agregar un movimiento: presiona su imagen.' },
            { at: 'turns', label: 'Imágenes de giros: toca una.' },
            { at: 'dial', label: 'O arrastra el punto redondo: el ángulo se ve en el tapete.' },
            { at: 'back', label: 'Una parte que el robot recorre hacia atrás.' },
            {
              at: 'list',
              label: 'Todos los movimientos en orden: presiona uno para ver sus números exactos.',
            },
          ]}
        />
        <p>
          La ruta se queda con el tapete en este navegador, así que mañana seguirá ahí. No se guarda
          en el archivo del tapete.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="find-title">
        <h2 id="find-title">Vuelve a encontrar el lugar del robot</h2>
        <p>
          Un robot que solo avanza y gira termina un poco desviado, y más con cada metro y con cada
          giro. Por el camino, los robots de competencia vuelven a encontrar su lugar: avanzan hasta
          que un sensor de color ve una línea, siguen la línea o se enderezan contra la pared, y
          continúan desde ahí. Cuatro de las imágenes de la pestaña Ruta hacen lo mismo, y el tapete
          muestra dónde se detiene el robot.
        </p>
        <Shot
          name="mats-lines"
          alt="La pestaña Ruta con un movimiento que va hasta la línea: dónde se detiene en el tapete, y el movimiento abierto en la lista, con lo que corrige."
          marks={[
            {
              at: 'follow',
              label: 'Seguir línea: a lo largo de la línea, con un sensor o con dos.',
            },
            {
              at: 'toline',
              label: 'Hasta una línea: avanzar hasta que un sensor de color vea la línea.',
            },
            { at: 'lineup', label: 'Alinearse: justo de frente a la línea, con dos sensores.' },
            { at: 'wall', label: 'Pared: enderezarse contra la pared del tapete.' },
            {
              at: 'stop',
              label: 'Dónde se detiene el robot, calculado a partir de la imagen del tapete.',
            },
            { at: 'resets', label: 'Lo que corrige el movimiento.' },
          ]}
        />
        <p>
          Cómo funciona cada uno, con imágenes, y qué tan confiable es el lugar del robot después de
          él: <Link href="/docs/lines-and-walls">Líneas y paredes</Link>.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="run-title">
        <h2 id="run-title">Prueba un programa en el tapete</h2>
        <p>
          La pestaña <strong>Ejecutar</strong> ya tiene listo tu programa de la página Bloques; la
          carpeta que está al lado abre uno desde un archivo. Presiona{' '}
          <strong>Ejecutar en el tapete</strong>. MatPilot lo ejecuta en la pantalla, sin un hub: el
          robot avanza, su sensor de color lee el tapete, y puedes ver el recorrido de nuevo, más
          rápido o más lento. Míralo <strong>Desde arriba</strong> o en <strong>3D</strong>:
          presiona la imagen en la barra de reproducción. Un recorrido largo tarda un momento en
          calcularse: <strong>Detener</strong>, al lado de Ejecutar en el tapete, lo termina
          enseguida. Debajo de los dos, <strong>¿Qué es real en este recorrido?</strong> se abre y
          dice qué copia el recorrido de un robot real y qué deja fuera.
        </p>
        <Shot
          name="mats-run"
          alt="Después de un recorrido en el tapete: el camino que siguió el robot y la barra de reproducción."
          marks={[
            { at: 'path', label: 'El camino que siguió el robot.' },
            { at: 'playback', label: 'Míralo de nuevo, o arrastra hasta cualquier momento.' },
          ]}
        />
        <p>
          <strong>¿Qué tan confiable es?</strong> Un robot real nunca se mueve exactamente igual dos
          veces. Cuando ya mediste tu robot en el piso, MatPilot muestra dónde puede terminar de
          verdad, a partir de muchos recorridos de ensayo. En la pestaña Ruta lo hace después de
          cada movimiento: mira{' '}
          <Link href="/docs/lines-and-walls#sure-title">Qué tan confiable es</Link> en Líneas y
          paredes.
        </p>
        <p>
          <strong>Moverse como un robot real.</strong> Un recorrido en la pantalla es exacto: el
          robot va exactamente a donde lo llevan sus ruedas. Activa{' '}
          <strong>Moverse como un robot real</strong> en la pestaña Ejecutar y, cada vez que
          presiones Ejecutar en el tapete, el robot será otro, un poco desviado, como los reales:
          avanza un poco más o un poco menos, gira un poco más o un poco menos, y se desvía hacia un
          lado. Esas diferencias salen del desvío del robot en la página Robots; si no lo mediste,
          MatPilot usa un valor típico de 10 mm por metro y 2° por giro de 90°, y te lo dice. Las
          ruedas siguen informando lo que giraron, así que un programa que solo confía en ellas
          termina un poco desviado, como en un tapete real, y uno que se guía por el giroscopio del
          hub mantiene su rumbo. Debajo del recorrido, MatPilot dice cómo se desviaba el robot de
          esa prueba.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="physics-title">
        <h2 id="physics-title">Objetos sólidos y física</h2>
        <p>
          Los tapetes de competencia tienen cosas encima: cajas para empujar, modelos para mover,
          pedazos de pared. Márcalas en el tapete, y un recorrido las trata como sólidas: el robot
          empuja lo que puede, y se detiene ante lo que no puede mover.
        </p>
        <ol className="doc-numbered">
          <li>
            En la pestaña <strong>Tapete</strong>, elige <strong>Área</strong> y arrastra un
            rectángulo donde está el objeto. En <strong>Áreas</strong>, presiona su imagen y luego{' '}
            <strong>Objeto sólido</strong>, y dale una forma (caja, cilindro o pelota), una altura y
            un peso. Pésalo en una báscula de cocina.
          </li>
          <li>
            Si tiene peso, el robot lo empuja. Deja vacío el peso, o marca <strong>Fijo</strong>,
            para algo que el robot no puede mover, como un pedazo de pared o un modelo atornillado.
          </li>
          <li>
            En la pestaña <strong>Ejecutar</strong>, <strong>Física</strong> está activada. Ejecuta
            el programa como siempre. Las paredes, los objetos fijos y todo lo que el robot no puede
            empujar lo detienen, y el robot se endereza contra un lado plano cuando empuja contra
            él.
          </li>
          <li>
            Donde algo detiene al robot, sus ruedas se detienen y sus motores se atascan, como en el
            hub. Por eso funcionan los bloques “motor … girar … hasta que se atasque” y “motor …
            está atascado” (mira <Link href="/docs/blocks">Bloques</Link>). Un movimiento como
            “mover hacia adelante 500 mm” que no puede llegar deja esperando al programa, como lo
            hace el firmware del hub.
          </li>
          <li>
            La lista que está debajo del recorrido dice qué pasó, y cuándo: qué tocó y qué empujó el
            robot, qué ya no se movió, qué motores se atascaron y qué objetos terminaron dentro de
            un objetivo.
          </li>
          <li>
            Presiona la imagen <strong>3D</strong> de la barra de reproducción para ver el robot
            sobre el tapete, con tus áreas, sus nombres y sus colores. El robot se ve como su modelo
            LEGO si lo creaste a partir de uno en la página Robots, y como una caja si no. Arrastra
            para girar la vista y usa la rueda del mouse para acercarla o alejarla; para volver,
            presiona <strong>Desde arriba</strong>, que está al lado.
          </li>
        </ol>
        <Shot
          name="mats-objects"
          alt="La pestaña Tapete con una caja dibujada en el tapete, convertida en un objeto sólido de 120 g."
          marks={[
            { at: 'object', label: 'La caja, dibujada con la herramienta Área.' },
            { at: 'kind', label: 'Presiona la imagen del área y luego Objeto sólido.' },
            { at: 'colour', label: 'Su color en el tapete: Del tapete, o uno de siete.' },
            { at: 'shape', label: 'Su forma y su altura.' },
            { at: 'weight', label: 'Su peso, medido en una báscula de cocina.' },
            { at: 'fixed', label: 'Fijo: el robot no lo puede mover.' },
          ]}
        />
        <Shot
          name="mats-physics"
          alt="Después de un recorrido con física: la caja que empujó el robot, y la lista de lo que pasó."
          marks={[
            { at: 'start', label: 'Dónde estaba la caja.' },
            { at: 'pushed', label: 'Hasta dónde la empujó el robot.' },
            { at: 'happened', label: 'Qué pasó, y cuándo.' },
          ]}
        />
        <Shot
          name="mats-3d"
          alt="El mismo recorrido en 3D: el robot empuja la caja por el tapete."
          marks={[
            { at: 'button', label: 'Cómo verlo: Desde arriba o en 3D.' },
            { at: 'robot', label: 'El robot y la caja, a la mitad del recorrido.' },
          ]}
        />
        <ul className="doc-notes">
          <li>
            Lo que deja fuera por ahora: un objeto pesado no hace más lento al robot, y las ruedas
            nunca resbalan. Al calcular qué tan confiable es, MatPilot no vuelve a simular los
            objetos.
          </li>
          <li>
            Un brazo o una pinza también gira y se atasca, cuando sus partes móviles ya están
            puestas en la página Robots (mira{' '}
            <Link href="/docs/robots#moving-title">Partes que se mueven</Link>). Una pinza que se
            atasca con un objeto lo sujeta, y la lista dice “Agarró” y “Soltó”.
          </li>
          <li>
            Desactiva <strong>Física</strong> para ver un recorrido como antes: el robot atraviesa
            los objetos que marcas, y nada se atasca.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/mats" />
    </BlockQuotes>
  );
}
