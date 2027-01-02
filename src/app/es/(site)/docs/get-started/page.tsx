import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import GetStartedEs from '@/components/docs/es/get-started';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/docs/get-started', {
  title: `Primeros pasos – Guía – ${PROJECT_NAME}`,
  description:
    'Qué necesitas, cómo poner Pybricks en un hub SPIKE Prime, cómo conectarlo, un primer programa y cómo preparar un LEGO MINDSTORMS EV3.',
});

export default GetStartedEs;
