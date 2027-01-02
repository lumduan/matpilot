import type { Metadata } from 'next';
import { spanishPage } from '@/app/es/spanish-page';
import PrivacyDocsEs from '@/components/docs/es/privacy';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = spanishPage('/docs/privacy', {
  title: `Privacidad – Guía – ${PROJECT_NAME}`,
  description:
    'Para familias y docentes: qué guarda MatPilot en el navegador, los pocos momentos en que algo sale del dispositivo y cómo borrarlo. Sin cuentas, sin anuncios y sin rastreo.',
});

export default PrivacyDocsEs;
