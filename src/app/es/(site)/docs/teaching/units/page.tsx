import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import UnitsDocsEs from '@/components/docs/es/units';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/docs/teaching/units', {
  title: `Unidad por unidad – Guía – ${PROJECT_NAME}`,
  description:
    'Una hoja para imprimir por cada unidad de un curso gratis de programación de robots: dos minutos sin computadora, qué preguntar a los niños y qué es fácil hacer mal. En español, inglés y tailandés.',
});

export default UnitsDocsEs;
