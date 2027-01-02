import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import TeachingDocsEs from '@/components/docs/es/teaching';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/docs/teaching', {
  title: `Enseñar a programar robots – Guía – ${PROJECT_NAME}`,
  description:
    'Para docentes, familias y quienes guían un club: una sesión de programación de robots en cuatro pasos, el plan de todo el curso y qué hacer cuando alguien se atora. Gratis, en español, inglés y tailandés.',
});

export default TeachingDocsEs;
