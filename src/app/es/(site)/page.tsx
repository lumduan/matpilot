import type { Metadata } from 'next';
import HomePage from '@/app/(site)/page';
import { spanishPage } from '@/app/es/spanish-page';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/', {
  title: `${PROJECT_NAME}: programa robots con bloques y pruébalos en 3D`,
  description:
    'Programa un robot LEGO® SPIKE Prime con bloques, pruébalo en un tapete en 3D y aprende nivel por nivel. Gratis, en tu navegador, con Pybricks en el hub. También puedes jugar sin robot.',
});

export default function SpanishHomePage() {
  return <HomePage />;
}
