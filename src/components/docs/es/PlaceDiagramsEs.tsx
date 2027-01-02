// from: src/components/docs/PlaceDiagrams.tsx 8cf6e7c172c9

import { WALL_APPROACH_MM } from '@/lib/mats/path';
import { WALL_SECONDS_DEFAULT } from '@/lib/robots/wall-program';
import {
  BetweenDiagram,
  EdgeDiagram,
  JunctionDiagram,
  LineUpDiagram,
  WallDiagram,
  type DiagramText,
} from '../PlaceDiagrams';

/**
 * ../PlaceDiagrams.tsx's drawings with their words in Spanish (ADR 0061), for the Lines and walls
 * page in Spanish (./lines-and-walls.tsx). The drawings themselves are the English page's; the
 * sensors' port letters (C, D) and the unit mm stay as they are, and a button or a choice of the
 * Path tab is named as the page shows it in Spanish.
 */

const EDGE: DiagramText = {
  caption:
    'Un sensor en un borde ve mitad línea y mitad tapete. Cuando lee más claro, el robot gira hacia la línea; cuando lee más oscuro, se aleja de ella. Así, el sensor se queda en el borde.',
  steps: [
    {
      label:
        'El robot sigue el borde izquierdo de la línea: su sensor está en el borde izquierdo, con la línea a la derecha del sensor.',
      words: (
        <>
          <strong>En su borde izquierdo</strong>: la línea está a la derecha del sensor, mirando
          hacia donde va el robot.
        </>
      ),
    },
    {
      label:
        'El robot sigue el borde derecho de la línea: su sensor está en el borde derecho, con la línea a la izquierda del sensor.',
      words: (
        <>
          <strong>En su borde derecho</strong>: al revés, la línea está a la izquierda del sensor.
        </>
      ),
    },
  ],
};

const BETWEEN: DiagramText = {
  caption:
    'El robot corrige su dirección para que los dos sensores lean lo mismo, y así la línea queda en el medio, entre ellos. Aquí, D está a la izquierda y C a la derecha, separados más o menos una vez y media el ancho de la línea.',
  steps: [
    {
      label:
        'El robot se desvió a la izquierda: el sensor C, a su derecha, está sobre la línea y lee más oscuro que D. Una flecha muestra que el robot gira a la derecha.',
      words: (
        <>
          <strong>Demasiado a la izquierda</strong>: C ve la línea y lee más oscuro que D, así que
          el robot gira a la derecha, hacia C.
        </>
      ),
    },
    {
      label:
        'El robot está en el medio: los sensores D y C ven el tapete junto a la línea y leen lo mismo. Una flecha apunta hacia adelante, en línea recta.',
      words: (
        <>
          <strong>En el medio</strong>: D y C ven el tapete junto a la línea y leen lo mismo, así
          que el robot sigue recto.
        </>
      ),
    },
    {
      label:
        'El robot se desvió a la derecha: el sensor D, a su izquierda, está sobre la línea. Una flecha muestra que el robot gira a la izquierda.',
      words: (
        <>
          <strong>Demasiado a la derecha</strong>: D ve la línea, y el robot gira a la izquierda,
          hacia D.
        </>
      ),
    },
  ],
};

const JUNCTION: DiagramText = {
  caption:
    'En un cruce donde la línea se divide: detente y luego atraviésalo. Con un solo sensor en un borde pasa lo mismo: un sensor en el borde derecho sigue una rama hacia la derecha.',
  steps: [
    {
      label:
        'Un cruce, visto de cerca: una rama sale de la línea hacia la derecha. El sensor C está sobre la rama y lee más oscuro que D, así que el robot gira a la derecha, hacia la rama.',
      words: (
        <>
          Donde una rama sale de la línea, C ve la rama, así que el robot gira hacia ella, igual que
          en una curva.
        </>
      ),
    },
    {
      label:
        'El mismo cruce, visto de más lejos. El robot entra en él siguiendo la línea, y su camino, dibujado en naranja, se curva y se va por la rama.',
      words: <>Por eso, un robot que entra en el cruce siguiendo la línea toma la rama.</>,
    },
    {
      label:
        'El mismo cruce. El robot sigue la línea hasta el cruce y se detiene ahí, lo atraviesa en línea recta y luego sigue por la línea recta, con su camino dibujado en verde.',
      words: (
        <>
          Mejor detente en el cruce (“hasta que los dos vean una línea que cruza”), atraviésalo con
          un <strong>Avanzar</strong> corto y luego vuelve a seguir la línea.
        </>
      ),
    },
  ],
};

const LINE_UP: DiagramText = {
  caption:
    'Cada rueda avanza despacio hasta la línea que ve el sensor de su lado, así que el robot termina en ángulo recto con ella. Necesita dos sensores de color que miren hacia abajo, uno a cada lado.',
  steps: [
    {
      label:
        'El robot está cerca de la línea, un poco girado a la derecha, así que su sensor izquierdo, D, está más cerca de la línea. Las dos ruedas avanzan despacio.',
      words: (
        <>
          Con el robot cerca de la línea y más o menos de frente a ella, las dos ruedas avanzan
          despacio.
        </>
      ),
    },
    {
      label:
        'El sensor D está en el borde de la línea, así que la rueda izquierda espera. La rueda derecha sigue avanzando despacio, y así el robot gira y se acerca al ángulo recto.',
      words: (
        <>
          D está en el borde de la línea, así que su rueda espera ahí. La otra sigue despacio. (Una
          rueda retrocede un poco si su sensor se pasa del borde.)
        </>
      ),
    },
    {
      label:
        'Los dos sensores están en el borde de la línea y el robot está en ángulo recto con ella.',
      words: <>Los dos sensores, en el borde: el robot está en ángulo recto con la línea.</>,
    },
  ],
};

/** Wall stops this far short of the wall, then pushes for this long (cited in the English). */
const GAP = WALL_APPROACH_MM;
const PUSH = WALL_SECONDS_DEFAULT === 1 ? 'un segundo' : `${WALL_SECONDS_DEFAULT} segundos`;

const WALL: DiagramText = {
  caption:
    'Enderezarse contra la pared: al empujar, el robot gira hasta que su parte de atrás queda bien pegada a ella. Qué tan pegada queda depende del robot: ayuda una parte de atrás plana o un parachoques.',
  steps: [
    {
      label: `El robot, un poco girado, retrocedió hacia la pared y se detuvo cuando su esquina más cercana quedó a ${GAP} milímetros de ella.`,
      words: <>Retrocede hacia la pared y se detiene a {GAP} mm de ella.</>,
    },
    {
      label:
        'Las dos ruedas empujan el robot hacia atrás. Su esquina de atrás a la derecha toca primero la pared, y el robot gira sobre esa esquina.',
      words: (
        <>
          Las dos ruedas empujan por {PUSH}. Una esquina toca primero la pared, y el robot gira
          sobre esa esquina.
        </>
      ),
    },
    {
      label:
        'La parte de atrás del robot está bien pegada a la pared. El robot mira justo hacia el lado contrario a la pared, a una distancia conocida de ella.',
      words: (
        <>
          Bien pegado a la pared: mira justo hacia el lado contrario, a una distancia conocida.
          Todos los movimientos que siguen empiezan ahí.
        </>
      ),
    },
  ],
};

export function EdgeDiagramEs() {
  return <EdgeDiagram text={EDGE} />;
}

export function BetweenDiagramEs() {
  return <BetweenDiagram text={BETWEEN} />;
}

export function JunctionDiagramEs() {
  return <JunctionDiagram text={JUNCTION} />;
}

export function LineUpDiagramEs() {
  return <LineUpDiagram text={LINE_UP} />;
}

export function WallDiagramEs() {
  return <WallDiagram text={WALL} />;
}
