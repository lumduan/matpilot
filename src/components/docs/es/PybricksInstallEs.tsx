'use client';

// from: src/components/docs/PybricksInstall.tsx 95ee9ea12365

import { TESTED_FIRMWARE_VERSION } from '@/lib/pybricks/baseline';
import { PYBRICKS } from '@/lib/links';
import {
  BlinkIcon,
  CableIcon,
  ComputerIcon,
  HoldButtonIcon,
  ListIcon,
  PowerOffIcon,
} from '../icons';
import { InstallClip } from '../InstallClip';

/**
 * ../PybricksInstall.tsx in Spanish (ADR 0061). The steps and their sources are cited there; the
 * installer's own words (its menu items, the device to choose) stay as the installer shows them.
 */
export function PybricksInstallEs({ headingLevel = 2 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <section className="doc-section" id="install-pybricks" aria-labelledby="install-pybricks-title">
      <Heading id="install-pybricks-title">Instala Pybricks en tu hub</Heading>
      <p>
        MatPilot se comunica con los hubs que usan <strong>Pybricks</strong>, un firmware gratuito
        creado por el equipo de Pybricks. Se instala en el hub una sola vez, con un cable USB;
        después, MatPilot se conecta por Bluetooth. El trabajo lo hace el propio instalador de
        Pybricks:
      </p>
      <InstallClip />
      <ol className="doc-steps">
        <li>
          <ComputerIcon />
          <div>
            <strong>Abre el instalador.</strong> En una computadora con Chrome o Edge, entra a{' '}
            <a href={PYBRICKS.app} target="_blank" rel="noopener">
              code.pybricks.com
            </a>{' '}
            y cierra su presentación de bienvenida. En el menú de la izquierda, debajo de Firmware,
            elige <strong>Install Pybricks firmware</strong>. ¿No ves el menú? Presiona el
            engranaje.
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>Responde a sus preguntas.</strong> Elige la imagen de tu hub (SPIKE Prime es el
            grande y amarillo, con la parte de arriba blanca), acepta las licencias y ponle un
            nombre al hub.
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>Conecta el hub.</strong> Enciéndelo y conecta el cable USB (micro-USB) a la
            computadora y al hub.
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>Instala.</strong> Debajo de Quick update, presiona{' '}
            <strong>Check for hubs</strong>, elige tu hub en la lista del navegador y presiona el
            botón para conectar (en inglés, Connect); luego presiona Install. No desconectes el
            cable hasta que el instalador diga que terminó.
          </div>
        </li>
      </ol>
      <p>
        <strong>¿El instalador no encuentra tu hub?</strong> Presiona ahí mismo{' '}
        <strong>Update manually</strong> y haz esto en su lugar:
      </p>
      <ol className="doc-steps">
        <li>
          <PowerOffIcon />
          <div>
            <strong>Prepara el hub.</strong> Desconecta su cable USB y apaga el hub: mantén
            presionado el botón redondo grande hasta que se apaguen sus luces.
          </div>
        </li>
        <li>
          <HoldButtonIcon />
          <div>
            <strong>Mantén presionado el botón de Bluetooth</strong>, el pequeño de la esquina, y no
            lo sueltes.
          </div>
        </li>
        <li>
          <CableIcon />
          <div>
            <strong>Conecta el cable USB</strong> con la otra mano.
          </div>
        </li>
        <li>
          <BlinkIcon />
          <div>
            <strong>Espera la luz.</strong> Cuando la luz de Bluetooth parpadee en rosa, verde y
            azul, suelta el botón.
          </div>
        </li>
        <li>
          <ListIcon />
          <div>
            <strong>Elige el hub.</strong> Presiona Install. En la lista del navegador, elige “LEGO
            Technic Large Hub in DFU Mode” y presiona el botón para conectar (en inglés, Connect).
            Espera hasta que el instalador diga que terminó.
          </div>
        </li>
      </ol>
      <p className="doc-actions">
        <a className="button button-primary" href={PYBRICKS.app} target="_blank" rel="noopener">
          Abrir el instalador de Pybricks
        </a>
        <a className="button" href={PYBRICKS.installGuide} target="_blank" rel="noopener">
          Guía de Pybricks, con un video
        </a>
      </p>
      <ul className="doc-notes">
        <li>
          ¿No pasa nada cuando conectas el hub? Algunos cables de celular solo sirven para cargar:
          prueba con otro cable.
        </li>
        <li>
          En Windows, la lista del navegador puede estar vacía la primera vez: la computadora
          necesita un controlador USB (driver). Los pasos están en{' '}
          <strong>Show instructions</strong>, en el instalador; hazlos con una persona adulta. En
          Linux primero hay que hacer un ajuste (
          <a href={PYBRICKS.linux} target="_blank" rel="noopener">
            Pybricks en Linux
          </a>
          ).
        </li>
        <li>
          Cuando el hub ya tiene Pybricks, su pequeña luz de Bluetooth parpadea dos veces en azul y
          luego hace una pausa, mientras espera a una computadora. ¿No se ve nada de azul? Su
          Bluetooth está apagado: presiona una vez el botón de Bluetooth.
        </li>
        <li>
          ¿Quieres volver a la app de LEGO®? En el menú del instalador está{' '}
          <strong>Restore LEGO® firmware</strong>, una línea más abajo.
        </li>
        <li>
          MatPilot está probado con Pybricks v{TESTED_FIRMWARE_VERSION}. Cuando te conectas, muestra
          la versión que tiene tu hub y te avisa si es otra.
        </li>
      </ul>
    </section>
  );
}
