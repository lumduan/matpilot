// from: src/app/(site)/docs/blocks/page.tsx 8f6952e754ea

import Link from 'next/link';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';
import { LIST_MAX } from '@/lib/blocks/list-mistakes';
import { STALL_STRENGTH_DEFAULT } from '@/lib/blocks/pybricks';
import { DEFAULT_LINE, LINE_SEARCH_DEFAULT_MM } from '@/lib/robots/line-program';
import { WALL_PUSH_DEFAULT } from '@/lib/robots/wall-program';
import { BlockQuotes, Bk, Bw, useByBlocks } from '../BlockQuotes';
import { BlocksBasicsEs } from './BlocksBasicsEs';

/**
 * Blocks (/docs/blocks) in Spanish (ADR 0061). The Blocks page's buttons and panes are named as the
 * page shows them in Spanish; its toolbox categories, search box and blocks as the blocks read: in
 * English, or in Spanish once translated (../BlockQuotes.tsx; docs/translation/spanish.md).
 */
export default function BlocksDocsEs() {
  const byBlocks = useByBlocks();
  return (
    <BlockQuotes>
      <h1>Bloques</h1>
      <p className="home-lead">
        Crea un programa uniendo bloques y luego ejecútalo en tu hub. Cada bloque se convierte
        también en una línea de Python, así que ves crecer código de verdad a medida que avanzas.
      </p>

      <section className="doc-section" aria-labelledby="tour-title">
        <h2 id="tour-title">La página Bloques</h2>
        <Shot
          name="blocks-page"
          alt="La página Bloques, con números en sus partes."
          marks={[
            {
              at: 'search',
              label: `${byBlocks('Search', 'Buscar')}: escribe una palabra, como “esperar” o “girar”.`,
            },
            {
              at: 'categories',
              label:
                'Las categorías de bloques, cada una con su imagen. Toca una para ver sus bloques.',
            },
            {
              at: 'start',
              label: '“cuando empieza el programa”: pon tus bloques debajo de él, en orden.',
            },
            { at: 'run', label: 'Ejecutar envía el programa al hub y lo pone en marcha.' },
            { at: 'try', label: 'En pantalla: ejecuta el programa en 3D, sin hub.' },
            {
              at: 'upload',
              label: 'Subir lo envía sin ponerlo en marcha: eso lo hace el botón central del hub.',
            },
            { at: 'connect', label: 'Conectar hub, por Bluetooth; al lado, USB, para un cable.' },
            { at: 'devices', label: 'Qué hay conectado en cada puerto, en vivo.' },
            { at: 'view', label: 'Bloques, o Python en toda la página.' },
            { at: 'python', label: 'El Python que crean tus bloques.' },
            { at: 'undo', label: 'Deshacer y rehacer.' },
            { at: 'save', label: 'Abrir, Guardar, Compartir y Reiniciar.' },
            { at: 'tabs', label: 'Pestañas: + agrega una pestaña para tus propios bloques.' },
            { at: 'robot', label: 'El robot que maneja este programa y los puertos que usa.' },
            { at: 'panes', label: 'Python, Monitor, Gráfica y el ayudante de IA.' },
            { at: 'help', label: 'Ayuda: abre esta página.' },
          ]}
        />
        <BlocksBasicsEs />
        <p className="doc-tip">
          Con el sitio en español, los bloques empiezan en inglés. El botón{' '}
          <strong>En español</strong>, junto a las pestañas que están sobre los bloques (y entre los
          botones de un nivel de Aprender), muestra sus palabras en español, y el mismo botón las
          muestra después otra vez en inglés. El programa y su Python no cambian, y este navegador
          recuerda lo que elegiste.
        </p>
        <p className="doc-tip">
          ¿Qué hace cada bloque y cuál conviene usar? ¿<Bk en="print">imprimir</Bk> o{' '}
          <Bk en="write">escribir</Bk>? Mira <Link href="/docs/every-block">Todos los bloques</Link>
          : cada bloque, cuándo usarlo, el Python que crea y los bloques que se parecen. O deja el
          mouse quieto sobre un bloque, en la caja de bloques o entre los tuyos: una tarjeta dice
          qué hace y cuándo usarlo, con su Python y una pequeña imagen en movimiento de lo que hace
          con sus propios números. La tarjeta está en el mismo idioma que el sitio.
        </p>
        <p className="doc-tip">
          Un bloque <strong>descolorido</strong> (a rayas en el tema oscuro) no está unido al
          programa, así que no se ejecuta. Arrástralo debajo de “cuando empieza el programa” (o de
          los bloques que ya están ahí) hasta que encaje. La página muestra una lista de esos
          bloques en <strong>No se ejecutan</strong>; toca uno para encontrarlo.
        </p>
        <p className="doc-tip">
          Al armar un programa se oyen sonidos suaves: un clic cuando un bloque encaja en su lugar,
          un golpe más suave cuando lo dejas suelto, el clic de una perilla cuando cambia un giro o
          un número, un acelerón cuando cambia una velocidad y un toque cuando eliges una opción.
          Deshacer no hace ningún sonido. Con el altavoz de la barra de arriba los apagas en este
          navegador (y también los sonidos de los motores del robot en las páginas Aprender y
          Tapetes).
        </p>
        <p className="doc-tip">
          Con un hub conectado, MatPilot revisa que cada motor y cada sensor que usa tu programa
          esté conectado a su puerto. Si falta uno, dice qué puerto y qué bloque, y{' '}
          <strong>Ejecutar</strong> espera hasta que lo conectes o elijas otro puerto.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="pictures-title">
        <h2 id="pictures-title">Imágenes en los bloques</h2>
        <p>
          Muchos bloques tienen una imagen que puedes tocar. Se abre una imagen más grande para
          elegir: no hay números que recordar.
        </p>
        <div className="doc-pair">
          <Shot
            name="blocks-port"
            alt="El selector de puertos: un dibujo del hub con los puertos de la A a la F."
            caption="Puertos: toca donde está conectado el motor o el sensor. Si elegiste tu robot, cada uno de sus puertos dice qué es; aquí, sus sensores de color izquierdo y derecho. Con un hub conectado, cada puerto también dice lo que el hub ve ahí."
          />
          <Shot
            name="blocks-turn"
            alt="El círculo de giro: el robot visto desde arriba, girado hacia donde va a mirar, y debajo el lado (izquierda o derecha) y los grados en una casilla."
            caption="Giros: arrastra el robot en el círculo hacia donde debe mirar, o elige ↶ izquierda o ↷ derecha y escribe los grados."
          />
        </div>
      </section>

      <section className="doc-section" aria-labelledby="motors-title">
        <h2 id="motors-title">Varios motores a la vez</h2>
        <p>
          “motor … girar …” espera a que su motor termine, así que con dos de esos bloques los
          motores giran uno después del otro. Para girar dos o más motores juntos, como los dos
          lados de una pinza, presiona <strong>⊕</strong> en el bloque de motor.
        </p>
        <ul className="doc-notes">
          <li>
            Cada ⊕ agrega un motor con su propio puerto y su propio ↻ o ↺: “motor C girar ↻ y D ↺ 1
            rotaciones”. ⊖ quita el último. Los motores que están uno frente al otro necesitan
            flechas opuestas.
          </li>
          <li>
            <Bk en="run for">girar …</Bk> los pone en marcha en el mismo momento y espera a que
            todos terminen. <Bk en="start">empezar a girar</Bk> y <Bk en="stop">detener</Bk> también
            tienen ⊕.
          </li>
          <li>
            Con un control de Xbox: en <Bk en="Controller">Control de Xbox</Bk>, “girar motores …
            con gatillos RT ↻ y LT ↺” gira sus motores con RT, y hacia el otro lado con LT, más
            rápido cuanto más fuerte presionas. Toca los motores del bloque para elegir más de uno.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="together-title">
        <h2 id="together-title">Dos cosas a la vez</h2>
        {/* run_task and multitask: Pybricks v4.1.3, cited in src/lib/blocks/tasks.ts and
            src/lib/blocks/async-python.ts (ADR 0025). */}
        <p>
          Los bloques se ejecutan uno después del otro: el robot avanza y luego su pinza se abre.
          Para hacer las dos cosas al mismo tiempo, ponlas en{' '}
          <Bk en="at the same time">al mismo tiempo</Bk>, en <Bk en="Control">Control</Bk>: una
          lista de bloques en cada parte. Así ahorras tiempo en todas las misiones.
        </p>
        <ul className="doc-notes">
          <li>
            <Bk en="wait for all">esperar a todos</Bk>: el programa sigue con los bloques de abajo
            cuando terminan todas las partes, así que todo tarda lo mismo que la parte más larga.
          </li>
          <li>
            <Bk en="until the first one finishes">hasta que termine el primero</Bk>: cuando termina
            una parte, las demás se detienen, junto con sus motores. Una luz que parpadea por
            siempre deja de parpadear cuando el robot termina de avanzar, y “esperar 2 segundos” en
            una parte es un límite de tiempo para la otra.
          </li>
          <li>⊕ agrega una parte, hasta cuatro; ⊖ quita la última.</li>
          <li>
            El mismo motor en dos partes funciona, pero la orden que llega después reemplaza a la
            anterior, y la otra parte sigue con su siguiente bloque. La página lo dice en “Ten en
            cuenta”.
          </li>
          <li>
            En Python, cada parte es un <code>async def</code>, y <code>multitask</code> las ejecuta
            juntas. Un programa con este bloque se ejecuta con <code>run_task</code>, así que sus
            movimientos y sus esperas llevan <code>await</code> delante. Un programa sin este bloque
            queda como estaba.
          </li>
          <li>
            En un nivel de Aprender, el recorrido muestra cada parte como una barra debajo del
            tapete, desde que empezó hasta que terminó: todo tarda lo mismo que la barra más larga.
          </li>
        </ul>
        <Shot
          name="blocks-tasks"
          alt="“al mismo tiempo, esperar a todos” con “mover hacia adelante 300 mm” en una parte y “motor C girar … 90 grados” en la otra, y su Python: dos partes async def y await multitask."
          caption="Avanzar y girar el motor C al mismo tiempo, y después dar un giro: el Python ejecuta las dos partes con multitask."
          marks={[
            { at: 'mode', label: '“esperar a todos”, o “hasta que termine el primero”.' },
            { at: 'plus', label: '⊕ agrega una parte; ⊖ quita la última.' },
            { at: 'python', label: 'multitask ejecuta las partes al mismo tiempo.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="when-title">
        <h2 id="when-title">Cuando pasa algo</h2>
        {/* run_task and multitask: Pybricks v4.1.3, cited in src/lib/blocks/events.ts (ADR 0025,
            D1 C). */}
        <p>
          Un bloque <Bk en="when">cuando</Bk> empieza su propio grupo de bloques, al lado de{' '}
          <Bk en="when the program starts">cuando empieza el programa</Bk>. Sigue haciendo su
          pregunta mientras el programa continúa, y cada vez que la respuesta se vuelve verdadera,
          se ejecutan los bloques que están debajo de él. Está en <Bk en="Control">Control</Bk>; en{' '}
          <Bk en="Conditions">Condiciones</Bk> viene ya con un sensor, y en{' '}
          <Bk en="Controller">Control de Xbox</Bk>, con un botón.
        </p>
        <ul className="doc-notes">
          <li>
            Después de sus bloques, espera a que la pregunta sea falsa otra vez, así que un robot
            que pasa por una línea roja los ejecuta una sola vez, sin importar cuánto tiempo el
            sensor vea rojo.
          </li>
          <li>
            Se detiene cuando termina el programa. Haz que el programa siga, con{' '}
            <Bk en="repeat forever">repetir por siempre</Bk> o con bloques que tarden un rato: un
            programa que termina enseguida no les da tiempo a los bloques “cuando”, y la página lo
            dice en “Ten en cuenta”.
          </li>
          <li>
            Un bloque “cuando” puede cambiar una variable que el programa está esperando: cuenta las
            líneas rojas y detente después de la tercera.
          </li>
          <li>
            En Python, cada uno es un <code>async def</code> después de <code>main()</code>, y la
            última línea los ejecuta todos con <code>multitask</code> hasta que <code>main()</code>{' '}
            termina. Igual que <Bk en="at the same time">al mismo tiempo</Bk>, hace que el programa
            se ejecute con <code>run_task</code>.
          </li>
        </ul>
        <Shot
          name="blocks-when"
          alt="El programa hace avanzar al robot por 3 segundos; al lado, “cuando sensor de color D ve rojo” hace sonar un bip. Su Python: async def main, async def when_1 con sus dos bucles de espera, y run_task(multitask(main(), when_1(), race=True))."
          caption="El robot avanza por 3 segundos y hace un bip en cada línea roja que cruza."
          marks={[
            { at: 'when', label: 'Cada vez que el sensor llega al rojo, suena el bip.' },
            { at: 'python', label: 'El bloque “cuando” es una función aparte.' },
            { at: 'run', label: 'Se ejecuta junto a main() hasta que main() termina.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="messages-title">
        <h2 id="messages-title">Mensajes entre robots</h2>
        {/* BLERadio: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts (ADR 0026). */}
        <p>
          Dos robots pueden decirse cosas por la radio del hub, con los bloques de{' '}
          <Bk en="Messages">Mensajes</Bk>. Los robots de un equipo se turnan, se pasan una tarea o
          dicen lo que encontraron.
        </p>
        <ul className="doc-notes">
          <li>
            <Bk en="send message “go”">enviar mensaje “go”</Bk> envía una palabra o un número. El
            robot lo sigue enviando hasta que envía otro, así que el otro robot puede buscarlo más
            tarde. Una palabra tiene como máximo 24 letras.
          </li>
          <li>
            <Bk en="wait until message “go”">esperar hasta recibir el mensaje “go”</Bk> espera hasta
            que el otro robot lo envíe.
          </li>
          <li>
            <Bk en="last message">último mensaje</Bk> es lo que el otro robot está enviando ahora, o
            None antes de que llegue algo. Compáralo con <strong>=</strong>, por ejemplo para elegir
            una casa según el color que vio el otro robot.
          </li>
          <li>
            Cada robot envía en su propio canal y oye el del otro; un nivel de Aprender con dos
            robots le da a cada robot sus canales. En el tapete con un solo robot no llega ninguna
            respuesta, así que “esperar hasta recibir el mensaje” espera hasta que se acaba el
            tiempo.
          </li>
          <li>
            Dos robots que esperan cada uno a que el otro hable primero esperan por siempre. Uno
            tiene que enviar primero.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="stall-title">
        <h2 id="stall-title">Hasta que algo lo detenga</h2>
        {/* What a stall is: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts
            (https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L269-L270
            and https://github.com/pybricks/pybricks-micropython/blob/c860b6a00301fb7c6ecd429da11dcb5a6c557c7a/lib/pbio/src/servo.c#L809-L812). */}
        <p>
          Un motor <strong>se atasca</strong> cuando tiene la orden de girar pero algo lo detiene:
          gira a menos de 20 grados por segundo durante 0.2 segundos. En{' '}
          <Bk en="Motors">Motores</Bk>, debajo de “Hasta que algo lo detenga”:
        </p>
        <ul className="doc-notes">
          <li>
            <Bk en={`motor A run ↻ until it stalls, strength ${STALL_STRENGTH_DEFAULT} %`}>
              motor A girar ↻ hasta que se atasque, fuerza {STALL_STRENGTH_DEFAULT} %
            </Bk>{' '}
            gira el motor hasta que se atasca, y luego lo mantiene ahí. El bloque siguiente espera
            hasta entonces. Úsalo para una pinza que se cierra sobre un objeto, o para un brazo que
            va hasta su tope. La fuerza es qué tan fuerte puede empujar, de 1 a 100%: con menos,
            sujeta con más suavidad. Este bloque gira un solo motor a la vez.
          </li>
          <li>
            <Bk en="motor A go to position 0 °">motor A ir a la posición 0 °</Bk> gira el motor
            hasta esa posición, hacia el lado que haga falta, y lo mantiene ahí. Las posiciones se
            cuentan desde donde{' '}
            <Bk en="set motor A position to 0">fijar posición del motor A a 0</Bk> puso el 0 por
            última vez. El mismo número es siempre el mismo lugar: abre una pinza hasta 0 después de
            soltar, y quedará igual de abierta para el siguiente paquete.
          </li>
          <li>
            <Bk en="motor A is stalled">motor A está atascado</Bk> es verdadero mientras el motor
            está atascado, por ejemplo en “esperar hasta que”.
          </li>
        </ul>
        <p className="doc-tip">
          En la página Tapetes, con la Física activada, un motor de rueda se atasca cuando el robot
          está contra una pared o un objeto sólido, y el motor de una pinza o de un brazo se atasca
          cuando esa parte presiona algo, una vez que la configuraste en la página Robots (mira{' '}
          <Link href="/docs/robots#moving-title">Partes que se mueven</Link>). Con cualquier otro
          motor, “hasta que se atasque” detiene el recorrido y lo dice.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="place-title">
        <h2 id="place-title">Encontrar el lugar del robot</h2>
        <p>
          Cada avance y cada giro agrega un pequeño error, y los errores se suman. Una línea del
          tapete y la pared que lo rodea están siempre en el mismo lugar, así que un robot que se
          detiene en la línea, o que se endereza contra la pared, vuelve a saber dónde está. En{' '}
          <Bk en="Movement">Movimiento</Bk>, debajo de “Encuentra tu lugar: líneas y paredes”:
        </p>
        <ul className="doc-notes">
          <li>
            <Bk en="move forward until D sees the line">
              mover hacia adelante hasta que D vea la línea
            </Bk>{' '}
            avanza en línea recta hasta que el sensor de color de ese puerto está sobre la línea, y
            luego se detiene. Toca “la línea” si quieres que se detenga en rojo, amarillo, verde,
            azul o blanco, por ejemplo en un cuadrado de color del tapete. Si el sensor no encuentra
            nada en {LINE_SEARCH_DEFAULT_MM} mm, el robot se detiene, hace un bip y lo dice en el
            Monitor.
          </li>
          <li>
            <Bk en="set the line">fijar la línea</Bk> dice qué lee el sensor en la línea y en el
            tapete junto a ella, en %. El robot se detiene en el punto medio entre los dos valores.
            Sin este bloque, los demás esperan una línea negra en un tapete blanco (
            {DEFAULT_LINE.onLine}% y {DEFAULT_LINE.onMat}%). Mide los dos valores en el tapete real
            con “reflejo del sensor de color …”, y pon este bloque al inicio del programa.
          </li>
          <li>
            <Bk en="follow the line with D on its left edge for 300 mm">
              seguir la línea con D por el borde izquierdo, 300 mm
            </Bk>{' '}
            avanza a lo largo de la línea, con el sensor de color siempre en uno de sus bordes, y
            luego se detiene. En el borde izquierdo, la línea está a la derecha del sensor, vista en
            la dirección en que avanza el robot. Pon el sensor en ese borde antes de empezar.
          </li>
          <li>
            <Bk en="follow the line with D on its left edge until C sees the line">
              seguir la línea con D por el borde izquierdo hasta que C vea la línea
            </Bk>{' '}
            sigue la línea hasta que un segundo sensor de color ve una línea que cruza el camino, y
            luego se detiene. Necesita dos sensores de color en puertos diferentes. Si el segundo no
            encuentra nada en {LINE_SEARCH_DEFAULT_MM} mm, el robot se detiene, hace un bip y lo
            dice en el Monitor.
          </li>
          <li>
            <Bk en="follow the line between D and C for 300 mm">
              seguir la línea entre D y C por 300 mm
            </Bk>{' '}
            necesita dos sensores de color que miren hacia abajo, uno a cada lado de la línea; el
            puerto izquierdo es el del sensor que está a la izquierda del robot. El robot corrige
            para que los dos lean lo mismo, y eso mantiene la línea en medio, entre ellos, así que
            avanza más recto que cuando sigue un solo borde. Empieza con la línea entre los
            sensores.
          </li>
          <li>
            <Bk en="follow the line between D and C until both see a crossing line">
              seguir la línea entre D y C hasta que los dos vean una línea que cruza
            </Bk>{' '}
            sigue la línea de la misma manera hasta que los dos sensores ven una línea a la vez,
            como una línea que cruza el camino o un punto donde la línea se divide, y luego se
            detiene. Si no encuentran nada en {LINE_SEARCH_DEFAULT_MM} mm, el robot se detiene, hace
            un bip y lo dice en el Monitor.
          </li>
          <li>
            <Bk en="line up on the line going forward with D on the left and C on the right">
              alinearse con la línea yendo hacia adelante, con D a la izquierda y C a la derecha
            </Bk>{' '}
            necesita dos sensores de color que miren hacia abajo, uno a cada lado del robot. Cada
            rueda avanza despacio hasta que el sensor de su propio lado está sobre la línea, y
            retrocede un poco si se pasa, así que el robot termina en ángulo recto con la línea, con
            los dos sensores en su borde. Desde ese momento, el robot cuenta su distancia y sus
            giros desde ahí. Si los sensores no encuentran ninguna línea en {LINE_SEARCH_DEFAULT_MM}{' '}
            mm, el robot se detiene, hace un bip y lo dice en el Monitor.
          </li>
          <li>
            <Bk en="square up on the wall going backward for 1 seconds">
              enderezarse contra la pared yendo hacia atrás por 1 segundos
            </Bk>{' '}
            empuja las dos ruedas hacia la pared durante ese tiempo, al {WALL_PUSH_DEFAULT}% de la
            potencia, para que el robot quede bien pegado a ella, y luego se detiene. Desde ese
            momento, el robot cuenta su distancia y sus giros desde ahí. Empuja durante un tiempo y
            no recorre todo el camino hasta la pared: pon antes un “mover hacia atrás … mm” que
            detenga el robot cerca de la pared, o planea el recorrido en la pestaña Ruta de la
            página Tapetes, que calcula la distancia.
          </li>
          <li>
            <Bk en="the robot is stuck">el robot está atascado</Bk> es verdadero cuando el robot
            tiene la orden de moverse pero algo lo detiene, como la pared: sus ruedas giran a menos
            de 20 grados por segundo durante 0.2 segundos. Debajo de “Retroceder hasta que la pared
            detenga el robot”, en la caja de bloques viene junto con “empezar a moverse hacia atrás”
            y “dejar de moverse”, así que el robot encuentra la pared sin importar qué tan lejos
            esté. Para asegurarte de que quede bien pegado a la pared, agrega después “enderezarse
            contra la pared yendo hacia atrás por 0.5 segundos”. En la página Tapetes necesita que
            la Física esté activada en la pestaña Ejecutar.
          </li>
        </ul>
        <p className="doc-tip">
          Un robot real puede detenerse un poco más allá del borde de la línea, y todavía más lejos
          cuando va más rápido. Usa cada vez la misma velocidad de movimiento, para que se detenga
          en el mismo lugar.
        </p>
        <p className="doc-tip">
          Seguir la línea funciona en líneas rectas y curvas suaves. En una esquina cerrada, el
          sensor pierde el borde: detente en la esquina con “seguir la línea … hasta que … vea la
          línea”, gira y sigue la línea siguiente.
        </p>
        <p className="doc-tip">
          Para “seguir la línea entre …”, separa los dos sensores más o menos una vez y media el
          ancho de la línea: de 30 a 35 mm para una línea de 20 mm, medidos de centro a centro. Si
          los separas más del doble del ancho de la línea, el robot va en zigzag. En un cruce donde
          la línea se divide, detente con “… hasta que los dos vean una línea que cruza” y
          atraviésalo con “mover … mm” antes de seguir la línea otra vez; si no, el robot toma una
          de las ramas.
        </p>
        <p className="doc-tip">
          Alinearse es lento a propósito, así que primero acércate a la línea, más o menos de frente
          a ella, con “mover … mm” o con la pestaña Ruta de la página Tapetes. Elige los puertos de
          modo que el sensor de la izquierda sea el que está a la izquierda del robot, visto en la
          dirección en que avanza. Si elegiste tu robot, un bloque nuevo ya empieza así.
        </p>
        <p className="doc-tip">
          Qué tan pegado a la pared queda el robot depende del robot: ayuda una parte de atrás plana
          o un parachoques. Después de enderezarlo contra la pared, aléjalo de ella antes de girar,
          para que las esquinas del robot no la golpeen.
        </p>
        <p>
          La pestaña Ruta de la página Tapetes planea estos movimientos en tu tapete, muestra dónde
          se detiene el robot y los convierte en estos bloques.{' '}
          <Link href="/docs/lines-and-walls">Líneas y paredes</Link> muestra cada uno, con imágenes.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="navigator-title">
        <h2 id="navigator-title">
          <Bw en="Where am I">Dónde estoy</Bw>: lleva la cuenta como un navegante
        </h2>
        {/* The gyro and the drive base: Pybricks v4.1.3, cited in src/lib/blocks/pybricks.ts (ADR 0027). */}
        <p>
          El navegante de un barco sabe dónde está el barco por el lugar donde empezó, hacia dónde
          fue y cuánto avanzó, y corrige esa cuenta con cada punto de referencia que ve. Con los
          bloques de <Bk en="Where am I">Dónde estoy</Bk>, el robot hace lo mismo en el tapete, todo
          el tiempo, mientras su programa hace su trabajo.
        </p>
        <ul className="doc-notes">
          <li>
            <Bk en="keep track of where I am: start at x … y … facing …">
              saber siempre dónde estoy, empezar en x: … y: …, mirando a …
            </Bk>{' '}
            va primero, con el lugar donde está el robot: x e y en mm desde la esquina inferior
            izquierda del tapete, y hacia dónde mira, 0° a la derecha y 90° hacia el borde de arriba
            del tapete. Desde ese momento, el robot suma cuánto avanzan sus ruedas, en la dirección
            que dice su giroscopio, y también se guía por el giroscopio. Usa el bloque otra vez para
            decir “ahora estoy aquí”, por ejemplo después de enderezarse contra una pared.
          </li>
          <li>
            <Bk en="a line at x = … mm">una línea en x = … mm</Bk> y{' '}
            <Bk en="a line at y = … mm">una línea en y = … mm</Bk> le dicen dónde están las líneas
            negras del tapete. Cada vez que un sensor de color llega a una, el robot corrige su x o
            su y. Si una línea está lejos de donde espera una (a más de 80 mm), no la toma en
            cuenta, así que un robot perdido no salta a la línea equivocada.
          </li>
          <li>
            <Bk en="where I am">dónde estoy</Bk> es su x, su y o hacia dónde mira;{' '}
            <Bk en="drive to x … y …">ir a x: … y: …</Bk> y{' '}
            <Bk en="turn to face …°">girar hasta mirar a …°</Bk> se mueven según eso.
          </li>
          <li>
            El programa necesita su robot (la página Robots) para saber dónde están sus sensores de
            color. Sin un robot, lleva la cuenta sin las líneas.
          </li>
          <li>
            En el tapete, un robot transparente muestra dónde cree que está, al lado de donde está,
            con una marca naranja cada vez que una línea lo corrigió. Después del recorrido, “Dónde
            creía estar el robot” dice por cuánto se equivocó y lo dibuja sobre el recorrido. En el
            robot real imprime lo mismo, como líneas que empiezan con @nav en el Monitor.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="conditions-title">
        <h2 id="conditions-title">
          <Bw en="Conditions: if, else y switch">Condiciones: si, si no y según</Bw>
        </h2>
        <p>
          La categoría <Bk en="Conditions">Condiciones</Bk> tiene los bloques que deciden. Cada
          bloque de pregunta (los de seis lados) es verdadero o falso: “sensor de color ve rojo”,
          “sensor de distancia está a menos de 100 mm”, “sensor de toque está presionado”.
        </p>
        <ul className="doc-notes">
          <li>
            <Bk en="if">si</Bk> ejecuta los bloques de adentro solo cuando la pregunta es verdadera.
          </li>
          <li>
            <Bk en="if … else">si … si no</Bk> hace una cosa o la otra.
          </li>
          <li>
            <Bk en="else if">si no, si</Bk> hace otra pregunta cuando la primera fue falsa.
          </li>
          <li>
            <Bk en="switch on">según</Bk> revisa una cosa una sola vez, como el color que ve el
            sensor, y luego ejecuta el caso que coincide, o “en otro caso”. Presiona ⊕ para agregar
            otro caso y ⊖ para quitar el último.
          </li>
        </ul>
        <div className="doc-pair">
          <Shot
            name="blocks-conditions"
            alt={`La categoría ${byBlocks('Conditions', 'Condiciones')} abierta: “si”, “si … si no”, “si no, si”, “según” y los bloques de pregunta.`}
            caption={`La categoría ${byBlocks('Conditions', 'Condiciones')}.`}
          />
          <Shot
            name="blocks-switch"
            alt="Un bloque “según” con el sensor de color, con un caso para rojo, uno para azul y uno para amarillo, y su Python."
            caption="Un bloque “según” con el sensor de color, y el Python que crea: un if … elif … else."
            marks={[
              { at: 'plus', label: '⊕ agrega un caso; ⊖ quita el último.' },
              { at: 'python', label: 'El color se lee una sola vez y se guarda en switch_value.' },
            ]}
          />
        </div>
        <p className="doc-tip">
          Pon un bloque “según” dentro de <Bk en="repeat forever">repetir por siempre</Bk> para que
          el robot siga revisando.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="lists-title">
        <h2 id="lists-title">Listas: muchas cosas en orden</h2>
        <p>
          Una variable guarda una sola cosa. Una <strong>lista</strong> guarda muchas, en orden: los
          giros de una ruta, o los lugares que le enseñaste a un brazo moviéndolo con la mano. Sus
          bloques están en <Bk en="Lists">Listas</Bk>.
        </p>
        <ul className="doc-notes">
          <li>
            <Bk en="add">agregar</Bk> pone una cosa al final. La primera es el elemento 1.
          </li>
          <li>
            <Bk en="for each">para cada</Bk> ejecuta los bloques de adentro una vez por cada cosa,
            de la primera a la última. La variable del bloque, <code>item</code>, es esa cosa.
          </li>
          <li>
            <Bk en="take out">sacar</Bk> da una cosa, y la lista queda con una menos. Saca la
            primera si es una fila, como la gente que espera en una puerta. Saca la última para
            volver por donde viniste.
          </li>
          <li>
            Una lista empieza vacía cada vez que empieza el programa, y pertenece a su pestaña.
            Guarda como máximo {LIST_MAX} cosas.
          </li>
          <li>
            Pedir el elemento 7 de una lista de 3 detiene el programa, con todos los motores, y la
            página dice por qué.
          </li>
        </ul>
        <Shot
          name="blocks-lists"
          alt="“agregar 90 a route”, “agregar -90 a route” y “agregar 90 a route”, y luego “para cada item en route” con “mover hacia adelante 100 mm” y “girar item” adentro, y su Python: tres líneas list_add y for item in list(route)."
          caption="Una ruta es una lista de giros: el robot avanza 100 mm y gira, una vez por cada giro."
          marks={[
            { at: 'add', label: 'Cada “agregar” pone un giro al final.' },
            {
              at: 'each',
              label: 'Los bloques de adentro se ejecutan tres veces, cada vez con un giro.',
            },
            { at: 'python', label: 'El mismo bucle en Python.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="python-title">
        <h2 id="python-title">Python</h2>
        <p>
          Presiona <strong>Python</strong> para ver el código que crean tus bloques. El código
          cambia cuando mueves los bloques. Presiona un bloque para ver marcadas sus propias líneas,
          o presiona una línea para encontrar el bloque que la creó. Presiona{' '}
          <strong>Editar</strong> para cambiar el Python mismo: cuando presionas{' '}
          <strong>Actualizar bloques</strong>, MatPilot lo convierte otra vez en bloques y marca
          cada línea que no puede convertir en un bloque.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="tabs-title">
        <h2 id="tabs-title">Tus propios bloques, en pestañas</h2>
        <p>
          En <Bk en="Functions">Funciones</Bk>, un bloque “definir” crea un bloque tuyo, como
          “square”, que recorre un cuadrado. Dale entradas con ⊕, como la longitud de un lado.
          Guarda esos bloques en una pestaña aparte (el + junto a “main”): cada pestaña se convierte
          en un archivo de Python que main usa, así que los programas largos quedan ordenados.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="robot-title">
        <h2 id="robot-title">¿Qué robot?</h2>
        <p>
          Arriba, sobre los bloques, elige tu robot (<strong>Robot</strong>), y los bloques de
          movimiento usarán sus ruedas y sus puertos. Primero crea el robot en la página{' '}
          <Link href="/docs/robots">Robots</Link>.
        </p>
        <ul className="doc-notes">
          <li>
            Junto al robot elegido, la página siempre muestra los puertos que usará el programa: las
            ruedas, izquierda y derecha, y de dónde vienen (del robot, de un bloque “fijar motores
            de movimiento” o de los predeterminados de MatPilot), y luego los sensores y los motores
            que usan sus bloques. Un puerto que el robot no tiene aparece subrayado.
          </li>
          <li>
            Cuando agregas un bloque de sensor, desde una categoría, desde el cuadro de búsqueda o
            con <strong>Agregar al programa</strong> en una pantalla táctil, el bloque toma su
            puerto del robot. Si hay dos sensores de color, un bloque para uno solo toma el que está
            a la izquierda del robot, y “seguir la línea entre …” y “alinearse con la línea” toman
            el izquierdo como izquierdo y el derecho como derecho. Un sensor que el robot no tiene
            recibe un puerto que el robot deja libre. Los bloques que ya están en el programa
            conservan sus puertos, también cuando eliges otro robot.
          </li>
          <li>
            Cuando agregas un bloque de motor, toma el motor del robot que no es de una rueda, como
            el de su pinza; si no lo hay, toma un puerto que el robot deja libre, y nunca el de una
            de sus ruedas. <strong>⊕</strong> en un bloque de motor también agrega la pinza, si el
            bloque todavía no la tiene. Un bloque “fijar motores de movimiento” nuevo empieza con
            los puertos de las ruedas del robot.
          </li>
          <li>
            El selector de puertos de un bloque nombra los puertos del robot: “rueda izquierda”,
            “sensor de color izquierdo”, “motor pinza”. La lista de puertos de un bloque
            “configurar” dice lo mismo, como “F: sensor de color izquierdo”. El bloque sigue
            guardando solo la letra, así que su Python no cambia.
          </li>
          <li>
            ¿Elegiste otro robot? Cuando hay bloques en los puertos del robot anterior, la página
            pregunta, junto a los puertos, <strong>¿Pasar estos bloques a los puertos de …?</strong>{' '}
            y muestra cada cambio, como F → C. <strong>Pasar</strong> pone cada bloque en el puerto
            que el robot nuevo tiene para lo mismo: el de la rueda izquierda en el de la rueda
            izquierda, el del sensor de color izquierdo en el del izquierdo, el de la pinza en el de
            la pinza. Si el robot nuevo no tiene nada para un puerto, ese puerto queda como está y
            aparece subrayado. Un solo <strong>Deshacer</strong> los deja todos como estaban;{' '}
            <strong>Ahora no</strong> conserva todos los puertos. La página nunca mueve un bloque
            por su cuenta, y no lo ofrece después de <strong>Sin robot</strong>, porque esos puertos
            no son de ningún robot.
          </li>
          <li>
            Con <strong>Sin robot</strong>, las ruedas son las predeterminadas de MatPilot,
            izquierda A y derecha B, y se muestran en amarillo. Un robot con los cables conectados
            de otra manera va para el lado equivocado: hacia atrás o dando vueltas en círculo.
            Cuando la página Robots tiene robots, un aviso que aparece sobre los bloques los ofrece:{' '}
            <strong>Usar …</strong> elige uno.
          </li>
          <li>
            Si está elegido Sin robot, <strong>Ejecutar</strong> primero pregunta para qué robot es
            el programa. Nada se envía al hub hasta que elijas un robot, o Sin robot.
          </li>
          <li>
            Un programa nuevo empieza con el último robot que abriste en la página Robots, y lo
            mismo pasa con <strong>Reiniciar</strong>. Un programa que abres (de un archivo, de
            GitHub o el que guardó este navegador) conserva el robot con el que se guardó, o
            ninguno.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="try-title">
        <h2 id="try-title">Primero pruébalo en la pantalla</h2>
        <p>
          <strong>En pantalla</strong>, al lado de <strong>Ejecutar</strong>, no necesita hub. Basta
          presionarlo una vez: se abre la <Link href="/mats">página Tapetes</Link>, tu robot aparece
          en un tapete y tu programa se ejecuta en 3D. <strong>Volver a los bloques</strong>, arriba
          en esa página, te trae de regreso para cambiar algo y probar otra vez.
        </p>
        <ul className="doc-notes">
          <li>
            Si tienes un tapete abierto en la página Tapetes, el robot se mueve en ese. Si no,
            MatPilot pone su tapete de ejemplo.
          </li>
          <li>
            Si está elegido Sin robot, la página primero pregunta para qué robot es el programa,
            igual que Ejecutar. Si todavía no has creado ningún robot, te ofrece el de ejemplo de
            MatPilot, el robot con pinza.
          </li>
          <li>
            La página Bloques se cierra mientras pruebas, así que un hub conectado se desconecta.
            Conéctalo otra vez cuando regreses.
          </li>
        </ul>
        <p>
          Lo que un recorrido en la pantalla puede decirte, y lo que no, está en{' '}
          <Link href="/docs/mats#run-title">Prueba un programa en el tapete</Link>.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="upload-title">
        <h2 id="upload-title">Envíalo ahora, ejecútalo después</h2>
        <p>
          <strong>Subir</strong>, al lado de <strong>Ejecutar</strong>, envía el programa al hub sin
          ponerlo en marcha, y la página dice a qué ranura del hub fue. Presiona el botón central
          del hub cuando todo esté listo, por ejemplo con el robot en su área de inicio: el programa
          se ejecuta, y la página lo muestra en marcha, así que <strong>Detener</strong> todavía
          sirve para detenerlo.
        </p>
        <ul className="doc-notes">
          <li>
            El programa espera en la ranura elegida del hub, que se ve en la fila de abajo de las
            luces del hub; los botones izquierdo y derecho del hub eligen otra ranura. El hub
            conserva el programa aunque se apague.
          </li>
          <li>
            Si está elegido Sin robot, Subir primero pregunta para qué robot es el programa, igual
            que Ejecutar.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="debug-title">
        <h2 id="debug-title">Depurar en el robot</h2>
        <Shot
          name="blocks-debug"
          alt="La página Bloques durante una depuración, en pausa antes de un bloque de movimiento, con la barra de depuración debajo de los puertos"
          marks={[
            { at: 'debug', label: 'Depurar: ejecuta el programa en el robot un bloque a la vez' },
            { at: 'state', label: 'Dónde está el programa: en pausa antes de este bloque' },
            {
              at: 'next',
              label: 'Siguiente: ejecuta este bloque y se detiene antes del siguiente',
            },
            { at: 'continue', label: 'Continuar: sigue sin detenerse' },
            {
              at: 'values',
              label: 'Los valores en ese momento: tus variables y lo que leen los sensores',
            },
            { at: 'block', label: 'El bloque en el que está el robot se ilumina' },
          ]}
        />
        <p>
          <strong>Depurar</strong>, al lado de <strong>Ejecutar</strong> y <strong>Subir</strong>,
          ejecuta el programa en el robot real un bloque a la vez. Se detiene antes del primer
          bloque: ese bloque se ilumina, y la barra que está debajo de los puertos dice qué bloque
          sigue y muestra los valores en ese momento, tus variables y lo que leen los sensores.
          Presiona <strong>Siguiente</strong> para ejecutar ese bloque y parar antes del que sigue
          (el botón derecho del hub hace lo mismo), <strong>Continuar</strong> para seguir sin parar
          mientras cada bloque se ilumina al ejecutarse, y <strong>Pausa</strong> para parar otra
          vez.
        </p>
        <p>
          Mientras está en pausa, todos los motores se detienen y se quedan quietos, así que el
          robot nunca se va mientras lees. El bloque que puso el robot en movimiento no lo vuelve a
          arrancar: para ver cómo el robot sigue en movimiento, presiona <strong>Continuar</strong>{' '}
          antes de ese bloque. Con la depuración todo va un poco más lento que con Ejecutar, porque
          el hub le avisa a la página de cada bloque: los movimientos no se hacen más lentos, pero
          un bucle rápido sí. <strong>Detener</strong> la termina enseguida, como siempre.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="share-title">
        <h2 id="share-title">Comparte un programa</h2>
        <p>
          <strong>Compartir</strong>, al lado de <strong>Guardar</strong>, muestra el programa como
          código QR y como enlace. Muestra el código en grande, para que una clase le apunte con sus
          tabletas, o presiona <strong>Copiar enlace</strong> y pega el enlace en un mensaje. En un
          celular o una tableta, <strong>Enviar a alguien</strong> abre la lista de apps del
          dispositivo. Quien lo abra verá los mismos bloques en su propia computadora y podrá
          cambiarlos ahí: los tuyos se quedan como están.
        </p>
        <ul className="doc-notes">
          <li>
            El enlace mismo contiene el programa: su nombre, sus bloques y su robot (sin su modelo
            LEGO). No se sube nada, y no hay cuentas de usuario. Cualquier persona con el enlace
            puede ver el programa, así que no pongas en él el nombre de nadie.
          </li>
          <li>
            Un enlace nunca ejecuta nada, y nunca reemplaza tu propio programa sin preguntar: si ya
            tienes uno, presiona <strong>Abrirlo</strong>, y Deshacer recupera el tuyo.
          </li>
          <li>
            ¿La computadora no tiene cámara? Envíale el enlace a quien la usa. Enséñales a todos a
            mirar un enlace antes de abrirlo, venga de un mensaje o de una cámara: un enlace
            verdadero empieza con <strong>https://matpilot.org/</strong>, con la última / incluida.
            Abrir un programa nunca pide una contraseña. Si el comienzo es diferente, o no sabes
            quién lo envió, pregúntale a una persona adulta.
          </li>
          <li>
            El enlace contiene el programa como era cuando creaste el enlace. ¿Lo cambiaste después?
            Compártelo otra vez.
          </li>
          <li>
            Un programa grande es demasiado grande para un código QR, y uno muy grande también lo es
            para un enlace: la página lo dice. Guárdalo como archivo y envía ese archivo.
          </li>
          <li>
            <strong>Guardar como imagen</strong>, en la misma ventana, crea una sola imagen para una
            pared, un cuaderno o el chat de la familia: el nombre del programa, los bloques de la
            pestaña abierta y el código QR. Un programa largo sigue en la columna siguiente, donde
            ves otra vez el mismo número.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="keys-title">
        <h2 id="keys-title">Con el teclado, sin mouse</h2>
        <p>
          El teclado basta para crear un programa completo, aquí y en los niveles de Aprender.
          Presiona <kbd>Tab</kbd> una vez cuando la página esté abierta: en la esquina aparece{' '}
          <strong>Ir a los bloques</strong>. <kbd>Enter</kbd> te lleva ahí.
        </p>
        <dl className="doc-keys">
          <dt>
            <kbd>↑</kbd> <kbd>↓</kbd>
          </dt>
          <dd>
            Van de bloque en bloque. En la página Bloques, de categoría en categoría: <kbd>→</kbd>{' '}
            entra en una.
          </dd>
          <dt>
            <kbd>Enter</kbd>
          </dt>
          <dd>Toma el bloque. Las flechas eligen su lugar, y Enter lo pone ahí.</dd>
          <dt>
            <kbd>←</kbd> <kbd>→</kbd>
          </dt>
          <dd>
            Van a un número o a un menú del bloque. Enter lo abre, y Enter otra vez cuando esté
            bien.
          </dd>
          <dt>
            <kbd>M</kbd>
          </dt>
          <dd>Mueve un bloque que ya está en el programa: flechas y luego Enter.</dd>
          <dt>
            <kbd>Delete</kbd>
          </dt>
          <dd>Quita el bloque.</dd>
          <dt>
            <kbd>T</kbd>
          </dt>
          <dd>Vuelve a los bloques que puedes tomar.</dd>
          <dt>
            <kbd>W</kbd>
          </dt>
          <dd>Vuelve a tu programa.</dd>
          <dt>
            <kbd>Esc</kbd>
          </dt>
          <dd>Cancela: deja lo que estabas moviendo, o cierra un menú.</dd>
          <dt>
            <kbd>Ctrl</kbd> <kbd>Z</kbd>
          </dt>
          <dd>Deshace; en una Mac, ⌘ Z.</dd>
        </dl>
        <p>
          En un nivel, <kbd>Shift</kbd> <kbd>Tab</kbd> regresa de los bloques a{' '}
          <strong>Ejecutar</strong>. Un lector de pantalla dice, en inglés, dónde quedaría un
          bloque: por ejemplo, <em lang="en">Moving after</em> y las palabras del bloque de arriba.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="safe-title">
        <h2 id="safe-title">Detener el programa de forma segura</h2>
        <p>
          <strong>Detener</strong> termina el programa, y todos los motores se detienen con él. Si
          se pierde la conexión Bluetooth mientras se ejecuta un programa, el programa sigue en
          marcha en el hub: presiona el botón central del hub para detenerlo.
        </p>
      </section>
      <DocsNext from="/docs/blocks" />
    </BlockQuotes>
  );
}
