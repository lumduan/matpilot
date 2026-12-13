import Link from 'next/link';
import { MovedPage } from '@/components/MovedPage';
import { Say } from '@/components/Say';

/** The page for an address the site does not have; a page that moved sends the browser on. */
export default function NotFound() {
  return (
    <main className="not-found">
      <h1>
        <Say k="notFound.title" />
      </h1>
      <MovedPage />
      <p>
        <Say
          k="notFound.try"
          slots={{
            home: (
              <Link href="/">
                <Say k="notFound.home" />
              </Link>
            ),
            learn: (
              <Link href="/learn">
                <Say k="nav.learn" />
              </Link>
            ),
            docs: (
              <Link href="/docs">
                <Say k="notFound.docs" />
              </Link>
            ),
          }}
        />
      </p>
    </main>
  );
}
