'use client';

// from: src/app/(site)/docs/page.tsx 2fba719d06b0

import { PageLink as Link } from '@/components/PageLink';
import type { ReactNode } from 'react';
import { useWords } from '@/hooks/useLocale';
import { DocsNext } from '../DocsNav';
import { DOC_PAGES, pageAboutKey, pageTitleKey, type DocHref } from '../pages';
import { Shot } from '../Shot';
import {
  BlocksIcon,
  BookIcon,
  GrownUpIcon,
  HeartIcon,
  HubIcon,
  LineUpIcon,
  ListIcon,
  LockIcon,
  MatIcon,
  PeopleIcon,
  PlayIcon,
  RobotIcon,
} from '../icons';

/** Each page's picture on the cards, by its address. */
const ICONS: Readonly<Record<DocHref, ReactNode>> = {
  '/docs': null, // This page itself: no card.
  '/docs/get-started': <HubIcon />,
  '/docs/learn': <PlayIcon />,
  '/docs/blocks': <BlocksIcon />,
  '/docs/every-block': <ListIcon />,
  '/docs/robots': <RobotIcon />,
  '/docs/mats': <MatIcon />,
  '/docs/lines-and-walls': <LineUpIcon />,
  '/docs/teaching': <BookIcon />,
  '/docs/teaching/units': <PeopleIcon />,
  '/docs/grown-ups': <GrownUpIcon />,
  '/docs/privacy': <LockIcon />,
  '/docs/credits': <HeartIcon />,
};

/** The Docs' first page (/docs) in Spanish (ADR 0061). */
export default function DocsHomeEs() {
  const words = useWords();
  return (
    <>
      <h1>Guía de MatPilot</h1>
      <p className="home-lead">
        Cómo usar cada página, con imágenes. ¿Es la primera vez que usas tu hub con MatPilot?
        Empieza por <Link href="/docs/get-started">Primeros pasos</Link>.
      </p>
      <ul className="home-cards home-cards-links">
        {DOC_PAGES.slice(1).map((page) => (
          <li key={page.href}>
            {ICONS[page.href]}
            <h2>
              <Link href={page.href}>{words(pageTitleKey(page))}</Link>
            </h2>
            <p>{words(pageAboutKey(page))}</p>
          </li>
        ))}
      </ul>
      <Shot
        name="blocks-page"
        alt="La página Bloques: las categorías de bloques a la izquierda, los bloques en el centro y el Python a la derecha."
        caption="La página Bloques, donde armas tus programas."
      />
      <p>
        MatPilot habla inglés, español y tailandés: el botón de idioma, en el extremo derecho de la
        barra de arriba, cambia de uno a otro, y este navegador recuerda lo que elegiste. En un
        navegador configurado en español empieza en español sin que hagas nada, y en una computadora
        con la hora de Tailandia, en tailandés. Todo el sitio está en los tres idiomas, también esta
        Guía; solo los videos hablan en inglés o en tailandés, y los de las lecciones tienen
        subtítulos en español. Los bloques empiezan en inglés, como siempre: el botón{' '}
        <strong>En español</strong>, junto a los bloques, muestra también sus palabras en español, y
        en el sitio en tailandés hay otro que las muestra en tailandés. Un programa es el mismo
        programa en todos los idiomas.
      </p>
      <p>
        El botón redondo que está junto al altavoz, en la barra de arriba, pone MatPilot en modo
        claro u oscuro. Automático, la primera opción, sigue el ajuste claro u oscuro de tu
        computadora, tableta o celular; este navegador recuerda lo que elijas.{' '}
        <strong>Nombres de los colores</strong>, en el mismo menú, escribe los nombres de los
        colores en los tapetes de los niveles y en los bloques, para quien confunde algunos colores.
      </p>
      <DocsNext from="/docs" />
    </>
  );
}
