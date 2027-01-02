import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import DocsHomeEs from '@/components/docs/es/start';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/docs', {
  title: `Guía de ${PROJECT_NAME}`,
  description:
    'Cómo se usa MatPilot, con imágenes: los bloques, los robots, los tapetes y cómo preparar un hub.',
});

export default DocsHomeEs;
