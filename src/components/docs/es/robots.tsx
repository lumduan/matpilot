// from: src/app/(site)/docs/robots/page.tsx 7f8f7c75b5b2

import Link from 'next/link';
import { MeasureHelp } from '@/components/robots/MeasureHelp';
import { LDRAW, STUDIO } from '@/lib/links';
import { BlockQuotes } from '../BlockQuotes';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';

/**
 * Robots (/docs/robots) in Spanish (ADR 0061). The Robots page's buttons and labels are named as the
 * page shows them in Spanish; BrickLink Studio's menus keep their English names. The measuring help
 * is the Robots page's own (MeasureHelp), in whichever language it speaks. The blocks as the blocks
 * read, in English or, once translated, in Spanish (../BlockQuotes.tsx).
 */
export default function RobotsDocsEs() {
  return (
    <BlockQuotes>
      <h1>Robots</h1>
      <p className="home-lead">
        Cuéntale una sola vez a MatPilot cómo es tu robot: qué tan grande es, qué ruedas tiene y qué
        puertos usan sus motores y sensores. Así, los bloques de movimiento recorren las distancias
        correctas, y el robot puede probar programas en un tapete.
      </p>

      <section className="doc-section" aria-labelledby="page-title">
        <h2 id="page-title">La página Robots</h2>
        <p>
          ¿Todavía no tienes un robot para medir? Mientras la página no tenga robots, presiona{' '}
          <strong>Probar un ejemplo</strong>: MatPilot agrega su robot de ejemplo, el robot con
          pinza del curso de <Link href="/learn">Aprender</Link>, hecho a partir de su modelo LEGO®.
          Su nombre empieza con “Example”, para que lo distingas de los tuyos. Cámbialo, o elimínalo
          cuando hayas creado el tuyo.
        </p>
        <Shot
          name="robots-page"
          alt="La página Robots: la pestaña Cuerpo, con una imagen de cómo tomar cada medida, y a la derecha el robot dibujado a escala con esas mismas medidas."
          marks={[
            {
              at: 'choice',
              label: 'Tus robots: la flecha abre otro, Robot nuevo crea uno.',
            },
            {
              at: 'tabs',
              label:
                'Qué describir, una pestaña a la vez. El número amarillo: cuántas medidas faltan.',
            },
            {
              at: 'card',
              label: 'Una medida que hay que tomar: la imagen muestra cómo, y el número va debajo.',
            },
            {
              at: 'drawing',
              label:
                'El robot dibujado a escala, desde arriba y de lado. Se ilumina la medida del cuadro que tienes abierto.',
            },
            { at: 'model', label: 'Créalo a partir de un modelo LEGO® (más abajo).' },
            { at: 'calibrate', label: 'Mídelo en el piso con el hub.' },
            { at: 'save', label: 'Guárdalo como archivo o en el GitHub de tu equipo.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="measure-title">
        <h2 id="measure-title">Mídelo con una regla</h2>
        <ul className="doc-notes">
          <li>
            <strong>Diámetro de la rueda</strong>: el primer número impreso en el neumático, como 56
            en la rueda de SPIKE Prime (56 mm de diámetro).
          </li>
          <li>
            <strong>Distancia entre ruedas</strong>: del centro de una rueda al centro de la otra.
            Con una regla, mide del lado izquierdo de una rueda al lado izquierdo de la otra: es la
            misma distancia.
          </li>
          <li>
            <strong>Puertos</strong>: a qué puerto está conectado cada motor y cada sensor, en las
            pestañas <strong>Motores</strong> y <strong>Sensores</strong>. Indica qué motor de las
            ruedas está a la izquierda. Un bloque de sensor que agregas en la página Bloques toma su
            puerto de aquí; si hay dos sensores de color, toma el del sensor que pusiste a la
            izquierda del robot. Un bloque de motor toma el motor que no mueve una rueda (el de la
            pinza), nunca el de una rueda. Cuando eliges el puerto de un bloque, cada puerto aparece
            con lo que dijiste aquí (“F: sensor de color izquierdo”). ¿Pasaste un cable a otro
            puerto? Cámbialo aquí y luego presiona <strong>Actualizar</strong> junto al robot, en la
            página Bloques: te ofrece pasar los bloques del programa al puerto nuevo.
          </li>
        </ul>
        <p>
          La página Robots tiene cinco pestañas: <strong>Cuerpo</strong>, <strong>Ruedas</strong>,{' '}
          <strong>Motores</strong>, <strong>Sensores</strong> y <strong>Más</strong>.{' '}
          <strong>Siguiente</strong> pasa a la que sigue. Cada medida tiene una imagen que muestra
          cómo tomarla. Pon el puntero sobre la imagen, o presiona el cuadro que está debajo, y la
          imagen se mueve; en un celular o una tableta, las imágenes se mueven solas, una después de
          la otra.
        </p>
        <p>
          Un robot nuevo empieza con números que todavía no son los tuyos. Cada medida que no has
          tomado tiene una regla amarilla, y su pestaña dice cuántas faltan. Escribe el número que
          mediste, o presiona la regla si el número que está ahí ya es correcto.
        </p>
        <p>
          La <strong>i</strong> que está en la parte de arriba de una pestaña explica más. Para el
          cuerpo y las ruedas, la misma ayuda está aquí.
        </p>
        <h3 id="measure-body-title">Cómo medir el cuerpo</h3>
        <MeasureHelp topic="body" />
        <h3 id="measure-wheels-title">Cómo medir las ruedas con un calibrador</h3>
        <MeasureHelp topic="wheels" />
        <p>
          La medida de una regla es aproximada, no exacta. <strong>Medir en el piso</strong> hace
          dos movimientos cortos con tu hub y corrige el tamaño de las ruedas y la distancia entre
          ellas, para que el robot avance y gire tanto como dice el programa.
        </p>
        <h3 id="wrong-way-title">¿Va en la dirección equivocada?</h3>
        <p>
          El robot retrocede cuando el programa dice que avance, o gira a la izquierda cuando dice
          que gire a la derecha: un cable está en el puerto del otro motor, o el motor montado al
          revés es el otro. No tienes que averiguar cuál de las dos cosas pasa. En la pestaña{' '}
          <strong>Motores</strong>, presiona <strong>¿Va en la dirección equivocada?…</strong>, mira
          cómo el robot hace dos movimientos cortos y presiona la imagen de lo que hizo de verdad.
          MatPilot dice qué está al revés, y <strong>Corregirlo</strong> lo cambia.
        </p>
        <Shot
          name="robots-wrong-way"
          alt="La ventana “¿Va en la dirección equivocada?”: el robot retrocedió y luego giró a la derecha, y MatPilot dice que los dos cables están al revés."
          marks={[
            { at: 'run', label: 'El robot hace dos movimientos cortos. ¿Ya lo viste? Pasa al 2.' },
            { at: 'went', label: 'Presiona la imagen de lo que hizo primero.' },
            { at: 'turned', label: 'Y la del lado hacia el que giró.' },
            { at: 'apply', label: 'Qué está al revés, y el botón que lo cambia.' },
          ]}
        />
      </section>

      <section className="doc-section" id="lego-model" aria-labelledby="model-title">
        <h2 id="model-title">Créalo a partir de un modelo LEGO®</h2>
        <p>
          ¿Armaste tu robot en{' '}
          <a href={STUDIO.download} target="_blank" rel="noopener">
            BrickLink Studio
          </a>
          , el programa gratuito de construcción del Grupo LEGO? MatPilot puede medir el modelo por
          ti.
        </p>
        <ol className="doc-numbered">
          <li>
            En Studio, elige <strong>File → Export As</strong> y guárdalo como{' '}
            <strong>LDraw (.ldr o .mpd)</strong> (
            <a href={STUDIO.exportHelp} target="_blank" rel="noopener">
              la ayuda de Studio
            </a>
            ). El archivo .io, propio de Studio, no funciona: primero expórtalo.
          </li>
          <li>
            En la página Robots, presiona <strong>Crear a partir de un modelo LEGO®…</strong> y
            elige el archivo.
          </li>
          <li>
            MatPilot encuentra el hub, las ruedas, los motores y los sensores, y muestra el modelo
            en 3D. Arrástralo para girarlo. Revisa que la flecha señale el frente; si no, presiona{' '}
            <strong>Cambiar de lado el frente</strong>.
          </li>
          <li>
            Dale a cada motor y a cada sensor el puerto al que está conectado en el robot real, o
            deja que el hub los llene (<a href="#hub-ports">más abajo</a>). Un puerto marcado con
            “suposición” es solo lo que MatPilot supone: sigue ese cable en el robot.
          </li>
          <li>
            Presiona <strong>Usar estos números</strong>. El robot conserva el modelo, así que
            puedes abrirlo de nuevo más adelante.
          </li>
        </ol>
        <p>
          MatPilot también calcula el peso del robot sumando el de sus piezas: para el hub usa el
          dato de LEGO Education; para los motores, los sensores, las ruedas y las vigas comunes, el
          catálogo de BrickLink (una guía general); y para las demás, una suposición según su
          tamaño. Si todavía no has escrito el peso de tu robot, MatPilot usa ese. Es mejor una
          báscula de cocina: pesa el robot y escribe su peso en <strong>Masa</strong>, en la pestaña{' '}
          <strong>Más</strong>, y ese es el que queda.
        </p>
        <p>
          También muestra dónde está ese peso, y si el robot se va a mantener en pie, antes de que
          lo armes. Un robot de dos ruedas se apoya en ellas y en algo más que toca el piso, como
          una rueda loca, y se mantiene en pie solo mientras su peso está entre esos apoyos.{' '}
          <strong>Equilibrio</strong> dice en qué se apoya, y avisa si se inclinaría sobre una pieza
          que no debe tocar el piso (un sensor de color, por ejemplo) o si se caería. Debajo, tres
          líneas dicen qué volcaría al robot, en comparación con los valores de su propia base
          motriz: al detenerse, el peso se va hacia adelante, como cuando frena un autobús; al
          arrancar, se va hacia atrás; y al girar, se va hacia afuera, a un lado, según la velocidad
          a la que avanza y gira el propio robot. Visto desde arriba, un robot con dos ruedas y una
          rueda loca se apoya en un triángulo, así que se vuelca de lado más fácilmente de lo que
          harían pensar sus ruedas por sí solas. Cuando una línea avisa,{' '}
          <strong>Lo que ayuda</strong> dice qué cambiar. En el dibujo de lado, ◐ es el peso, un
          triángulo marca dónde se apoya, y un anillo, la pieza sobre la que se inclinaría o se
          volcaría.
        </p>
        <p>
          Cuando un robot lleva algo, como una pinza que levanta un objeto, su peso se mueve hacia
          ese objeto. Describe ese objeto en <strong>Con una carga</strong>: su peso en gramos, qué
          tan adelante del eje de las ruedas está su centro (detrás: menos de 0) y a qué altura del
          piso (y qué tan a la izquierda, si no está en el medio). El equilibrio lo toma en cuenta
          enseguida, y un cuadrito lo marca en los dibujos. Un objeto que va muy adelante y muy alto
          puede volcar al robot cada vez que se detiene: llévalo más abajo o más cerca de las
          ruedas, o haz que el robot se detenga con más suavidad. El robot conserva la carga con su
          modelo cuando presionas <strong>Usar estos números</strong>.
        </p>
        <ul className="doc-notes">
          <li>
            Un robot se mantiene mejor en pie con sus piezas pesadas, el hub y los motores, a poca
            altura sobre las ruedas, y con una rueda loca del lado donde está su peso.
          </li>
          <li>
            MatPilot lo calcula como si cada pieza fuera una caja de su tamaño, con su peso
            publicado y sin los cables, y como si cada cambio de velocidad durara un rato: para
            volcar al robot, una frenada muy corta tiene que ser un poco más fuerte, y un programa
            que se detiene de golpe (con stop o brake) puede frenar más fuerte de lo que dice el
            valor de su base motriz. Si el peso está unos pocos milímetros más allá, el resultado
            cambia mucho. Para comprobarlo, pon el robot real en el piso y hazlo avanzar.
          </li>
        </ul>
        <Shot
          name="robots-model"
          alt="La ventana del modelo LEGO®: el modelo en 3D, los dibujos desde arriba y de lado, la nota del equilibrio y los puertos."
          marks={[
            { at: 'file', label: 'Elige el archivo LDraw que exportaste de Studio.' },
            {
              at: 'view3d',
              label:
                'El modelo en 3D: arrastra para girarlo, usa la rueda del mouse para acercarlo o alejarlo, y arrastra con dos dedos o con el botón derecho del mouse para moverlo. La vista no se aleja del modelo; con Restablecer la vista queda como al principio.',
            },
            {
              at: 'weight',
              label: 'Su peso (◐), y la pieza sobre la que se inclinaría (el anillo).',
            },
            { at: 'front', label: 'Dónde cree MatPilot que está el frente, y por qué.' },
            {
              at: 'balance',
              label:
                'Equilibrio: este robot no tiene nada que toque el piso por delante de las ruedas, así que se inclinaría sobre su sensor de color. Debajo, Con una carga.',
            },
            { at: 'ports', label: 'Los puertos: uno para cada motor y sensor que encontró.' },
            { at: 'apply', label: 'Usar estos números para tu robot.' },
          ]}
        />
        <p className="muted">
          Las formas y los tamaños de las piezas vienen de la{' '}
          <a href={LDRAW.site} target="_blank" rel="noopener">
            LDraw Parts Library
          </a>
          , una biblioteca hecha por voluntarios. Mira los{' '}
          <Link href="/docs/credits">Créditos</Link>.
        </p>
      </section>

      <section className="doc-section" id="hub-ports" aria-labelledby="hub-ports-title">
        <h2 id="hub-ports-title">Deja que el hub llene los puertos</h2>
        <p>
          Un modelo no tiene cables, así que no puede decir a qué puerto está conectado cada motor y
          cada sensor. El hub sí puede. En la ventana del modelo LEGO®, presiona{' '}
          <strong>Llenar desde el hub…</strong>, que está sobre los puertos.
        </p>
        <ol className="doc-numbered">
          <li>
            Enciende el hub y presiona <strong>Conectar hub</strong> (o <strong>USB</strong>).
            MatPilot solo lee los puertos: no gira ningún motor ni cambia ninguna luz, y el programa
            que está en el hub se queda ahí.
          </li>
          <li>
            Muestra lo que ve el hub en cada puerto. Si el robot tiene una sola pieza de un tipo,
            MatPilot la encuentra enseguida: el único motor mediano del robot con pinza es el de la
            pinza, sin importar en qué puerto esté.
          </li>
          <li>
            Dos piezas del mismo tipo son iguales para el hub, así que tú las distingues. Levanta el
            robot para que sus ruedas no toquen la mesa y gira la rueda <strong>izquierda</strong>{' '}
            con la mano, más o menos un cuarto de vuelta: el puerto que gira es el de la rueda
            izquierda, y el otro es el de la rueda derecha. Luego pon la mano bajo el sensor de
            color <strong>izquierdo</strong> y quítala. La izquierda es la del propio robot: ponte
            detrás de él, mirando hacia donde avanza.
          </li>
          <li>
            El resultado muestra cada motor y cada sensor con su puerto y cómo se encontró. Gira una
            rueda o tapa un sensor otra vez, y su fila se ilumina: así compruebas que giraste la
            correcta.
          </li>
          <li>
            Presiona <strong>Usar estos puertos</strong>: los puertos cambian, y cada uno que cambió
            queda marcado con “del hub”. <strong>Usar estos números</strong> los guarda, igual que
            antes.
          </li>
        </ol>
        <Shot
          name="robots-hub-step"
          alt="Llenar desde el hub, en su tercer paso: el robot desde arriba con la rueda izquierda marcada, el texto Gira la rueda izquierda con la mano, y los puertos A y B leídos en vivo."
          marks={[
            { at: 'stages', label: 'Conectar, Leer los puertos, Distinguirlos, Revisar.' },
            {
              at: 'robot',
              label: 'El robot desde arriba: está marcada la pieza que hay que girar o tapar.',
            },
            { at: 'todo', label: 'Qué hacer con las manos.' },
            {
              at: 'live',
              label:
                'Los puertos posibles, leídos en vivo: solo cuenta lo que se mueva a partir de ahora.',
            },
          ]}
        />
        <Shot
          name="robots-hub-result"
          alt="Llenar desde el hub, el resultado: cada motor y cada sensor del robot con pinza, con su puerto, cómo se encontró y el puerto que tenía antes."
          marks={[
            { at: 'row', label: 'La rueda izquierda está en B: la giraste tú. Antes era A.' },
            { at: 'only', label: 'El motor de la pinza: el único motor mediano.' },
            {
              at: 'use',
              label: 'Usar estos puertos: la lista de puertos cambia; todavía no se guarda nada.',
            },
          ]}
        />
        <ul className="doc-notes">
          <li>
            Lo que está en el modelo pero el hub no ve aparece como <strong>sin conectar</strong>,
            con un puerto vacío para conectarlo. Lo que está en el hub pero no en el modelo aparece
            en <strong>También está conectado</strong> y nunca se agrega al robot: agrégalo al
            modelo en Studio o desconéctalo. También te avisa si un motor es de otro tamaño que el
            del modelo; si pasa con los dos motores de las ruedas, puedes usar las velocidades de
            esos motores.
          </li>
          <li>
            ¿Giraron las dos ruedas (el robot rodó)? El paso empieza de nuevo: levanta el robot. ¿No
            se movió nada en 20 segundos? <strong>Inténtalo de nuevo</strong>,{' '}
            <strong>No está conectado</strong> o <strong>Elegir a mano</strong>, que conserva lo que
            ya se encontró y te deja elegir el resto.
          </li>
          <li>
            El programa del propio robot va primero: mientras se ejecuta (porque lo iniciaste con el
            botón del hub), los puertos esperan. Si se pierde la conexión, conecta el hub otra vez:
            tus respuestas se conservan si los cables siguen en su lugar.
          </li>
          <li>
            Un programa de la página Bloques conserva su propia copia del robot: presiona ahí{' '}
            <strong>Actualizar</strong> para que tome los puertos nuevos.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="moving-title">
        <h2 id="moving-title">Partes que se mueven</h2>
        <p>
          Un brazo, un elevador o una pinza es una parte que un motor hace girar. En la página
          Tapetes, con la física activada, un recorrido también la hace girar. Una parte que
          presiona contra algo detiene su motor, que se atasca; por eso “motor … girar … hasta que
          se atasque” cierra una pinza. Una pinza que se atasca con un objeto lo sujeta, y lo suelta
          cuando se abre.
        </p>
        <ol className="doc-numbered">
          <li>
            En Studio, haz un submodelo con la parte que se mueve, y pon el origen del submodelo en
            el eje sobre el que gira.
          </li>
          <li>
            Abre el modelo en la página Robots. En <strong>Partes móviles</strong>, elige el motor
            que la hace girar, el eje del submodelo sobre el que gira y la relación de engranajes:
            cuánto gira por cada grado del motor. Si un engranaje hace girar a otro del mismo
            tamaño, la relación del segundo es −1.
          </li>
          <li>
            <strong>Pruébalo</strong> gira los motores en la vista en 3D, para que veas que cada
            parte gira hacia el lado correcto. No se envía nada al hub.
          </li>
          <li>
            Presiona <strong>Usar estos números</strong>.
          </li>
        </ol>
        <p>
          El robot con pinza del propio MatPilot (claw-bot.ldr, el robot del curso de Aprender) ya
          trae puestos los datos de su pinza: el motor de la pinza (“Motor 1”), en el puerto que le
          des, hace girar los dos dedos, cada uno sobre el eje y de su submodelo (el izquierdo al
          revés, con relación −1). Cámbialos si tu pinza está armada de otra manera.
        </p>
        <Shot
          name="robots-moving"
          alt="La ventana del modelo LEGO® con el robot con pinza de MatPilot: sus dos dedos ya puestos como partes móviles, que el motor E hace girar, y la pinza a medio cerrar en 3D."
          marks={[
            {
              at: 'list',
              label:
                'Cada submodelo: el motor que lo hace girar, su eje y su relación de engranajes.',
            },
            {
              at: 'check',
              label:
                'La revisión de los ejes: qué impediría que una parte girara así como está armada, o nada.',
            },
            { at: 'try', label: 'Pruébalo: gira los motores y mira las partes en 3D.' },
            { at: 'view', label: 'Los dedos de la pinza, girados con la barra deslizante.' },
            {
              at: 'filled',
              label:
                'Ya puesto para el robot con pinza de MatPilot: el motor de su pinza hace girar los dos dedos.',
            },
          ]}
        />
        <ul className="doc-notes">
          <li>
            MatPilot hace girar el submodelo completo, pero uno real solo gira si sus piezas están
            sujetas al eje. Pasa el eje por un <strong>agujero para eje</strong> (el que tiene forma
            de +) de la pieza que va en él: en un agujero redondo, el eje gira y la pieza se queda
            quieta. Une las piezas de un dedo entre sí con dos pines, o con un eje que pase por
            agujeros para eje; si no, se separan al girar. En <strong>Partes móviles</strong>, la
            página lo revisa a partir de los agujeros de las piezas, y dice qué impediría que una
            parte girara: una pieza que está en su eje por un agujero redondo, un eje trabado en una
            pieza que no gira, o un eje que ningún motor hace girar.
          </li>
          <li>
            Cada pieza cuenta como una caja de su tamaño. La caja de una viga en forma de L llena el
            interior de la L, así que una pinza hecha con una viga así sujetaría aire en ese lugar:
            por ahora, haz los dedos con vigas rectas.
          </li>
          <li>
            Una pinza que se cierra sin nada en medio nunca se atasca en la página: a ese
            movimiento, mejor dale una cantidad de grados.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/robots" />
    </BlockQuotes>
  );
}
