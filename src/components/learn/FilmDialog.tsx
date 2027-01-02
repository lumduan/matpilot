'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ButtonPicture, tonedClass } from '@/components/ButtonPicture';
import { Dialog } from '@/components/Dialog';
import { keepFile, type Kept } from '@/hooks/keepPicture';
import { useFilm, useNoFilm, type FilmRun } from '@/hooks/useFilm';
import { useWords } from '@/hooks/useLocale';
import { useLessMotion } from '@/hooks/useWatchToPass';
import type { FilmEnd } from '@/lib/film/paint';
import { FILM } from '@/lib/film/plan';

const FILE_NAME = 'matpilot-video.mp4';

/**
 * A run as a short film to keep (ADR 0062), made on this device: a child shows it to a family that
 * will never open the site. The button is there once a run is over, and grey where no film can be
 * made: a press says why.
 */
export function FilmButton({
  run,
  end,
}: {
  readonly run: FilmRun;
  /** What the film ends on, asked for at the press; `null`: not ready. */
  readonly end: () => FilmEnd | null;
}) {
  const words = useWords();
  const no = useNoFilm();
  const [told, setTold] = useState(false);
  const [open, setOpen] = useState<{ readonly run: FilmRun; readonly end: FilmEnd } | null>(null);
  const why = no && words(no === 'address' ? 'film.noAddress' : 'film.noBrowser');
  return (
    <>
      <button
        type="button"
        className={`button button-small ${tonedClass('film')}`}
        aria-disabled={no !== null}
        title={why ?? words('film.about')}
        onClick={() => {
          if (no) return setTold(true);
          const ending = end();
          if (ending) setOpen({ run, end: ending });
        }}
        data-testid="film-open"
      >
        <ButtonPicture name="filmStrip" />
        {words('film.button')}
      </button>
      {told && why && (
        <p role="status" data-testid="film-why">
          {why}
        </p>
      )}
      {open && <FilmDialog {...open} onClose={() => setOpen(null)} />}
    </>
  );
}

function FilmDialog({
  run,
  end,
  onClose,
}: {
  readonly run: FilmRun;
  readonly end: FilmEnd;
  readonly onClose: () => void;
}) {
  const words = useWords();
  const [film, setFilm] = useState<Blob | null>(null);
  const [attempt, setAttempt] = useState(0);
  return (
    <Dialog title={words('film.title')} onClose={onClose} testId="film-dialog">
      {film ? (
        <Film film={film} />
      ) : (
        <Making
          key={attempt}
          run={run}
          end={end}
          onMade={setFilm}
          onStop={onClose}
          onAgain={() => setAttempt((was) => was + 1)}
        />
      )}
    </Dialog>
  );
}

/** The film's pictures as they are made, and how far it is. */
function Making({
  run,
  end,
  onMade,
  onStop,
  onAgain,
}: {
  readonly run: FilmRun;
  readonly end: FilmEnd;
  readonly onMade: (film: Blob) => void;
  readonly onStop: () => void;
  readonly onAgain: () => void;
}) {
  const words = useWords();
  const { viewRef, viewKey, shown, share, failed } = useFilm(run, end, onMade);
  // The run's view draws at most two points to a pixel of the page: so many pixels make a film's size.
  const [size] = useState(() => {
    const ratio = Math.min(window.devicePixelRatio, 2);
    return { width: `${FILM.width / ratio}px`, height: `${FILM.height / ratio}px` };
  });
  const percent = Math.floor(share * 100);
  return (
    <div className="film" data-testid="film-making">
      <div className="film-view" style={size} aria-hidden="true">
        <canvas key={viewKey} ref={viewRef} style={size} />
      </div>
      {failed ? (
        <>
          <p className="notice notice-warn" role="alert" data-testid="film-failed">
            {words('film.failed')}
          </p>
          <button type="button" className="button film-press" onClick={onAgain}>
            {words('level.tryAgain')}
          </button>
        </>
      ) : (
        <>
          <canvas ref={shown} className="film-picture" {...FILM} aria-hidden="true" />
          <p className="film-share">
            <progress
              max={100}
              value={percent}
              aria-label={words('film.making')}
              data-testid="film-share"
            />
            <span aria-hidden="true">{percent}%</span>
          </p>
          <button
            type="button"
            className="button button-stop solid film-press"
            onClick={onStop}
            data-testid="film-stop"
          >
            <ButtonPicture name="stop" />
            {words('blocks.stop')}
          </button>
        </>
      )}
    </div>
  );
}

/** The film to look at, over and over, and to keep. */
function Film({ film }: { readonly film: Blob }) {
  const words = useWords();
  const lessMotion = useLessMotion();
  const player = useRef<HTMLVideoElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  // Stop had the focus, and is gone: what comes next has it, and a screen reader says so.
  useEffect(() => keep.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!player.current) return;
    const address = URL.createObjectURL(film);
    player.current.src = address;
    return () => URL.revokeObjectURL(address);
  }, [film]);
  const [kept, setKept] = useState<Kept | null>(null);
  const save = useCallback(async () => {
    setKept(null);
    setKept(await keepFile(FILE_NAME, film));
  }, [film]);
  // The device's own player is the last check: what does not play here is not sent to a grandmother.
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <p className="notice notice-warn" role="alert" data-testid="film-failed">
        {words('film.failed')}
      </p>
    );
  }
  return (
    <div className="film">
      <video
        ref={player}
        className="film-picture"
        {...FILM}
        controls
        loop
        muted
        playsInline
        autoPlay={!lessMotion}
        aria-label={words('film.title')}
        onError={() => setBroken(true)}
        data-testid="film-video"
        data-bytes={film.size}
      />
      <button
        type="button"
        className={`button film-press ${tonedClass('save')}`}
        ref={keep}
        onClick={() => void save()}
        data-testid="film-save"
      >
        <ButtonPicture name="save" />
        {words('film.save')}
      </button>
      <p className="film-said" role="status" data-testid="film-said">
        {kept === 'saved' && words('cert.pictureSaved')}
      </p>
    </div>
  );
}
