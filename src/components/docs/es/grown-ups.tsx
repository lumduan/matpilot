// from: src/app/(site)/docs/grown-ups/page.tsx 81182f3dcdbb

import { PageLink as Link } from '@/components/PageLink';
import { MATPILOT_SOURCE, PYTHON_DOWNLOADS, SCHOOL_COPY } from '@/lib/links';
import { DocsNext } from '../DocsNav';
import { ProblemReport } from '../ProblemReport';
import { Shot } from '../Shot';

/**
 * For grown-ups (/docs/grown-ups) in Spanish (ADR 0061). The buttons are named as the pages show
 * them in Spanish; GitHub's, Studio's and the files' own words stay as they show them.
 */
export default function GrownUpsDocsEs() {
  return (
    <>
      <h1>Para los adultos</h1>
      <p className="home-lead">
        Para quienes preparan MatPilot: docentes, familias y quienes entrenan a un equipo.
      </p>

      <section className="doc-section" aria-labelledby="privacy-title">
        <h2 id="privacy-title">Qué envía MatPilot, y a dónde</h2>
        <p>
          MatPilot funciona por completo en el navegador. No tiene servidor ni cuentas, y guarda los
          programas, los robots y los tapetes en este navegador. Envía algo solo en dos casos, y
          solo cuando alguien lo pide:
        </p>
        <ul className="doc-notes">
          <li>
            <strong>A GitHub</strong>, cuando guardas o abres algo en el repositorio de GitHub de tu
            equipo.
          </li>
          <li>
            <strong>A la empresa de IA que elegiste</strong>, cuando una niña o un niño presiona
            Preguntar a la IA en el ayudante de IA, después de que lo activaste con tu propia clave.
          </li>
        </ul>
        <p>
          Lo que se queda en esta computadora: los programas, los robots, los tapetes, los niveles
          que creaste, el progreso en Aprender, el nombre que va en los certificados, las preguntas
          y respuestas anteriores del ayudante de IA y, si tú lo eliges, el token de GitHub y las
          claves de IA. Quienes crean MatPilot nunca reciben nada de esto. Para quitarlo, presiona{' '}
          <strong>Olvidar las claves</strong> y <strong>Borrar la lista</strong> en el ayudante de
          IA, o borra los datos de este sitio en los ajustes del navegador. Cuando desactivas el
          ayudante de IA, te pregunta si quieres conservar la clave en este navegador u olvidarla.
        </p>
        <p>
          Los nombres pueden viajar con los archivos. El nombre que das para guardar en GitHub va
          con cada cosa que guardas (mira más abajo). Un robot hecho a partir de un modelo LEGO®
          conserva el archivo del modelo, y un modelo guardado con BrickLink Studio puede llevar el
          nombre de quien lo construyó en su línea “Author”: el archivo del robot y lo que se guarda
          en GitHub también lo llevan. Un enlace de <strong>Compartir</strong>, en la página
          Bloques, contiene el programa mismo, con su nombre y el nombre de su robot (no el modelo
          LEGO): MatPilot no lo envía a ningún lado, y cualquiera a quien se lo des puede ver el
          programa.
        </p>
        <p>
          En matpilot.org, los archivos del sitio llegan por medio de Cloudflare, que, como
          cualquier empresa que aloja sitios web, ve la dirección de internet del dispositivo cuando
          se descargan las páginas. MatPilot no agrega herramientas de análisis ni de rastreo.
        </p>
        <p>
          Para mostrárselo a una familia o a una escuela:{' '}
          <Link href="/docs/privacy">Privacidad</Link> explica todo esto en una sola página, y cómo
          eliminarlo.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="adverts-title">
        <h2 id="adverts-title">Gratis y sin anuncios</h2>
        <p>
          Todo MatPilot es gratis: cada página, cada nivel y cada herramienta, sin cuenta. En este
          sitio no hay anuncios.
        </p>
        <ul className="doc-notes">
          <li>
            Todas las personas reciben lo mismo, al mismo tiempo. Nadie puede pagar para tener más
            de MatPilot, ni para recibir algo antes: todas las niñas y todos los niños deberían
            poder aprender lo mismo.
          </li>
          <li>
            Nuestros videos están en YouTube, y YouTube puede mostrar anuncios con ellos. Esos
            anuncios los elige YouTube, no MatPilot.
          </li>
          <li>Si algún día los videos ganan dinero, ese dinero se usará para hacer más videos.</li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="github-title">
        <h2 id="github-title">Guardar en GitHub el trabajo de un equipo</h2>
        <p>
          Guardar y Abrir sirven para conservar un programa, un robot, un tapete o un nivel de
          Aprender que creaste: en un archivo de esta computadora, o en un repositorio de GitHub que
          comparte todo el equipo. En la ventana de Guardar, presiona Guardar en GitHub y configura
          el repositorio una sola vez: su nombre, una carpeta, tu nombre para cada vez que guardes y
          un token.
        </p>
        <ul className="doc-notes">
          <li>
            El token viene de una cuenta de GitHub, y las cuentas de GitHub son para personas de 13
            años o más: usa la cuenta de una mamá o un papá, de quien enseña o de quien entrena al
            equipo, y dale al token acceso solo al repositorio del equipo.
          </li>
          <li>
            El nombre que das se escribe en cada programa guardado y en el historial de GitHub. En
            un repositorio público, cualquiera puede leerlo, y se queda ahí: usa solo un nombre de
            pila, un apodo o unas iniciales.
          </li>
          <li>
            El token hace falta para guardar, y para abrir desde un repositorio privado. En{' '}
            <strong>Cómo conseguir un token</strong>, los ajustes abren la página de tokens nuevos
            de GitHub con lo que MatPilot necesita ya elegido (“Contents: Read and write”); elige
            solo el repositorio de tu equipo.
          </li>
          <li>
            En una computadora compartida, quita la marca de <strong>Recordar el token</strong>: así
            se olvida cuando se cierra la página.
          </li>
          <li>
            MatPilot nunca reemplaza sin avisar un archivo más nuevo de alguien del equipo: primero
            pregunta.
          </li>
          <li>
            GitHub muestra como máximo 1000 archivos de una carpeta. Cuando la carpeta de un equipo
            tiene esa cantidad, Abrir dice que quizá falten algunos archivos: empieza una carpeta
            nueva en los ajustes, o mueve los archivos viejos a otro lugar en GitHub. No se pierde
            nada; los archivos se quedan en GitHub.
          </li>
        </ul>
        <Shot
          name="grown-ups-github"
          alt="Los ajustes de GitHub: el repositorio, la carpeta, tu nombre y el token."
          caption="GitHub para tu equipo: se configura una sola vez en esta computadora."
        />
      </section>

      <section className="doc-section" aria-labelledby="ai-title">
        <h2 id="ai-title">El ayudante de IA</h2>
        <p>
          El ayudante de IA explica un programa, o lo revisa, con palabras que una niña o un niño
          puede entender. Está desactivado hasta que una persona adulta lo active con una clave de
          API de Anthropic, OpenAI o DeepSeek.
        </p>
        <ul className="doc-notes">
          <li>
            La clave va directamente de este navegador a esa empresa. MatPilot no tiene servidor, y
            la clave nunca se pone en los archivos de programa ni en lo que se guarda en GitHub.
          </li>
          <li>Crea una clave solo para MatPilot, para poder eliminarla sin tocar las demás.</li>
          <li>
            En una computadora compartida, deja <strong>Recordar las claves</strong> sin marcar, y
            presiona <strong>Olvidar las claves</strong> al terminar: un navegador que vuelve a
            abrir pestañas cerradas puede recuperar las claves.
          </li>
          <li>Pon un límite de preguntas al día; el ayudante las cuenta en este navegador.</li>
          <li>No se envía nada hasta que una niña o un niño presione Preguntar a la IA.</li>
        </ul>
        <Shot
          name="grown-ups-ai"
          alt="Los ajustes del ayudante de IA: la empresa, el modelo, la clave y el límite de preguntas al día."
          caption="Activar el ayudante de IA: para una persona adulta, con su propia clave."
        />
      </section>

      <section className="doc-section" aria-labelledby="own-ai-title">
        <h2 id="own-ai-title">Preguntarle a tu propia IA</h2>
        <p>
          En Aprender, <strong>Pregunta a tu propia IA</strong> escribe una pregunta para copiarla
          en una aplicación de IA: sobre un nivel, sobre una prueba que no pasó, o sobre una unidad
          o un proyecto completo. MatPilot no envía nada y no se conecta con ninguna IA. Quien elige
          la aplicación y pega el texto es la niña o el niño, o tú.
        </p>
        <ul className="doc-notes">
          <li>
            El cuadro muestra todo el texto, y se puede cambiar antes de copiarlo. Contiene el
            nivel, el robot, el programa de la niña o el niño y lo que pasó en la prueba. Un nombre
            escrito en una variable o en un bloque propio también está ahí, así que léelo con ella o
            con él.
          </li>
          <li>
            Le pide a la IA que ayude como tutora: una pregunta a la vez, pistas pequeñas y nunca el
            programa terminado. La respuesta del nivel no está en el texto. Puede que una IA no
            cumpla con esto.
          </li>
          <li>
            A la niña o al niño se le pide que primero escriba lo que piensa. Ahí es donde se
            aprende.
          </li>
          <li>
            Muchas aplicaciones de IA tienen una edad mínima: revisa las reglas de la aplicación, y
            siéntate junto a las niñas y los niños más pequeños. En el texto no debe ir ningún
            nombre, ninguna escuela ni ninguna foto.
          </li>
          <li>
            Una IA se puede equivocar. El robot tiene la última palabra: prueba la idea en el nivel.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="offline-title">
        <h2 id="offline-title">Sin internet</h2>
        <p>
          MatPilot puede guardar una copia de sí mismo en una computadora, una Chromebook o una
          tableta, para funcionar donde el internet es malo: en una competencia, o en un salón de
          clases. La copia lo tiene todo: todas las páginas, el compilador, la simulación, el curso
          de Aprender y las piezas LEGO®. El botón que está en la parte de arriba de cada página
          muestra su tamaño antes de que empieces.
        </p>
        <ol className="doc-numbered">
          <li>
            Con internet, abre MatPilot en Chrome o Edge y presiona <strong>App</strong>, en la
            parte de arriba de la página, y luego <strong>Instalar MatPilot</strong>. Se abre en su
            propia ventana, como una app, y guarda su copia. Para guardar la copia sin instalar
            nada, presiona <strong>Guardar en este dispositivo</strong>.
          </li>
          <li>
            Espera hasta que el botón diga <strong>Listo sin internet</strong>.
          </li>
          <li>
            Antes de salir, haz la prueba: apaga el Wi-Fi, abre MatPilot desde su ícono, abre las
            páginas que vas a usar y conecta el hub.
          </li>
        </ol>
        <ul className="doc-notes">
          <li>
            Sin internet funciona todo, menos guardar o abrir en GitHub, el ayudante de IA y los
            videos de las lecciones de la página Aprender que no se hayan guardado con{' '}
            <strong>Guardar para ver sin internet</strong>. El Bluetooth y el cable USB no necesitan
            internet.
          </li>
          <li>
            Cuando MatPilot cambia, la copia guarda la nueva versión sin que hagas nada la próxima
            vez que haya internet, y un aviso dice{' '}
            <strong>Hay una nueva versión de MatPilot</strong>. La copia que tienes sigue
            funcionando hasta que presiones <strong>Recargar ahora</strong>, así que elige un
            momento tranquilo, no en plena competencia. Si prefieres que se actualice sin preguntar,
            elige <strong>Actualizar sin preguntar la próxima vez que se abra MatPilot</strong>, en
            Nuevas versiones, en la ventana que abre el botón.
          </li>
          <li>
            Los programas, los robots, los tapetes y el progreso en Aprender se quedan en el
            navegador como antes. Quitar la copia no los quita.
          </li>
          <li>
            La dirección debe empezar con <code>https://</code>: los navegadores no guardan copias
            de una dirección <code>http://</code>.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="room-title">
        <h2 id="room-title">Una copia para todo el salón</h2>
        <p>
          ¿Muchas computadoras, y nada de internet o una sola conexión lenta? Una computadora puede
          darles MatPilot a todas las demás por el Wi-Fi o el cable del propio salón. En las demás
          no se instala nada: abren una dirección en el navegador.
        </p>
        <ol className="doc-numbered">
          <li>
            Donde haya internet, descarga{' '}
            <a href={SCHOOL_COPY} target="_blank" rel="noopener noreferrer">
              la copia para una escuela
            </a>
            , un solo archivo zip, y descomprímelo en una computadora. Para Windows 10 u 11 elige{' '}
            <strong>matpilot-school-windows.zip</strong>: no hay que instalar nada. El otro,{' '}
            <strong>matpilot-school.zip</strong>, es para cualquier computadora con{' '}
            <a href={PYTHON_DOWNLOADS} target="_blank" rel="noopener noreferrer">
              Python
            </a>
            , que es gratis.
          </li>
          <li>
            En el salón, inícialo desde la carpeta descomprimida: haz doble clic en{' '}
            <strong>Start-MatPilot</strong> en Windows, o inicia <code>serve.py</code> con Python.
            Abre una página para la pantalla grande, con la dirección para las demás y su código QR.
          </li>
          <li>
            En cada uno de los demás dispositivos, escribe esa dirección en el navegador o escanea
            el código.
          </li>
        </ol>
        <ul className="doc-notes">
          <li>
            La primera vez, Windows puede advertir sobre un archivo de internet, y su firewall
            pregunta por Python. El README del zip dice qué presionar y qué hacer si los demás no
            pueden abrir la dirección.
          </li>
          <li>
            ¿Todos los dispositivos tienen internet? Entonces no hace falta la copia:{' '}
            <Link href="/room">la página para la pantalla grande</Link> muestra matpilot.org y su
            código QR.
          </li>
          <li>
            Tres cosas no funcionan en los demás dispositivos, porque los navegadores solo las
            permiten en direcciones <code>https://</code>: conectar un robot, instalar MatPilot y
            guardar una copia en el dispositivo. Conecta el robot a la computadora que da MatPilot a
            las demás: abre ahí Chrome o Edge en la dirección <code>http://localhost</code> que
            muestra.
          </li>
          <li>
            Lo que hace una niña o un niño se queda en el navegador de ese dispositivo, en la
            dirección donde lo hizo. Usa siempre la misma dirección (el README del zip dice cómo), o
            presiona <strong>Respaldar</strong> en la página Aprender al final y{' '}
            <strong>Restaurar</strong> en la siguiente sesión.
          </li>
          <li>
            No escribas ninguna clave ni contraseña en una página cuya dirección empieza con{' '}
            <code>http://</code>, y usa esa página solo en una red en la que confíes.
          </li>
          <li>
            Los videos de las lecciones no están en la copia: la harían diez veces más grande.
          </li>
          <li>
            ¿Solo hay unas pocas computadoras, o un robot para cada una? Deja que cada computadora
            guarde su propia copia, como se explica más arriba.
          </li>
        </ul>
      </section>

      <section className="doc-section" aria-labelledby="check-title">
        <h2 id="check-title">Revisar una computadora y un hub</h2>
        <p>
          La página de inicio revisa este navegador y se conecta a un hub para leer su nombre y su
          versión de Pybricks: <Link href="/#check-title">Revisa esta computadora y tu hub</Link>.
          La <Link href="/hardware-test">prueba de hardware</Link> hace todas las revisiones con un
          hub y crea un informe para enviarlo a quienes mantienen MatPilot.
        </p>
      </section>

      <section className="doc-section" aria-labelledby="problem-title">
        <h2 id="problem-title">Algo no funciona</h2>
        <p>
          Cuéntanos, en cualquier idioma. Responde las tres preguntas del cuadro: la página ya puso
          debajo de ellas el navegador y la computadora. Luego ponlo en GitHub, o cópialo para
          enviarlo de otra manera. MatPilot no envía nada por su cuenta.
        </p>
        <ProblemReport />
        <ul className="doc-notes">
          <li>
            En GitHub hace falta una cuenta, y{' '}
            <strong>cualquiera puede leer lo que se escribe ahí</strong>: no pongas el nombre, la
            escuela ni la foto de una niña o un niño.
          </li>
          <li>
            Una imagen de la página, o el archivo guardado del programa, muchas veces deja ver el
            problema enseguida.
          </li>
          <li>
            Para un problema de seguridad hay{' '}
            <a href={`${MATPILOT_SOURCE}/security/policy`} target="_blank" rel="noopener">
              un canal privado
            </a>
            .
          </li>
        </ul>
      </section>
      <DocsNext from="/docs/grown-ups" />
    </>
  );
}
