// from: src/app/(site)/docs/privacy/page.tsx 777856346223

import { PageLink as Link } from '@/components/PageLink';
import { HOST, MATPILOT_SOURCE } from '@/lib/links';
import { PROJECT_NAME } from '@/lib/project';
import { DocsNext } from '../DocsNav';
import { PrivacyPicture } from '../PrivacyPicture';

/**
 * Privacy (/docs/privacy) in Spanish (ADR 0061). The buttons are named as the pages show them in
 * Spanish. Every sentence promises what the English one does, no more and no less.
 */
export default function PrivacyDocsEs() {
  return (
    <>
      <h1>Privacidad</h1>
      <p className="home-lead">
        Para familias y docentes: qué guarda {PROJECT_NAME}, y los pocos momentos en que algo sale
        del dispositivo.
      </p>
      <PrivacyPicture
        stays="Se queda en este navegador"
        programs="Programas"
        robots="Robots"
        mats="Tapetes"
        stars="Estrellas y niveles"
        names="Nombres de estudiantes"
        hub="El hub: por Bluetooth o cable, no por internet"
        leaves="Solo sale cuando alguien presiona"
        github={{ press: 'Guardar, Abrir', to: 'GitHub, si tu equipo lo usa' }}
        ai={{ press: 'Preguntar a la IA', to: 'La empresa de IA que eligió una persona adulta' }}
        site={{ press: 'Un enlace', to: 'Ese sitio web' }}
      />
      <ul className="doc-notes">
        <li>
          <strong>Sin cuenta.</strong> Nadie se registra, y no hay contraseña.
        </li>
        <li>
          <strong>Sin anuncios, sin herramientas de análisis, sin rastreo.</strong> {PROJECT_NAME}{' '}
          no usa cookies.
        </li>
        <li>
          <strong>Nada de tu trabajo se envía a quienes crean {PROJECT_NAME}.</strong>{' '}
          {PROJECT_NAME} no tiene un servidor donde guardarlo.
        </li>
        <li>
          <strong>A las niñas y los niños</strong> nunca se les pide la edad, el correo electrónico,
          la escuela ni una foto. Donde hay espacio para un nombre, basta con un apodo.
        </li>
      </ul>

      <section className="doc-section" aria-labelledby="kept-title">
        <h2 id="kept-title">Qué se queda en este navegador</h2>
        <ul className="doc-notes">
          <li>
            Los programas, los robots y los tapetes, con la imagen, el PDF o el modelo LEGO® a
            partir del cual se hicieron.
          </li>
          <li>
            Los últimos programas de la página <strong>Bloques</strong>, hasta que los borres en su
            ventana para abrir programas.
          </li>
          <li>
            El nombre, la cara dibujada, las estrellas y los programas de los niveles de cada
            estudiante, lo que escribió en el ayudante para pensar, y los niveles que creaste.
          </li>
          <li>Las opciones elegidas, como el idioma, y los resultados de la prueba de hardware.</li>
          <li>
            De la página <strong>Videos</strong>: solo una marca del último programa de bloques que
            se abrió, nunca qué videos viste.
          </li>
          <li>
            Solo si una persona adulta los configura: los ajustes y el token de GitHub, y la clave
            del ayudante de IA, con sus preguntas y respuestas anteriores.
          </li>
          <li>
            Solo si lo pides: una copia de {PROJECT_NAME} y de los videos de las lecciones, para
            usarlos sin internet.
          </li>
        </ul>
        <p>
          Cualquiera que use este navegador en este dispositivo puede ver lo que se guarda en él.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="leaves-title">
        <h2 id="leaves-title">Qué sale, y cuándo</h2>
        <ul className="doc-notes">
          <li>
            <strong>GitHub</strong>, cuando guardas ahí, cuando presionas <strong>Abrir</strong> con
            GitHub ya configurado, o cuando revisas sus ajustes. Lo que guardas va al repositorio de
            tu equipo y se queda en su historial, con el nombre escrito en los ajustes de GitHub. En
            un repositorio público, cualquiera puede leerlo.
          </li>
          <li>
            <strong>El ayudante de IA</strong> está desactivado hasta que una persona adulta lo
            active con su propia clave de Anthropic, OpenAI o DeepSeek. La clave va solo a esa
            empresa. Cuando una niña o un niño presiona <strong>Preguntar a la IA</strong>, el
            programa y la pregunta también van ahí, y se aplican las reglas de esa empresa.
          </li>
          <li>
            <strong>Un enlace a otro sitio web</strong>, como un video en YouTube, abre la página de
            esa empresa, que tiene sus propias reglas. Las páginas de {PROJECT_NAME} no contienen
            ningún reproductor de YouTube.
          </li>
        </ul>
        <p>Lo siguiente no envía nada por internet:</p>
        <ul className="doc-notes">
          <li>
            <strong>El Bluetooth y el cable USB</strong> van directamente de este dispositivo al
            hub.
          </li>
          <li>
            <strong>Pregunta a tu propia IA</strong> escribe un texto para copiar. Tú eliges si lo
            pegas en otra aplicación: léelo primero, porque los nombres escritos en un programa
            están en él.
          </li>
          <li>
            <strong>Compartir</strong>, en la página Bloques, escribe el programa dentro del propio
            enlace: su nombre, sus bloques y su robot. El enlace no le llega a nadie hasta que se lo
            des a alguien, y cualquiera que lo tenga puede ver el programa.
          </li>
          <li>
            <strong>Llevar mis estrellas a otro dispositivo</strong>, en el menú de cada estudiante
            en Aprender, hace lo mismo con la cara dibujada, los niveles pasados, sus estrellas y el
            último nivel que se jugó. El nombre queda fuera.
          </li>
          <li>
            <strong>El altavoz que está junto a una meta, una pista o un resultado</strong> en
            Aprender los lee en voz alta solo con una voz que, según el navegador, está en este
            dispositivo.
          </li>
          <li>
            <strong>Un archivo que guardas</strong> se queda en este dispositivo hasta que se lo des
            a alguien. Puede contener nombres: el de quien aprende, o el de quien construyó un
            modelo LEGO®.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="host-title">
        <h2 id="host-title">Abrir una página</h2>
        <p>
          Las páginas de matpilot.org vienen de {HOST.name}, una empresa que aloja sitios web. Como
          cualquier empresa de ese tipo, ve la dirección de internet (IP) del dispositivo que pide
          una página. Cuando no se puede llegar a una página, algunos navegadores, como Chrome,
          también pueden avisarle a {HOST.name} que falló. Lo que {HOST.name} hace con esto está en
          la{' '}
          <a href={HOST.privacy} target="_blank" rel="noopener">
            política de privacidad de {HOST.name}
          </a>
          .
        </p>
      </section>

      <section className="doc-section" aria-labelledby="delete-title">
        <h2 id="delete-title">Guarda una copia, o elimina lo guardado</h2>
        <ul className="doc-notes">
          <li>
            <strong>Una copia:</strong> <strong>Respaldar</strong>, en{' '}
            <Link href="/learn">Aprender</Link>, pone en un solo archivo los estudiantes, los
            niveles, los robots, los tapetes y los programas de la página Bloques y de la página
            Programa y monitor. Los ajustes no están en él, ni tu token de GitHub ni tu clave de IA.
          </li>
          <li>
            <strong>Los datos de cada estudiante:</strong> en Aprender, presiona su cara y luego{' '}
            <strong>Quitar</strong>. Funciona cuando hay dos estudiantes o más.
          </li>
          <li>
            <strong>Un robot, un tapete o un nivel que creaste:</strong> <strong>Eliminar</strong>,
            donde lo creaste.
          </li>
          <li>
            <strong>Claves y preguntas:</strong> <strong>Olvidar el token</strong> en los ajustes de
            GitHub; <strong>Olvidar las claves</strong> y <strong>Borrar la lista</strong> en el
            ayudante de IA.
          </li>
          <li>
            <strong>Todo:</strong> borra los datos de matpilot.org en los ajustes del navegador. Las
            estrellas y los programas también se van, así que primero guarda una copia.
          </li>
        </ul>
        <p>Lo que ya está en GitHub, o en una empresa de IA, no se elimina con esto.</p>
      </section>

      <section className="doc-section" aria-labelledby="questions-title">
        <h2 id="questions-title">Preguntas</h2>
        <p>
          Pregunta{' '}
          <a href={`${MATPILOT_SOURCE}/issues`} target="_blank" rel="noopener">
            en el GitHub de {PROJECT_NAME}
          </a>
          . Cualquiera puede leer lo que se escribe ahí, así que no pongas nombres ni nada privado.
          Para un problema de seguridad hay{' '}
          <a href={`${MATPILOT_SOURCE}/security/policy`} target="_blank" rel="noopener">
            un canal privado
          </a>
          .
        </p>
        <p className="muted">Último cambio: 27 de diciembre de 2026.</p>
      </section>
      <DocsNext from="/docs/privacy" />
    </>
  );
}
