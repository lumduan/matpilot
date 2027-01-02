// from: src/app/(site)/docs/get-started/page.tsx 0d688edc8aa7

import { PageLink as Link } from '@/components/PageLink';
import { DocsNext } from '../DocsNav';
import { Shot } from '../Shot';
import { CableIcon, ComputerIcon, HubIcon } from '../icons';
import { PybricksInstallEs } from './PybricksInstallEs';
import { PybricksInstallEv3Es } from './PybricksInstallEv3Es';

/**
 * Get started (/docs/get-started) in Spanish (ADR 0061). The pages' buttons are named as they show
 * them in Spanish; the browser's device picker speaks the browser's own language, so its two
 * buttons are said by what they do, with their English words (Pair, Connect).
 */
export default function GetStartedEs() {
  return (
    <>
      <h1>Primeros pasos</h1>

      <section className="doc-section" aria-labelledby="need-title">
        <h2 id="need-title">Lo que necesitas</h2>
        <p>
          Para probarlo, nada: en la página <Link href="/learn">Aprender</Link>, un robot ejecuta
          tus bloques en un tapete en 3D. Para un robot real:
        </p>
        <ul className="doc-steps doc-steps-plain">
          <li>
            <HubIcon />
            <div>
              <strong>Un hub LEGO® SPIKE Prime</strong> con la batería cargada.
            </div>
          </li>
          <li>
            <CableIcon />
            <div>
              <strong>Su cable USB</strong> (micro-USB), solo para poner Pybricks en el hub.
            </div>
          </li>
          <li>
            <ComputerIcon />
            <div>
              <strong>Una computadora con Chrome o Edge</strong>: Windows, macOS, ChromeOS o
              Android. Firefox, Safari, los iPads y los iPhones no pueden usar Bluetooth desde una
              página web, así que no pueden conectarse a un hub.
            </div>
          </li>
        </ul>
      </section>

      <PybricksInstallEs />

      <section className="doc-section" aria-labelledby="connect-title">
        <h2 id="connect-title">Conéctate a tu hub</h2>
        <ol className="doc-numbered">
          <li>Enciende el hub con su botón central.</li>
          <li>
            Abre la página <Link href="/blocks">Bloques</Link> y presiona{' '}
            <strong>Conectar hub</strong> (arriba a la derecha).
          </li>
          <li>
            El navegador muestra los hubs cercanos que usan Pybricks. Elige el tuyo y presiona el
            botón para emparejar o conectar (en inglés, <strong>Pair</strong> o{' '}
            <strong>Connect</strong>).
          </li>
          <li>
            Ahora el botón muestra el nombre de tu hub, y la barra que está sobre los bloques
            muestra qué hay conectado en cada puerto.
          </li>
        </ol>
        <Shot
          name="blocks-page"
          alt="La página Bloques, con Conectar hub arriba a la derecha y la barra de los puertos sobre los bloques."
          marks={[
            { at: 'connect', label: 'Conectar hub: presiónalo y luego elige tu hub.' },
            {
              at: 'devices',
              label: 'Lo que hay en cada puerto, cuando el hub ya está conectado.',
            },
            { at: 'run', label: 'Ejecutar inicia tu programa en el hub.' },
          ]}
        />
      </section>

      <section className="doc-section" aria-labelledby="usb-title">
        <h2 id="usb-title">O conéctate con un cable USB</h2>
        <p>
          Con <strong>Pybricks v4.1.1 o más nuevo</strong> en el hub, también sirve un cable USB: no
          hay que emparejar nada, y los demás aparatos que haya cerca no estorban. Conecta el hub a
          la computadora con el cable, enciéndelo y presiona <strong>USB</strong>, junto a Conectar
          hub. El navegador muestra el hub; elígelo.
        </p>
        <ul className="doc-notes">
          <li>
            Las versiones anteriores de Pybricks, como la v4.0.1, y el firmware de la app de LEGO®
            solo usan el USB para cargar. Actualiza el hub con los pasos de arriba: el instalador de
            Pybricks le pone la versión más nueva de Pybricks.
          </li>
          <li>
            El botón USB aparece solo en los navegadores que pueden usarlo: Chrome y Edge en una
            computadora, y las versiones más nuevas de Chrome en Android.
          </li>
          <li>
            En Linux, tu usuario debe tener permiso para usar los puertos seriales (el grupo
            dialout).
          </li>
          <li>
            Desconectar el cable no detiene un programa: para detenerlo, presiona el botón central
            del hub.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="first-title">
        <h2 id="first-title">Tu primer programa</h2>
        <p>
          La página Bloques empieza con un programa pequeño: el motor A gira un cuarto de vuelta,
          cuatro veces. Conecta un motor al puerto A y presiona <strong>Ejecutar</strong>. Presiona{' '}
          <strong>Detener</strong> para terminarlo antes: todos los motores se detienen con él.
        </p>
        <p>
          Ahora cámbialo. Toca la <strong>A</strong> del bloque del motor para elegir otro puerto, o
          arrastra más bloques desde las categorías de la izquierda. La página{' '}
          <Link href="/docs/blocks">Bloques</Link> de la Guía muestra cada parte.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="trouble-title">
        <h2 id="trouble-title">Si el hub no está en la lista</h2>
        <ul className="doc-notes">
          <li>
            ¿El hub está encendido, y tiene Pybricks? Un hub con el firmware de la app de LEGO® no
            aparece en la lista.
          </li>
          <li>
            ¿Está conectado a otra cosa, como Pybricks Code en otra pestaña? Primero desconéctalo
            ahí.
          </li>
          <li>¿Está activado el Bluetooth en la computadora?</li>
          <li>
            La página de inicio revisa esta computadora y tu hub:{' '}
            <Link href="/#check-title">Revisa esta computadora y tu hub</Link>.
          </li>
        </ul>
      </section>

      <PybricksInstallEv3Es />
      <DocsNext from="/docs/get-started" />
    </>
  );
}
