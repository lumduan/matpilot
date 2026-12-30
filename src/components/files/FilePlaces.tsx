import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import type { StudioPage } from '@/components/StudioNav';
import { TeamShelf } from '@/components/start/pictures';
import { StartCards } from '@/components/start/StartCards';
import { useWords } from '@/hooks/useLocale';
import type { FileKind } from '@/lib/github/files';
import { folderUrl, repositoryLabel, type RepositoryName } from '@/lib/github/repository';

/**
 * Where a file can go or come from, in the Save and Load windows of every page (the maintainer's
 * ask of 2026-12-30): this computer, and the team's GitHub. Each is a drawn card to press, like the
 * ones of a page with nothing on it yet (../start/StartCards.tsx); a card alone lies on its side.
 */
export function FilePlaces({ children }: { readonly children: ReactNode }) {
  return <StartCards className="file-places">{children}</StartCards>;
}

/** The page a kind of file belongs to: its picture stands beside the file's name. */
export const pageOfKind = (kind: FileKind): StudioPage =>
  kind.noun === 'robot' ? 'robots' : kind.noun === 'mat' ? 'mats' : 'learn';

/** The team's GitHub once it is set up: which repository and folder, and what is done there. */
export function TeamPlace({
  headingId,
  title,
  repository,
  folder,
  onRefresh,
  onChange,
  children,
}: {
  readonly headingId: string;
  readonly title: string;
  readonly repository: RepositoryName;
  readonly folder: string;
  readonly onRefresh?: () => void;
  readonly onChange: () => void;
  readonly children: ReactNode;
}) {
  const words = useWords();
  return (
    <section className="team-place" aria-labelledby={headingId}>
      <div className="team-place-head">
        <span className="team-place-picture" aria-hidden="true">
          <TeamShelf />
        </span>
        <div className="team-place-words">
          <h3 id={headingId}>{title}</h3>
          <a href={folderUrl(repository, folder)} target="_blank" rel="noreferrer">
            {repositoryLabel(repository)}
            {folder ? ` › ${folder}` : ''}
          </a>
        </div>
        <div className="team-place-buttons">
          {onRefresh && (
            <button type="button" className="button button-small" onClick={onRefresh}>
              <Icon name="restart" /> {words('files.refresh')}
            </button>
          )}
          <button type="button" className="button button-small" onClick={onChange}>
            <Icon name="pencil" /> {words('files.change')}
          </button>
        </div>
      </div>
      <div className="team-place-body">{children}</div>
    </section>
  );
}
