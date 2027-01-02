// from: src/app/(site)/docs/learn/page.tsx f5d997af1ee2

import Link from 'next/link';
import { ButtonPicture } from '@/components/ButtonPicture';
import { Icon } from '@/components/Icon';
import { BlockQuotes, Bk } from '../BlockQuotes';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';

/**
 * Learn (/docs/learn) in Spanish (ADR 0061). The Learn pages' buttons are named as
 * src/lib/i18n/es.ts shows them; the blocks as the blocks read, in English or, once translated, in
 * Spanish (../BlockQuotes.tsx); the ruler's label on the mat keeps its English words. The lesson
 * clips have no Spanish yet, and the page says so.
 */
export default function LearnDocsEs() {
  return (
    <BlockQuotes>
      <h1>Aprender</h1>
      <p className="home-lead">
        Un curso de niveles cortos, como los de code.org, pero para un robot. Cada nivel es un
        pequeño problema en un tapete: llegar a una casa, empujar un paquete hasta su casa, rodear
        una jardinera, corregir un programa que lleva al robot por el camino equivocado. Lo
        resuelves con bloques, presionas Ejecutar y ves cómo el robot lo hace en 3D.
      </p>

      <section className="doc-section" aria-labelledby="map-title">
        <h2 id="map-title">Los niveles</h2>
        <p>
          Abre <Link href="/learn">Aprender</Link>. Cada unidad enseña una idea, y sus niveles van
          de lo fácil a lo difícil. Todas las unidades después de la primera terminan con niveles{' '}
          <strong>Extra</strong>: son más difíciles, para cuando la unidad te pareció fácil. Cada
          nivel es una imagen de su tapete en 3D, con el robot en el lugar donde empieza; las
          palabras de la imagen dicen qué enseña el nivel. El siguiente nivel por hacer tiene un
          marco azul, y cada nivel que pasas tiene uno verde y muestra sus estrellas. Cada unidad
          dice cuántos de sus niveles has pasado y, cuando los has pasado todos, tiene un{' '}
          <strong>
            <Icon name="medal" /> Certificado
          </strong>{' '}
          con tu cara y tu nombre (el nombre se queda en este navegador), para imprimirlo o
          guardarlo como imagen. ¿No tienes robot? Puedes dejar fuera los niveles para el robot real
          y el certificado es tuyo igual. Nada está bloqueado: abre el nivel que quieras.
        </p>
        <p>
          Cada unidad tiene un dibujo pequeño propio, con su número. Junto a los niveles hay una
          columna con estos dibujos: presiona uno para ir a su unidad. El anillo que lo rodea se
          llena a medida que pasas los niveles de la unidad. En un celular hay, en cambio, un solo
          botón redondo en la parte de abajo, que muestra todas las unidades y todos los proyectos.
        </p>
        <p>
          No necesitas un robot: <strong>Empezar</strong> abre el nivel 1-1, y todo, a partir de la
          unidad 1, se ejecuta en 3D. La unidad 0, <strong>Arma tu robot</strong>, lleva la marca{' '}
          <strong>¿Sin robot? Sáltala</strong>: es para cuando tienes el robot real, para armarlo y
          conectar sus cables primero. <strong>Continuar</strong> sigue desde el último nivel que
          jugaste: vuelve a él si todavía no lo has pasado, o va al siguiente que no has pasado.
        </p>
        <p>
          Debajo de las dos imágenes grandes está <strong>Nivel de hoy</strong>: un nivel nuevo y
          pequeño cada día, el mismo para todas las niñas y todos los niños. Al lado están los
          niveles de los seis días anteriores, así que si un día no juegas, no pierdes nada. Da
          estrellas como cualquier otro nivel, y no se cuenta en el curso.
        </p>
        <p>
          La fila de cada unidad empieza con el video de su lección, antes del primer nivel: un
          video corto, de unos dos minutos, sobre lo que enseña la unidad. Presiona{' '}
          <strong>Mira la lección</strong> para verlo. Todavía no está en español: lo oyes en inglés
          o en tailandés, con subtítulos también en esos idiomas; los botones de idioma que están
          debajo del video cambian el idioma, incluso mientras se reproduce. El video no es un
          nivel: no tiene estrellas y no se cuenta. Los videos no son parte de la copia que guarda{' '}
          <strong>Guardar en este dispositivo</strong>, así que necesitan internet, a menos que
          también los guardes.
        </p>
        <p>
          Para ver un video sin internet, presiona <strong>Guardar para ver sin internet</strong>{' '}
          debajo de él: guarda en este dispositivo el video en el idioma en que lo ves, con los
          subtítulos en los dos idiomas (de 6 a 11 MB por video), y su imagen en el mapa dice{' '}
          <strong>Guardado</strong>. <strong>Guardar también</strong> guarda además el otro idioma.
          Sin internet, un video se reproduce en los idiomas en que lo guardaste.{' '}
          <strong>Quitar</strong>, debajo del video, lo borra del dispositivo. En la barra de
          arriba, <strong>MatPilot en este dispositivo</strong> dice cuántos videos están guardados
          y cuánto espacio ocupan, guarda los 18 a la vez, en inglés (primero dice cuánto ocupan), y
          tiene <strong>Quitar todos</strong>.
        </p>
        <Shot
          name="learn-map"
          alt="La página Aprender: dos imágenes para presionar, el nivel 1-1 para empezar y Crear un nivel; luego Nivel de hoy; luego quién está aprendiendo, cada estudiante con una cara dibujada y un nombre; la unidad 0, marcada para quienes tienen un robot; y la unidad Primeros movimientos: primero el video de su lección y luego sus niveles, como imágenes de sus tapetes en 3D, el primero marcado como el siguiente por hacer."
          marks={[
            {
              at: 'learners',
              label: 'Quién está aprendiendo: cada estudiante tiene sus propias estrellas.',
            },
            {
              at: 'continue',
              label:
                'Presiona la imagen: empieza en el nivel 1-1, o continúa desde el último nivel que jugaste.',
            },
            { at: 'lesson', label: 'El video de la lección de la unidad: míralo primero.' },
            {
              at: 'bubble',
              label:
                'Un nivel: su tapete en 3D y lo que enseña, su número y su nombre, y sus estrellas cuando ya lo pasaste.',
            },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="learners-title">
        <h2 id="learners-title">Quién está aprendiendo, y cómo no perder su trabajo</h2>
        <p>
          Hermanas y hermanos, o todo un salón de clases, pueden compartir una computadora. En la
          parte de arriba de la página Aprender, cada estudiante tiene una cara dibujada y un
          nombre: presiona tu cara antes de jugar. Cada estudiante tiene sus propias estrellas y los
          programas que dejó en los niveles, y su nombre va en sus certificados. El{' '}
          <strong>+</strong> redondo agrega a alguien más: elige una de las doce caras, o{' '}
          <strong>Crear la mía</strong>, y escribe un nombre, o déjalo vacío. Si hay más de ocho
          estudiantes, presiona <strong>+4</strong>, o el número que aparezca, para ver a los demás.
        </p>
        <p>
          Presiona tu propia cara una vez más para abrir tu menú: <strong>Somos dos</strong>,{' '}
          <strong>Cambiar cara o nombre</strong>,{' '}
          <strong>Llevar mis estrellas a otro dispositivo</strong>,{' '}
          <strong>Guardar las estrellas en un archivo</strong> y{' '}
          <strong>Abrir las estrellas de un archivo</strong>, y <strong>Quitar</strong>, que elimina
          tus estrellas y tus programas de esta computadora, después de preguntar. Cada estudiante
          es solo un nombre y una cara dibujada en esta computadora: sin foto, sin cuenta, y no se
          envía nada a ningún lado.
        </p>
        <p>
          <strong>Somos dos</strong> es para dos personas en una misma computadora: elige quién está
          contigo, y las dos reciben las estrellas de cada nivel que pasan. Cada una conserva su
          mejor resultado y sus propios programas. En un nivel, las dos caras muestran quién
          presiona y quién indica. Cambian de lugar en cada nivel nuevo, y cuando las presionas.{' '}
          <strong>Solo yo</strong>, en el mismo menú, termina esto.
        </p>
        <p>
          <strong>Llevar mis estrellas a otro dispositivo</strong> muestra un código QR, y lo mismo
          como enlace. Apunta la cámara del otro celular o tableta al código, o envíate el enlace.
          Ahí, MatPilot muestra la cara, los niveles y las estrellas que llegaron, y pregunta de
          quién son: en cada nivel se queda el mejor de los dos resultados, y no se pierde nada de
          lo que había ahí. Si abres otra vez el mismo enlace, no cambia nada. Tu nombre no va con
          las estrellas, y tampoco van tus programas ni los niveles que creaste: para llevarlos está{' '}
          <strong>Respaldar</strong>. Cualquier persona con el enlace puede ver las estrellas. Un
          enlace verdadero empieza con <strong>https://matpilot.org/</strong>, con la última /
          incluida.
        </p>
        <p>
          Todo se queda en este navegador, y un navegador puede perderlo: una ventana privada lo
          olvida cuando se cierra, y una computadora que borra sus datos de navegación también lo
          borra. <strong>Respaldar</strong> guarda un solo archivo con las estrellas y los programas
          de los estudiantes, tus propios niveles, los robots, los tapetes y las rutas que se
          hicieron en las otras páginas, y los programas de la página Bloques y de la página
          Programa y monitor. Los ajustes no van en él, y tampoco tu token de GitHub ni tu clave de
          IA. Si hay más de un estudiante, pregunta si el archivo es para la persona elegida o para
          todos. <strong>Restaurar</strong> abre un archivo así, aquí o en otra computadora: primero
          dice qué contiene el archivo y luego agrega lo que falta. Si hay alguien con el mismo
          nombre, en cada nivel se queda el mejor de los dos resultados, y aquí no se elimina nada.
          Si la página Bloques ya tiene un programa tuyo, el del respaldo no lo reemplaza:{' '}
          <strong>Abrirlo en la página Bloques</strong> pregunta ahí primero, y{' '}
          <strong>Guardarlo como archivo</strong> lo guarda para después.
        </p>
        <p>
          Si el navegador no guarda tu trabajo, un aviso en la parte de abajo de la página te lo
          dice, y también qué hacer: guardar tu trabajo como archivo, o abrir MatPilot en una
          ventana normal en vez de una privada.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="level-title">
        <h2 id="level-title">Un nivel</h2>
        <ol className="doc-numbered">
          <li>Lee la historia y la meta.</li>
          <li>
            Arrastra bloques desde un lado (desde arriba en un celular) hasta ponerlos debajo de{' '}
            <Bk en="when the program starts">cuando empieza el programa</Bk>, y cambia sus números.
            Un nivel da solo los bloques que necesita.
          </li>
          <li>
            Presiona <strong>Ejecutar</strong>. El robot hace en el tapete, en 3D, lo que dice tu
            programa: arrastra para girar la vista, junta o separa dos dedos o usa la rueda del
            mouse para alejarla o acercarla, y arrastra con dos dedos o con el botón derecho del
            mouse para moverte por el tapete. La vista siempre mantiene el tapete en el centro, y si
            presionas otra vez <strong>Todo el tapete</strong>, <strong>Desde arriba</strong> o{' '}
            <strong>Seguir al robot</strong>, vuelve a donde empieza esa vista. Cuando el centro del
            robot pasa sobre una bandera por la que el nivel pide pasar, la bandera se desvanece y
            recibe una marca verde, con un sonido corto de campanita la primera vez: así puedes ver
            qué banderas ya están hechas.
          </li>
          <li>
            Cuando termina el recorrido, un letrero sobre el robot dice{' '}
            <strong>¡Lo lograste!</strong> en verde, o <strong>Inténtalo de nuevo</strong> en
            naranja, con lo que salió mal debajo, por ejemplo: El robot se detuvo a 12 cm de “Casa
            verde”. El resultado que está junto a la historia lo dice todo. Cambia los bloques y
            presiona Ejecutar otra vez.
          </li>
        </ol>
        <Shot
          name="learn-level"
          alt="Un nivel de Aprender: la historia y la meta a la izquierda, el robot con pinza en el tapete en 3D, los bloques abajo y el resultado con tres estrellas."
          marks={[
            { at: 'goal', label: 'Lo que hay que hacer.' },
            { at: 'watch', label: 'Mira cómo se pasa: el robot pasa el nivel, en pequeño.' },
            { at: 'view', label: 'El robot en el tapete, en 3D.' },
            { at: 'blocks', label: 'Los bloques que puedes usar, y tu programa.' },
            {
              at: 'result',
              label: '¡Lo lograste!, y las estrellas: tres por usar la menor cantidad de bloques.',
            },
          ]}
        />
        <ul className="doc-notes">
          <li>
            <strong>En un celular</strong>, o en una tableta en posición vertical, primero van la
            meta, el robot, Ejecutar y los bloques, uno debajo de otro. Lo demás está debajo de los
            bloques: Python, las vistas, Ver otra vez, las pistas, Mira cómo se pasa y Ármalo de
            verdad.
          </li>
          <li>
            <strong>¿Te atascaste?</strong> Debajo de la meta hay cuatro dibujos pequeños:{' '}
            <strong>Mirar</strong>, <strong>Pista</strong>, <strong>Pensar</strong> y{' '}
            <strong>Preguntar a la IA</strong>. Lo que presionas se abre debajo de ellos.{' '}
            <strong>Pensar</strong> está en gris hasta que una prueba no pase: si lo presionas
            antes, te lo dice. En un celular son botones con su nombre completo, debajo de los
            bloques.
          </li>
          <li>
            <strong>
              <Icon name="eye" /> Mirar
            </strong>{' '}
            (Mira cómo se pasa) muestra en pequeño cómo el robot pasa el nivel, en el tapete del
            propio nivel: ejecuta una y otra vez un programa que lo pasa, así que puedes ver qué
            significa la meta sin leerla. Nunca muestra ese programa, solo el robot: los bloques
            todavía te tocan a ti. Pausa lo detiene, y <strong>×</strong> lo cierra. Después de una
            prueba que no pasa, aparece sin que lo pidas, y se queda en ese nivel hasta que lo
            cierres. En una mesa de competencia no tiene botón: aparece solamente después de una
            prueba que no pasa, porque ahí el problema que hay que resolver es el orden de las
            tareas. Se queda quieto mientras se ve tu propio recorrido.
          </li>
          <li>
            <strong>Estrellas:</strong> tres cuando tu programa no usa más bloques de los que hacen
            falta, dos si usa un par más, y una en los demás casos. Solo cuentan los bloques unidos
            a <Bk en="when the program starts">cuando empieza el programa</Bk>, porque solo esos se
            ejecutan.
          </li>
          <li>
            <strong>
              <Icon name="ruler" /> Medir
            </strong>{' '}
            es una regla, como la de un mapa: toca un lugar en el tapete y luego otro. La línea en
            el tapete tiene una marca cada 100 mm, y su extremo dice cuánto mide y su ángulo o, si
            mides desde el centro del robot, cuánto gira el robot para mirar hacia ahí: “570 mm ·
            turn left 52°”. Debajo del tapete también se dice con palabras, con los lugares a los
            que se ajustaron sus extremos: “570 mm desde el centro del robot hasta el centro de la
            Casa amarilla, a 52° en el tapete. Para mirar hacia ahí, el robot gira 52° a la
            izquierda.” Si tocas cerca del centro del robot, del centro de una zona o de un paquete,
            la regla se ajusta a ese punto. Primero mide y luego escribe el número: no hace falta
            adivinar.
          </li>
          <li>
            <strong>Las pistas</strong> aparecen una a la vez, y su dibujo lleva la cuenta. La
            última casi da la respuesta.
          </li>
          <li>
            <strong>Pensar</strong> (Ayúdame a pensar), en muchos de los niveles, abre el ayudante
            para pensar después de una prueba que no pasó. Te hace preguntas y señala un bloque o un
            momento de tu propio recorrido, y nunca te dice la respuesta. Es un programa pequeño en
            este dispositivo y no envía nada a ningún lado.
          </li>
          <li>
            <strong>Preguntar a la IA</strong> (Pregunta a tu propia IA) escribe una pregunta sobre
            el nivel para que la copies en una app de IA que tú elijas. MatPilot mismo no envía
            nada. Después de usar el ayudante para pensar,{' '}
            <strong>Llevar esto a mi propia IA</strong> pone en la pregunta lo que descubrieron
            juntos, como si lo contaras tú, para que lo revises y lo cambies.
          </li>
          <li>
            <strong>Deshacer y Rehacer</strong>, las flechas redondas que están en la parte de abajo
            de tus bloques, quitan un cambio de los bloques y lo vuelven a poner, como en la página
            Bloques (Ctrl+Z también funciona).
          </li>
          <li>
            <strong>
              <Icon name="sound" /> Sonidos:
            </strong>{' '}
            un bloque hace clic cuando encaja en su lugar, el dial de un giro hace clic como una
            perilla, una velocidad suena como un motor que acelera, Ejecutar hace bip, una bandera
            alcanzada suena como una campanita, y cuando pasas, o cuando toca intentarlo de nuevo,
            hay un sonido corto para cada caso. Mientras se ve el recorrido, oyes los motores del
            robot, más agudos cuanto más rápido van. <strong>Motores</strong>, junto a Ver otra vez
            y las velocidades, silencia los motores; el altavoz de la barra de arriba activa o
            desactiva los sonidos de los bloques y los de los motores en este navegador.
          </li>
          <li>
            <strong>Tipos de nivel:</strong> armar un programa; corregir el error que hay en uno; y
            predecir: antes de ejecutar el programa, eliges dónde se va a detener el robot.
          </li>
          <li>
            <strong>Dos versiones del tapete:</strong> en algunos niveles la línea roja se mueve, o
            la tarjeta cambia de color, como cambia un tapete de competencia de un recorrido a otro.
            Ejecutar prueba tu programa en cada versión, y los botones que están sobre la imagen del
            robot muestran ✓ o ✗ para cada una. Un programa que adivina pasa una versión; un
            programa que mira con el sensor de color las pasa todas.
          </li>
          <li>
            <strong>
              <Icon name="controller" /> La grabación del conductor:
            </strong>{' '}
            en los niveles del control, se grabó el recorrido de un conductor con el control de
            Xbox, y esa grabación se reproduce para tu programa en el tapete: las palancas, los
            gatillos y los botones, momento a momento. La grabación aparece como una lista junto a
            la historia. Mientras se ve el recorrido, el control se dibuja tal como lo lee tu
            programa, con sus palancas movidas y sus botones encendidos, y el momento se marca en la
            lista. Tu tarea es el programa que convierte lo que hacen las manos del conductor en los
            movimientos del robot; en el robot real, el mismo programa sigue al control real.
          </li>
          <li>
            <strong>
              <Icon name="controller" /> Grabar mi propio recorrido
            </strong>
            , en los niveles del control: conecta un control de Xbox a la computadora con un cable
            (o emparéjalo con ella), presiona uno de sus botones y, después de una cuenta de tres,
            maneja. Una vista previa rápida muestra por dónde va el robot. Presiona Menu (☰) o
            Detener para terminar. Luego, Ejecutar reproduce para tu programa tu propio recorrido,
            en lugar del recorrido del conductor. <strong>Usar la grabación del conductor</strong>{' '}
            vuelve a la de antes.
          </li>
          <li>
            <strong>
              <Icon name="toolbox" /> Ármalo de verdad
            </strong>
            , debajo de la meta, dice cómo poner en el piso el tapete del nivel para el robot real:
            cada área de color, cada línea y cada paquete, con su tamaño y su lugar en milímetros
            desde la esquina inferior izquierda del tapete, y dónde colocar el robot.{' '}
            <strong>Descargar la imagen del tapete</strong> da una imagen que, al 100%, se imprime
            en el tamaño real del tapete.
          </li>
          <li>
            <strong>Tiempo:</strong> las misiones tienen los dos minutos de la WRO. Cuando pasas
            una, dice cuánto tardó el recorrido, por ejemplo, “El recorrido tomó 41 s de los 120 s
            permitidos”.
          </li>
          <li>
            <strong>½× 1× 2×</strong>, junto a las vistas, eligen qué tan rápido se ve un recorrido:
            despacio para ver de cerca un giro o cómo agarra algo la pinza, rápido para llegar al
            final. Luego presiona <strong>Ver otra vez</strong>. Siempre están ahí, y funcionan
            después de que presionas Ejecutar.
          </li>
          <li>
            <strong>
              <Icon name="restart" /> Robot al inicio
            </strong>
            , junto a Ejecutar, vuelve a poner el robot donde empieza después de un recorrido. Tus
            bloques se quedan como están, así que puedes cambiar uno y presionar Ejecutar otra vez.
          </li>
          <li>
            <strong>Reiniciar</strong>, al final de la fila, vuelve a poner los bloques con los que
            empieza el nivel. Un aviso lo dice, y su <strong>Deshacer</strong> recupera los tuyos.
            Tu propio programa sigue guardado hasta que presiones <strong>OK</strong> o cambies los
            bloques nuevos, así que tampoco lo pierdes si sales del nivel antes de eso.
          </li>
          <li>
            <strong>
              <Icon name="stop" /> Detener:
            </strong>{' '}
            normalmente, calcular un recorrido toma solo un momento. Cuando tarda más de un segundo,
            Ejecutar se convierte en <strong>Detener</strong>: presiónalo para detener la prueba. Un
            programa que nunca espera, como un bucle sin nada adentro, se detiene por sí solo
            después de 30 segundos (60 con dos robots), en la primera versión del tapete. Un bucle
            necesita un bloque que tome tiempo, como esperar o mover.
          </li>
          <li>
            <strong>
              <Icon name="steps" /> Paso a paso
            </strong>
            , después de un recorrido (o <strong>Pausa</strong> mientras se ve), va por el recorrido
            un bloque a la vez, como hacen quienes programan con un depurador.{' '}
            <strong>Siguiente</strong> lleva al robot hasta el siguiente bloque y se detiene;{' '}
            <strong>Atrás</strong> regresa un bloque. El bloque que se está ejecutando brilla en tu
            programa, su línea se marca en el Python, y una tarjeta muestra los valores justo cuando
            empieza: dónde está el robot, la pinza, lo último que leyó cada sensor y tus variables,
            con lo que cambió en negrita. Cuando dos partes se ejecutan al mismo tiempo, brilla el
            bloque de cada parte, y la línea de tiempo que está debajo del robot marca, en la barra
            de cada parte, cada bloque que empezó. En un nivel con dos robots, Siguiente va por los
            bloques de los dos robots en el orden en que se ejecutaron, y dice qué está haciendo el
            otro robot. Toca un bloque para ir a la próxima vez que se ejecuta; un bloque que se
            ejecutó más de una vez muestra cuántas veces. <strong>Listo</strong> vuelve a tus
            bloques.
          </li>
          <li>
            <strong>
              <ButtonPicture name="python" /> Python
            </strong>{' '}
            muestra el Python que hacen tus bloques, a medida que los cambias: junto a ellos, o
            debajo de ellos en una ventana angosta. El robot real ejecuta exactamente esto.{' '}
            <strong>Editar</strong> te deja cambiar el Python por tu cuenta; luego,{' '}
            <strong>Actualizar bloques</strong> lo convierte otra vez en bloques. Solo se puede
            convertir en los bloques de este nivel: un error, o una línea que necesita un bloque que
            el nivel no te da, se marca en rojo, y tus bloques se quedan como están hasta que lo
            corrijas o presiones <strong>Cancelar</strong>. <strong>Deshacer</strong>, en el aviso
            que está junto a los botones, vuelve a poner los bloques como estaban antes.
          </li>
          <li>
            <strong>
              <Icon name="robot" /> Robot real
            </strong>{' '}
            lleva tu programa a la página <Link href="/blocks">Bloques</Link>: ahí, presiona{' '}
            <strong>Abrirlo</strong>, conecta el hub y presiona Ejecutar. <strong>Deshacer</strong>,
            en la página Bloques, recupera el programa que estaba abierto ahí antes.
          </li>
          <li>
            Tu progreso y tus programas se quedan en este navegador. No se envía nada a ningún lado,
            y no hace falta una cuenta. <strong>Reiniciar</strong> vuelve a poner el programa con el
            que empieza un nivel. <strong>Guardar las estrellas en un archivo</strong>, en tu menú
            de la página Aprender, pone tu progreso a salvo;{' '}
            <strong>Abrir las estrellas de un archivo</strong> lo lleva a otra computadora o a otro
            navegador. Cuando lo abres, en cada nivel se queda el mejor de los dos resultados: no se
            pierde nada.
          </li>
        </ul>
        <h3>Paso a paso</h3>
        <Shot
          name="learn-steps"
          alt="El nivel 2-2 visto paso a paso: el paso 6 de 9, con el bloque de mover que brilla en la segunda vuelta del bucle, su línea marcada en el Python y, junto a la historia del nivel, los valores en ese momento."
          marks={[
            {
              at: 'bar',
              label:
                'Qué paso es y qué hace su bloque. Siguiente lleva al robot hasta el paso que sigue.',
            },
            { at: 'glow', label: 'El bloque que se está ejecutando brilla.' },
            { at: 'line', label: 'Su línea en el Python.' },
            {
              at: 'values',
              label: 'Dónde está el robot, y tus variables y sensores, cuando empieza el bloque.',
            },
          ]}
        />
        <h3>Un nivel con el control</h3>
        <Shot
          name="learn-controller"
          alt="El nivel 8-4 mientras se ve su recorrido: la grabación del conductor junto a la historia, con el momento actual marcado; el control de Xbox dibujado tal como el programa lo lee entonces; y el robot en 3D."
          marks={[
            { at: 'drawing', label: 'El control tal como lo lee tu programa en este momento.' },
            {
              at: 'now',
              label: 'Lo que el conductor está haciendo ahora, marcado en la grabación.',
            },
            { at: 'view', label: 'El robot lo hace en el tapete.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="tables-title">
        <h2 id="tables-title">
          <Icon name="trophy" /> Mesas de competencia
        </h2>
        <p>
          Esta unidad es especial: tareas como las de temporadas pasadas de WRO RoboMission, en una
          mesa tan grande como las de la WRO (2362 × 1143 mm) con paredes alrededor, dos minutos
          para cada recorrido y una hoja de puntuación.
        </p>
        <Shot
          name="learn-tables"
          alt="El nivel 13-1 después de un recorrido en el que el robot entregó la caja azul pero no se estacionó: el resultado dice Inténtalo de nuevo, con el puntaje, 70 de 100 puntos, y la tarea que quedó sin hacer con sus 30 puntos. Debajo de la meta se abrió Mira cómo se pasa, como ocurre después de una prueba que no pasa."
          marks={[
            { at: 'score', label: 'El puntaje, aunque la prueba no pase.' },
            {
              at: 'table',
              label: 'Una mesa tan grande como las de la WRO, con paredes alrededor.',
            },
          ]}
        />
        <ul className="doc-notes">
          <li>
            <strong>Puntos:</strong> cada tarea tiene los suyos, como 30 por un paquete en su área y
            20 más cuando está por completo adentro, o 10 por una barrera que se queda donde está.
            Una tarea que no se hizo dice cuántos puntos habría dado.
          </li>
          <li>
            <strong>Como en la WRO:</strong> los puntos por las cosas que se quedan donde están
            siempre cuentan, pero los de estacionarse cuentan solo cuando una tarea también ganó
            puntos. Un robot que nunca sale del área de inicio no gana nada por estacionarse.
          </li>
          <li>
            <strong>Piezas al azar:</strong> cuando el tapete tiene varias versiones, el puntaje es
            el más bajo de todas. El nivel se pasa cuando todas las tareas están hechas.
          </li>
          <li>
            <strong>Los tuyos:</strong> un nivel que tú creas también puede tener puntos (más
            abajo).
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="projects-title">
        <h2 id="projects-title">Proyectos</h2>
        <p>
          Después de las unidades, la página Aprender tiene <strong>Proyectos</strong>. Cada uno va
          con uno de los videos de MatPilot: la explicación de una tecnología real, unos pocos
          niveles para programar una versión pequeña de ella en 3D, y después el robot real. El
          proyecto 1, <Link href="/learn/projects/lane-keeping">Mantenerse en el carril</Link>,
          mantiene al robot con pinza sobre una línea, igual que un auto se mantiene en su carril:
          el sensor de color D mira el borde de la línea, y el robot gira según cuánto se ha
          desviado, multiplicado por un número que tú eliges, la ganancia. El proyecto 2,{' '}
          <Link href="/learn/projects/adaptive-cruise">No choques con el auto de adelante</Link>,
          mantiene una distancia con el auto de adelante como lo hace el control de crucero
          adaptativo de un auto: con el sensor de distancia al frente (un paso más de construcción),
          el robot fija su velocidad según la distancia, baja la velocidad antes de detenerse y, en
          dos de sus niveles, sigue al robot B, el auto de adelante, en la pantalla. Para hacerlo de
          verdad basta con un robot: entonces el auto de adelante es una caja ligera que arrastras
          con la mano. El proyecto 3, <Link href="/learn/projects/where-am-i">¿Dónde estoy?</Link>,
          encuentra el camino sin GPS, como un auto en un túnel: el robot lleva la cuenta de su
          camino con el navegante de la unidad 17; unos robots que se equivocan un poco, cada uno a
          su manera, muestran que el error crece cuanto más avanzan; y una línea negra cuyo lugar se
          conoce corrige la cuenta. El proyecto 4,{' '}
          <Link href="/learn/projects/warehouse-robots">Robots de almacén</Link>, lleva un estante a
          quien empaca, como hacen los robots en un almacén: el estante es pequeño, una caja que la
          pinza sujeta; el robot va de un lugar a otro, se detiene en el estante gracias a una línea
          negra en el piso, el código en el piso de ese estante, que también corrige su cuenta, y
          lee una tarjeta para tomar el pasillo que otro robot no ha reservado. El otro robot solo
          está en la pantalla. El proyecto 5,{' '}
          <Link href="/learn/projects/robots-that-talk">Robots que conversan</Link>, trata de
          turnarse en un cruce con un edificio en cada esquina, donde ningún robot puede ver al
          otro: el robot B, un autobús en la pantalla, y tu robot se dicen “crossing” y “clear” con
          los mensajes de la unidad 15, obedecen una sola regla sobre quién pasa primero y resuelven
          un empate, cuando los dos lo dicen en el mismo momento. El proyecto 6,{' '}
          <Link href="/learn/projects/robot-vacuum">La aspiradora robot</Link>, limpia un piso de
          baldosas con un sensor de toque al frente del robot como parachoques (un paso más de
          construcción): al azar, girando hacia otro lado en cada choque, luego fila por fila, y por
          último de las dos maneras a la vez, porque hay un sofá en el camino. El polvo desaparece
          cuando el robot pasa sobre él, y una cuenta debajo de la vista dice cuántas baldosas están
          limpias. El proyecto 7, <Link href="/learn/projects/two-minutes">Dos minutos</Link>, le da
          al robot varias tareas y un solo reloj, como en una competencia de robots: cada tarea es
          un bloque propio, hacer primero la tarea más cercana resulta demasiado lento, el robot
          mira el cronómetro antes de su última tarea, y de las 24 maneras de ordenarlas, tres caben
          en 38 segundos.
        </p>
        <Shot
          name="learn-projects"
          alt="La parte Proyectos de la página Aprender: el proyecto 1, Mantenerse en el carril; el proyecto 2, No choques con el auto de adelante; el proyecto 3, ¿Dónde estoy?; el proyecto 4, Robots de almacén; el proyecto 5, Robots que conversan; el proyecto 6, La aspiradora robot; y el proyecto 7, Dos minutos; cada uno con sus cinco niveles como imágenes, cuántos se han pasado, su propio Empezar y Sobre este proyecto."
          marks={[
            {
              at: 'project',
              label: 'Un proyecto: sus niveles, numerados de P1-1 a P1-5, y cuántos has pasado.',
            },
            { at: 'start', label: 'El botón Empezar, o Continuar, del propio proyecto.' },
            {
              at: 'about',
              label: 'Su página: qué es, qué necesitas y el video para familias y docentes.',
            },
          ]}
        />
        <ul className="doc-notes">
          <li>
            <strong>Se cuentan aparte:</strong> los niveles de un proyecto no cuentan para el curso,
            y tampoco cambian su Empezar y su Continuar. Un proyecto tiene su propia cuenta, su
            propio <strong>Empezar</strong> o <strong>Continuar</strong> y su propio{' '}
            <strong>
              <Icon name="medal" /> Certificado
            </strong>
            .
          </li>
          <li>
            <strong>Su página:</strong> <strong>Sobre este proyecto</strong> dice cómo funciona en
            la vida real, qué vas a programar y qué necesitas (no hace falta un robot para empezar:
            todos los niveles se ejecutan en 3D), y tiene una parte para familias y docentes.
          </li>
          <li>
            <strong>El video:</strong> la parte para familias y docentes, en la página del proyecto
            y debajo de cada uno de sus niveles, tiene un enlace al video en el canal de YouTube de
            MatPilot. Se abre en una pestaña nueva, fuera de MatPilot; el canal está hecho para
            adolescentes y personas adultas. Nada se reproduce dentro de MatPilot. Hasta que salga
            el video, el enlace está en gris y dice <strong>El video viene pronto</strong>; sin
            internet dice <strong>Necesita internet</strong>.
          </li>
          <li>
            <strong>El robot real:</strong> el último nivel de un proyecto es una guía para el robot
            real. En los proyectos 1 y 2, la mejor ganancia para el robot real no es la de la
            pantalla: prueba varias. En el proyecto 3, mide por cuánto se equivoca tu propio robot
            después de 1 metro y luego corrígelo con una línea de cinta. En el proyecto 4, arma un
            pasillo con cinta y cajas, y mira dónde deja tu robot el estante con su código en el
            piso y sin él. En el proyecto 5, tú haces de robot B: una tarjeta de papel roja debajo
            del sensor de color de tu robot significa “el robot B está cruzando”, y una verde que
            deslizas encima significa “clear”. En el proyecto 6, pega con cinta un marcador en la
            parte de atrás del robot y deja que dibuje por dónde ha pasado, una vez al azar y otra
            vez fila por fila. En el proyecto 7, arma la habitación con papel, mide con un
            cronómetro cuánto tardan las tareas en tres órdenes distintos y mira cuál funciona más
            veces.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="own-title">
        <h2 id="own-title">Crea tu propio nivel</h2>
        <p>
          Crea un problema para que lo resuelva una amiga o un amigo, y compártelo. En la parte de
          arriba de la página Aprender, presiona{' '}
          <strong>
            <Icon name="plus" /> Crear un nivel
          </strong>
          . Los niveles que creaste o abriste están al final de la página, debajo de{' '}
          <strong>Tus niveles</strong>; el enlace que está junto al botón lleva ahí. O empieza desde
          un nivel del curso: ábrelo y presiona{' '}
          <strong>
            <Icon name="pencil" /> Haz tu propia versión de este nivel
          </strong>
          , que copia su tapete (todas sus versiones), sus metas, sus bloques y sus textos para que
          los cambies.
        </p>
        <Shot
          name="learn-maker"
          alt="El editor de niveles: arriba, dos versiones del tapete; un tapete con el robot, un edificio, una línea negra, un paquete, una jardinera y la Casa verde, que está elegida, con su nombre, su color y sus números al lado."
          marks={[
            {
              at: 'versions',
              label: 'Las versiones del tapete. Un programa debe pasarlas todas.',
            },
            {
              at: 'add',
              label: 'Agrega una zona de color, una línea negra, un paquete o un edificio.',
            },
            {
              at: 'piece',
              label:
                'Presiona una pieza para elegirla y arrástrala. Arrastra la esquina de una zona para cambiar su tamaño, los puntos de una línea para doblarla, y el círculo pequeño que está frente al robot para hacerlo girar.',
            },
            {
              at: 'tabs',
              label: 'Las piezas del tapete, las metas, los bloques que da el nivel y sus textos.',
            },
            { at: 'fields', label: 'Los números de la pieza elegida, en milímetros.' },
            { at: 'try', label: 'Juega tú el nivel, para demostrar que se puede hacer.' },
          ]}
        />

        <ol className="doc-numbered">
          <li>
            <strong>Tapete:</strong> agrega zonas, líneas, paquetes y edificios, y pon el robot
            donde empieza. Las piezas se mueven en pasos de 10 mm; las flechas del teclado también
            mueven la pieza elegida. Todos los números se pueden escribir, en milímetros desde la
            esquina inferior izquierda del tapete, y el tapete puede tener cualquier tamaño, desde
            300 mm hasta el de una mesa de WRO. Un paquete pequeño (32 mm) es uno que la pinza puede
            llevar; uno grande (60 mm) es para empujar. Ponle a una zona el nombre “Casa …”,
            “Jardinera”, “Parque” o “Cuadra”, y la vista en 3D pone ahí una casita, flores, árboles
            o un edificio. Una zona puede quedar <strong>sin dibujar en el tapete</strong>: es un
            lugar que una meta revisa, por ejemplo justo antes de una línea, y se muestra con una
            línea punteada.
          </li>
          <li>
            <strong>+ Otra versión del tapete</strong> copia el tapete que ves, para que lo cambies:
            mueve una tarjeta, una línea o un edificio. Un programa debe pasar todas las versiones,
            así que tiene que mirar, no adivinar. Un nivel puede tener hasta 4 versiones. Cada una
            tiene su propio nombre, su propio inicio del robot y sus propias metas, y se elige en la
            fila que está sobre el tapete. El tamaño, la cuadrícula y las paredes del tapete son
            iguales en todas.
          </li>
          <li>
            <strong>Metas:</strong> lo que una prueba debe cumplir para pasar: detenerse en una
            zona, no pisar una, pasar por una, llevar un paquete hasta una (o que quede por completo
            dentro de ella, o fuera de ella), dejar un paquete donde está, llevar un paquete con la
            pinza, no chocar nunca con nada, terminar mirando hacia un lado, o usar un tipo de
            bloque. Una meta también puede tener <strong>Puntos</strong>, para una hoja de
            puntuación como la que tienen las mesas de competencia: los de una tarea, los de un
            extra (siempre cuentan) o los de estacionarse (solo después de que una tarea ganó
            puntos). Entonces el resultado muestra el puntaje.
          </li>
          <li>
            <strong>Bloques:</strong> los bloques que da el nivel. Con menos bloques, es más
            difícil.
          </li>
          <li>
            <strong>Textos:</strong> su título y su tipo (Ármalo, Corrige el error, Reto, Predice o
            Con el robot real), la historia, la meta en una oración, hasta tres pistas, el límite de
            tiempo y, si quieres, quién lo hizo.
          </li>
          <li>
            <strong>Tus propios bloques:</strong> márcalos en la pestaña Bloques y ponles nombre
            (por ejemplo, go_round). Cada nombre le da al nivel un bloque que lo ejecuta, y un
            bloque “definir” vacío. Llénalo en ▶ Probar, o déjalo para que lo llenen quienes juegan,
            y guárdalo con <strong>Usar estos bloques como programa inicial</strong>.
          </li>
          <li>
            <strong>El control de Xbox:</strong> marca sus bloques en la pestaña Bloques, y el nivel
            se maneja con una grabación, como los niveles de la unidad 8. En ▶ Probar, conecta un
            control de Xbox a la computadora, presiona{' '}
            <strong>
              <Icon name="controller" /> Grabar mi propio recorrido
            </strong>
            , maneja y presiona <strong>Usar esta grabación en el nivel</strong>. Entonces, los
            programas de todas las personas que lo juegan se manejan con tu recorrido.
          </li>
          <li>
            <strong>Con el robot real:</strong> una guía, como las de la unidad 0. Escribe hasta 12
            pasos, cada uno con un enlace a una de las páginas de MatPilot si quieres. No tiene
            tapete, metas ni bloques: quienes juegan la pasan al marcar todos los pasos.
          </li>
          <li>
            <strong>Predice:</strong> quienes juegan reciben un programa y dicen dónde se va a
            detener el robot antes de ejecutarlo. Haz el programa en ▶ Probar y presiona{' '}
            <strong>Usar estos bloques como programa inicial</strong>. Luego, en la pestaña Metas,
            escribe la pregunta, marca de 2 a 4 zonas para elegir y elige la respuesta correcta. La
            respuesta también es una meta: el robot debe detenerse en ella.
          </li>
          <li>
            <strong>▶ Probar</strong> abre el nivel para jugarlo. Pásalo para demostrar que se puede
            hacer: la cantidad de bloques con la que lo pasas es la que da tres estrellas, y si lo
            pasas con menos bloques, baja. Si cambias el tapete, las metas, los bloques o el tiempo,
            hay que probarlo otra vez. Para un nivel de tipo Corrige el error, haz aquí el programa
            con su error y presiona <strong>Usar estos bloques como programa inicial</strong>.
          </li>
          <li>
            <strong>Guardar…</strong> guarda el nivel como archivo en esta computadora (
            <code>.matpilot-level.json</code>), o en la carpeta de GitHub de tu equipo, junto a tus
            programas (mira <Link href="/docs/grown-ups#github-title">Para los adultos</Link> para
            configurar GitHub). En la página Aprender, <strong>Abrir un nivel…</strong> abre uno
            desde un archivo o desde GitHub, para jugarlo o para cambiarlo. Un nivel que hizo otra
            persona se puede cambiar: primero presiona <strong>Hacer una copia</strong>, para dejar
            el suyo como está.
          </li>
        </ol>
        <p>
          <strong>Compartir</strong> le envía a una amiga o a un amigo un nivel que tú ya pasaste:
          como código QR para escanear, o como enlace. Esa persona ve el tapete y la meta, presiona{' '}
          <strong>Jugarlo</strong> y lo tiene en su propio navegador. El nivel está en el enlace
          mismo, y tu solución también, empaquetados de modo que nadie los lea con solo mirar; no se
          sube nada. Cualquier persona con el enlace puede jugarlo, y los cambios que haces después
          necesitan un enlace nuevo.
        </p>
        <p>
          Si la computadora de esa persona no tiene cámara, puede usar el enlace. Antes de abrir
          uno, desde un mensaje o una cámara, mira cómo empieza: uno verdadero empieza con{' '}
          <strong>https://matpilot.org/</strong>, con la última / incluida, y para jugar un nivel
          nunca se pide una contraseña. Si el comienzo es diferente, o no sabes quién lo envió,
          pregúntale a una persona adulta.
        </p>
        <p>
          Los niveles que creas se quedan en este navegador, hasta 50, a medida que los haces. Un
          archivo que abres se revisa primero: un nivel que no está completo, o que ofrece un bloque
          que MatPilot no conoce, no se abre. Cuando el archivo dice que quien hizo el nivel lo
          resolvió, MatPilot ejecuta el programa de esa persona en todas las versiones del tapete
          antes de creerlo; si el programa no pasa, el nivel se abre como todavía sin resolver. Un
          nombre en <strong>Hecho por</strong> va con el archivo, así que deja vacío ese campo si no
          quieres mostrar un nombre.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="robot-title">
        <h2 id="robot-title">El robot</h2>
        <p>
          Los niveles usan el robot con pinza de ejemplo de MatPilot: dos motores grandes con ruedas
          de 56 mm (la rueda izquierda en el puerto B, la derecha en el A), un motor mediano para la
          pinza en el E, y dos sensores de color que miran hacia abajo, en el D (el izquierdo) y en
          el C (el derecho). Puedes armarlo con su guía de construcción: imprime{' '}
          <a href="/vendor/learn/claw-bot-build-guide.pdf" target="_blank" rel="noopener">
            claw-bot-build-guide.pdf
          </a>{' '}
          y síguela paso a paso (el nivel 0-2 también tiene un enlace a ella). Su modelo LEGO®,{' '}
          <code>claw-bot.ldr</code>, se abre en BrickLink Studio para verlo en 3D (mira{' '}
          <Link href="/docs/robots">Robots</Link>). El programa de un nivel es un programa normal de
          MatPilot, así que los mismos bloques se ejecutan en el robot real desde la página Bloques.
        </p>
      </section>
      <DocsNext from="/docs/learn" />
    </BlockQuotes>
  );
}
