import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import GrownUpsDocsEs from '@/components/docs/es/grown-ups';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/docs/grown-ups', {
  title: `Para los adultos – Guía – ${PROJECT_NAME}`,
  description:
    'Para los adultos que ayudan: qué envía MatPilot y adónde, cómo guardar el trabajo de un equipo en GitHub, el ayudante de IA y su clave, cómo usar MatPilot sin internet y cómo revisar una computadora.',
});

export default GrownUpsDocsEs;
