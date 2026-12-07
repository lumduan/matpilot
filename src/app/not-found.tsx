import Link from 'next/link';
import { MovedPage } from '@/components/MovedPage';

/** The page for an address the site does not have; a page that moved sends the browser on. */
export default function NotFound() {
  return (
    <main className="not-found">
      <h1>This page is not here</h1>
      <MovedPage />
      <p>
        Try <Link href="/">the home page</Link>, <Link href="/learn">Learn</Link> or{' '}
        <Link href="/docs">the Docs</Link>.
      </p>
    </main>
  );
}
