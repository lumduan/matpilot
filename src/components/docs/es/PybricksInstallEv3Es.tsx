'use client';

// from: src/components/docs/PybricksInstallEv3.tsx 63ff2777253e

import { PYBRICKS } from '@/lib/links';
import {
  BlinkIcon,
  CableIcon,
  ComputerIcon,
  HoldButtonIcon,
  ListIcon,
  PowerOffIcon,
} from '../icons';

/**
 * ../PybricksInstallEv3.tsx in Spanish (ADR 0061). Every step and fact is cited there; the
 * installer's and the EV3's own words (menu items, “Updating…”, the device to choose) stay as they
 * show them.
 */
export function PybricksInstallEv3Es() {
  return (
    <section className="doc-section" aria-labelledby="ev3-title">
      <h2 id="ev3-title">LEGO® MINDSTORMS EV3 (próximamente)</h2>
      <p>
        MatPilot está aprendiendo a programar también el EV3: primero con un cable USB y después por
        Bluetooth. Ya puedes preparar un EV3. Igual que SPIKE Prime, necesita{' '}
        <strong>Pybricks v4</strong>, que el instalador de Pybricks pone en el EV3 mismo: no hace
        falta una tarjeta microSD. Según Pybricks, su firmware para el EV3 es más nuevo y está menos
        probado que el de SPIKE Prime.
      </p>
      <ol className="doc-steps">
        <li>
          <PowerOffIcon />
          <div>
            <strong>¿Usas ev3dev, u otro sistema en una tarjeta microSD?</strong> Apaga el EV3 con
            su botón Atrás y saca la tarjeta. Consérvala: ev3dev nunca cambia el firmware del EV3, y
            solo arranca desde la tarjeta, cuando está puesta.
          </div>
        </li>
        <li>
          <ComputerIcon />
          <div>
            <strong>Abre el instalador.</strong> En una computadora con Chrome o Edge, entra a{' '}
            <a href={PYBRICKS.app} target="_blank" rel="noopener">
              code.pybricks.com
            </a>
            , elige <strong>Install Pybricks firmware</strong> en su menú y luego{' '}
            <strong>MINDSTORMS EV3</strong>.
          </div>
        </li>
        <li>
          <HoldButtonIcon />
          <div>
            <strong>Con el EV3 apagado, mantén presionado su botón derecho</strong>, y no lo
            sueltes.
          </div>
        </li>
        <li>
          <BlinkIcon />
          <div>
            <strong>Presiona el botón central</strong> para encender el EV3. Cuando la pantalla diga
            “Updating…”, suelta los dos botones.
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>Conecta el cable USB</strong> al EV3 y a la computadora (las notas de Pybricks
            dicen que también puede estar conectado desde el principio).
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>Elige el EV3.</strong> En la ventana que abre el navegador, elige “LEGO EV3
            Firmware Update” y presiona el botón para conectar (en inglés, Connect). Espera hasta
            que el instalador diga que terminó; entonces el EV3 inicia Pybricks.
          </div>
        </li>
      </ol>
      <ul className="doc-notes">
        <li>
          En Linux, el instalador primero pide hacer un ajuste (
          <a href={PYBRICKS.linux} target="_blank" rel="noopener">
            Pybricks en Linux
          </a>
          ).
        </li>
        <li>
          La pantalla del EV3 puede mostrar qué firmware tiene. Apágalo con el botón Atrás; si
          alguna vez se congela, mantén presionados los botones Atrás y central unos segundos para
          reiniciarlo.
        </li>
        <li>
          ¿Quieres volver al firmware de LEGO? <strong>Restore LEGO® firmware</strong>, en el menú,
          funciona de la misma manera y pregunta qué versión quieres (1.09H, 1.09E o MakeCode). Para
          usar ev3dev otra vez, primero restaura el firmware de LEGO y luego vuelve a poner la
          tarjeta.
        </li>
        <li>
          Mientras MatPilot no pueda programar el EV3, Pybricks Code (
          <a href={PYBRICKS.app} target="_blank" rel="noopener">
            code.pybricks.com
          </a>
          ) sí puede.
        </li>
      </ul>
    </section>
  );
}
