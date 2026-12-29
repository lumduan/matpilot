import type { Metadata } from 'next';
import Link from 'next/link';
import { KeepNotice } from '@/components/KeepNotice';
import { RefusedFile } from '@/components/RefusedFile';
import { ProgramApp } from '@/components/program/ProgramApp';
import { Say } from '@/components/Say';
import { PROJECT_NAME } from '@/lib/project';

export const metadata: Metadata = {
  title: `Program & Monitor – ${PROJECT_NAME}`,
  description:
    'Write a MicroPython program, run it on a LEGO® SPIKE Prime hub with Pybricks firmware, and watch its output as text and as a live plot.',
};

export default function ProgramPage() {
  return (
    <main className="container container-wide">
      <section className="intro">
        <p className="muted">
          <Link href="/">
            ← <Say k="nav.home" slots={{ name: PROJECT_NAME }} />
          </Link>
        </p>
        {/* The page's name, the same in every language (the home page links to it by it). */}
        <h1>
          <Say k="home.checkProgram" />
        </h1>
        <p>
          <Say k="program.intro" />
        </p>
        <p className="muted">
          <Say k="program.stopNote" />
        </p>
      </section>

      <noscript>
        <p className="notice notice-error">This page needs JavaScript to be enabled.</p>
      </noscript>

      <ProgramApp />
      {/* Says when the browser would not keep the program (ADR 0031, D2). */}
      <KeepNotice />
      <RefusedFile />
    </main>
  );
}
