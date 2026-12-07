import { NOTICE_FILE } from '@/lib/links';
import { PROJECT_NAME, TRADEMARK_DISCLAIMER } from '@/lib/project';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <p>{TRADEMARK_DISCLAIMER}</p>
      <p>
        {PROJECT_NAME} is open-source software released under the MIT License. It runs in your
        browser, with no accounts, no cookies of its own and no analytics, and sends your work
        nowhere except to GitHub when you save or load there, and to the AI company an adult chose
        when you ask the AI helper. The licences of the software it uses are in{' '}
        <a href={NOTICE_FILE}>NOTICE</a>.
      </p>
    </footer>
  );
}
