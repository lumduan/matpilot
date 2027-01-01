'use client';

// from: src/components/docs/BlocksBasics.tsx e5ef3a37738c

import type { ReactNode } from 'react';
import { Bw } from '../BlockQuotes';
import {
  BlocksIcon,
  CodeIcon,
  PlayIcon,
  PortsIcon,
  SaveIcon,
  StopIcon,
  TabsIcon,
  TapIcon,
  UndoIcon,
} from '../icons';

/** One thing the Blocks page does, with its picture. */
function Item({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li>
      {icon}
      <div>{children}</div>
    </li>
  );
}

/**
 * ../BlocksBasics.tsx in Spanish (ADR 0061). The Blocks page's buttons are named as the page shows
 * them in Spanish; its blocks, toolbox categories and search box as the blocks read: in English, or
 * in Spanish once translated (../BlockQuotes.tsx; ADR 0061 D5).
 */
export function BlocksBasicsEs() {
  return (
    <ul className="doc-steps doc-steps-plain">
      <Item icon={<PlayIcon />}>
        <strong>Une bloques</strong> debajo de “
        <Bw en="when the program starts">cuando empieza el programa</Bw>” y presiona{' '}
        <strong>Ejecutar</strong>.
      </Item>
      <Item icon={<TapIcon />}>
        <strong>Toca la imagen de un bloque</strong> para elegir un puerto, un giro, una velocidad o
        una imagen para las luces.
      </Item>
      <Item icon={<BlocksIcon />}>
        <strong>Encuentra los bloques por su color</strong> a la izquierda:{' '}
        <Bw en="Movement, Motors, Light, Sound, Control, Conditions (if, else y switch), Sensors">
          Movimiento, Motores, Luz, Sonido, Control, Condiciones (si, si no y según), Sensores
        </Bw>{' '}
        y más. O{' '}
        <strong>
          escribe en <Bw en="Search">Buscar</Bw>
        </strong>
        , arriba: “<Bw en="wait">esperar</Bw>” (o “sleep”), “<Bw en="turn">girar</Bw>”, “
        <Bw en="colour">color</Bw>”.
      </Item>
      <Item icon={<CodeIcon />}>
        <strong>Python</strong> muestra el código que crean tus bloques. También puedes editarlo.
      </Item>
      <Item icon={<TabsIcon />}>
        <strong>Crea tus propios bloques</strong> en <Bw en="Functions">Funciones</Bw> y guárdalos
        en pestañas (+): cada pestaña es un archivo de Python que main usa.
      </Item>
      <Item icon={<UndoIcon />}>
        <strong>Deshacer</strong> (↶) anula un cambio.
      </Item>
      <Item icon={<SaveIcon />}>
        <strong>Guardar</strong> y <strong>Abrir</strong> sirven para conservar los programas en un
        archivo o en el repositorio de GitHub de tu equipo.
      </Item>
      <Item icon={<StopIcon />}>
        <strong>Detener</strong> termina el programa, y todos los motores se detienen con él. El
        programa también se detiene si sales de la página o te desconectas. Si se pierde la conexión
        Bluetooth, el programa se sigue ejecutando en el hub: presiona el botón central del hub para
        detenerlo.
      </Item>
      <Item icon={<PortsIcon />}>
        <strong>La barra que está sobre los bloques</strong> muestra qué hay conectado en cada
        puerto mientras no se ejecuta ningún programa.
      </Item>
    </ul>
  );
}
