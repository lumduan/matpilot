import type { Metadata } from 'next';
import { RoomPage } from '@/components/room/RoomPage';
import { PROJECT_NAME } from '@/lib/project';

/**
 * For the big screen in a class room: the address to type and its QR code (ADR 0057). Linked from Docs ›
 * For grown-ups and opened by a school's copy (scripts/school/serve.py), not in the top menu. Search
 * engines are asked to leave it out: it says nothing but the address it is opened at.
 */
export const metadata: Metadata = {
  title: `For the big screen – ${PROJECT_NAME}`,
  description: `The address of ${PROJECT_NAME} in large letters, and its QR code, for a class to open it.`,
  robots: { index: false },
};

export default function Room() {
  return (
    <>
      <noscript>
        <p className="notice notice-error">This page needs JavaScript to be enabled.</p>
      </noscript>
      <RoomPage />
    </>
  );
}
