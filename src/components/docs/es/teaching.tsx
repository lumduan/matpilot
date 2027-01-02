// from: src/app/(site)/docs/teaching/page.tsx 792e13a3f735

import { PageLink as Link } from '@/components/PageLink';
import { PAIR_PROGRAMMING } from '@/lib/links';
import { DocsNext } from '../DocsNav';
import { CoursePlan, MeetingPicture } from '../Teaching';

/**
 * Teaching (/docs/teaching) in Spanish (ADR 0061). The Learn page's buttons are named as the page
 * shows them in Spanish (docs/translation/spanish.md).
 */
export default function TeachingDocsEs() {
  return (
    <>
      <h1>Enseñar con MatPilot</h1>
      <p className="home-lead">
        Para una clase, un club o la mesa de la cocina. No necesitas saber programar: juega cada
        unidad antes que las niñas y los niños, y ya vas un paso adelante.
      </p>

      <section className="doc-section" aria-labelledby="meeting-title">
        <h2 id="meeting-title">Una sesión, en cuatro pasos</h2>
        <MeetingPicture
          watch={{
            word: 'Mirar',
            text: 'El video de la lección de la unidad, en grupo (voz en inglés, subtítulos en español). Dura unos dos minutos.',
          }}
          tryIt={{
            word: 'Probar',
            text: 'Los niveles, en parejas y con una sola pantalla: una persona indica y la otra presiona. En cada nivel cambian de lugar.',
          }}
          drive={{
            word: 'Manejar',
            text: 'El mismo programa en el robot real, en el piso.',
          }}
          tell={{
            word: 'Contar',
            text: 'Cada pareja cuenta una cosa que al principio no funcionó, y qué cambió.',
          }}
        />
        <p>
          Una unidad tiene unos diez niveles cortos. Haz una en cada sesión, o repártela en varias:
          nada está bloqueado, y <strong>Continuar</strong> lleva otra vez al lugar donde iban. ¿No
          hay robot, o hay un robot para muchas personas? Todo funciona también en la pantalla, y el
          robot pasa de una pareja a otra.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="two-title">
        <h2 id="two-title">Dos estudiantes en una computadora</h2>
        <ol className="doc-numbered">
          <li>
            En la página Aprender, alguien de la pareja presiona su propia cara, luego{' '}
            <strong>Somos dos</strong> y después la cara de la otra persona.
          </li>
          <li>
            En un nivel, las dos caras muestran quién presiona y quién indica. Cambian de lugar en
            cada nivel nuevo, y cada vez que alguien las presiona.
          </li>
          <li>
            Las estrellas de un nivel que pasan son para las dos personas, y cada una conserva su
            mejor resultado. Para ver cómo va una niña o un niño por su cuenta, deja que juegue un
            nivel sin su pareja.
          </li>
          <li>
            <strong>Solo yo</strong>, en el mismo menú, termina el juego en pareja. También termina
            al cerrar la pestaña, o después de una hora en la que nadie usa la página: así la
            siguiente clase empieza de cero.
          </li>
        </ol>
        <p>
          Quienes programan como profesión también trabajan en parejas, y lo llaman{' '}
          <em>pair programming</em> (programación en pareja). Quien presiona es{' '}
          <strong>driver</strong> (quien conduce), y quien indica es <strong>navigator</strong>{' '}
          (quien guía). Las{' '}
          <a href={PAIR_PROGRAMMING} target="_blank" rel="noopener">
            dos páginas para docentes de la Raspberry Pi Foundation
          </a>{' '}
          (en inglés) dicen por qué ayuda y en qué hay que fijarse: que cambien de lugar a menudo, y
          que nadie de la pareja lo haga todo.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="plan-title">
        <h2 id="plan-title">El curso como plan</h2>
        <p>
          Presiona una unidad para ver su hoja, que se puede imprimir: dos minutos sin computadora,
          y qué preguntar.
        </p>
        <CoursePlan
          stretches={[
            {
              title: 'Manejar',
              learns:
                'Poner movimientos en orden, y decir “otra vez” en lugar de armarlos dos veces.',
              robot: 'El robot con pinza, o cualquier robot con dos ruedas.',
            },
            {
              title: 'Mirar y decidir',
              learns: 'El robot ve un color, elige qué hacer y sigue una calle.',
              robot:
                'Dos sensores de color que miran hacia abajo. ¿Solo hay uno? Elígelo en “Mi robot real tiene”, junto a la unidad 0 en la página Aprender, y los niveles dicen qué cambiar.',
            },
            {
              title: 'Poner orden',
              learns: 'Ponerle nombre a una tarea, ponerle nombre a un número, y volver a usarlos.',
              robot: 'El mismo robot.',
            },
            {
              title: 'Hacer un trabajo completo',
              learns: 'Recoger, llevar y entregar, y lograr que salga bien todas las veces.',
              robot: 'La pinza.',
            },
            {
              title: 'Más, a tu gusto',
              learns:
                'Cada una de estas unidades es una idea nueva. Elige las que les den curiosidad.',
              robot:
                'Unidad 8: un control de Xbox. Unidad 12: un sensor de distancia atrás. Unidad 15: dos robots; en la pantalla ya hay dos.',
            },
          ]}
        />
        <p>
          ¿Quieres armar primero el robot? La{' '}
          <Link href="/docs/teaching/units#unit-build">unidad 0</Link> tiene su guía de
          construcción. A quienes tienen más años quizá les gusten los{' '}
          <Link href="/learn/projects">proyectos</Link>: unos pocos niveles cada uno, sobre cómo
          funciona algo real, como un auto que se mantiene en su carril.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="before-title">
        <h2 id="before-title">Antes de la primera sesión</h2>
        <ol className="doc-numbered">
          <li>
            En cada computadora, <Link href="/#check-title">revisa el navegador y el hub</Link>.
          </li>
          <li>
            Pon Pybricks en cada hub: <Link href="/docs/get-started">Primeros pasos</Link> muestra
            cómo.
          </li>
          <li>
            ¿El internet del salón es malo? Presiona <strong>Guardar en este dispositivo</strong> en
            casa: <Link href="/docs/grown-ups#offline-title">Sin internet</Link>. ¿Hay muchas
            computadoras? Una puede darles MatPilot a todas:{' '}
            <Link href="/docs/grown-ups#room-title">Una copia para todo el salón</Link>.
          </li>
          <li>
            ¿Varias niñas y niños comparten una computadora? Presiona el <strong>+</strong> redondo
            de la página Aprender, una vez para cada persona. Eligen una cara, y basta con un apodo.
          </li>
          <li>
            ¿Alguien confunde el rojo y el verde? El botón redondo para elegir claro u oscuro, en la
            parte de arriba de la página, tiene <strong>Nombres de los colores</strong>: los nombres
            de los colores en el tapete y en los bloques.
          </li>
          <li>Juega tú los niveles del 1-1 al 1-3.</li>
        </ol>
      </section>

      <section className="doc-section" aria-labelledby="stuck-title">
        <h2 id="stuck-title">Cuando alguien se atasca</h2>
        <p>Prueba estas cosas en orden, y no toques el mouse.</p>
        <ol className="doc-numbered">
          <li>
            <strong>Pregunta dos cosas:</strong> ¿Qué querías que hiciera? ¿Qué hizo?
          </li>
          <li>
            <strong>Paso a paso</strong>, después de un recorrido: el robot avanza bloque por
            bloque, y se ilumina el bloque que está ejecutando. Pregunta en qué bloque empieza a
            salir mal.
          </li>
          <li>
            <strong>Pista</strong>, una de las cuatro imágenes pequeñas debajo de{' '}
            <strong>¿Te atascaste?</strong>: una a la vez. La última casi da la respuesta.
          </li>
          <li>
            <strong>Mirar</strong>, la primera de ellas: el robot lo hace, y los bloques no se
            muestran.
          </li>
          <li>Deja ese nivel y pasa al siguiente. Mañana será más fácil.</li>
        </ol>
        <p>
          Un recorrido que sale mal no es un error que haya que esconder: de eso se trata la sesión.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="speeds-title">
        <h2 id="speeds-title">Quienes van rápido y quienes van despacio</h2>
        <ul className="doc-notes">
          <li>
            <strong>Rápido:</strong> los niveles extra, tres estrellas con menos bloques, o{' '}
            <strong>Crear un nivel</strong> para que alguien más lo resuelva.
          </li>
          <li>
            <strong>Despacio:</strong> pasa a la siguiente unidad sin los niveles extra. Pueden
            esperar.
          </li>
          <li>
            <strong>¿No tienen la misma edad?</strong> Deja que quien tiene menos años diga qué debe
            hacer el robot, y que quien tiene más años busque los bloques.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="after-title">
        <h2 id="after-title">Después de la sesión</h2>
        <ul className="doc-notes">
          <li>
            <strong>Respaldar</strong>, en la página Aprender, pone las estrellas y los programas de
            cada estudiante en un solo archivo. Una computadora de la escuela puede olvidar lo que
            guardó el navegador:{' '}
            <Link href="/docs/learn#learners-title">por qué, y cómo restaurarlo</Link>.
          </li>
          <li>
            Una unidad terminada tiene un <strong>Certificado</strong>, con la cara y el nombre de
            la niña o el niño, para imprimir o para enviar a casa como imagen.
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/teaching" />
    </>
  );
}
