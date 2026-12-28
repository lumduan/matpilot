import {
  BlocksIcon,
  ChatIcon,
  CloudIcon,
  GlobeIcon,
  HubIcon,
  LockIcon,
  MatIcon,
  NameIcon,
  RobotIcon,
  StarIcon,
  TapIcon,
} from './icons';

/** What a press sends: the button's words, and who receives it. */
interface Way {
  readonly press: string;
  readonly to: string;
}

/**
 * The Privacy page's drawing: a computer with what it keeps inside, the hub it talks to, and beside
 * it the three presses that send something out. It holds no words of its own, so each language's page gives
 * its own (ADR 0029), and the drawing is the same in both.
 */
export function PrivacyPicture({
  stays,
  programs,
  robots,
  mats,
  stars,
  names,
  hub,
  leaves,
  github,
  ai,
  site,
}: {
  readonly stays: string;
  readonly programs: string;
  readonly robots: string;
  readonly mats: string;
  readonly stars: string;
  readonly names: string;
  readonly hub: string;
  readonly leaves: string;
  readonly github: Way;
  readonly ai: Way;
  readonly site: Way;
}) {
  const kept = [
    [<BlocksIcon key="i" />, programs],
    [<RobotIcon key="i" />, robots],
    [<MatIcon key="i" />, mats],
    [<StarIcon key="i" />, stars],
    [<NameIcon key="i" />, names],
  ] as const;
  const ways = [
    [<CloudIcon key="i" />, github],
    [<ChatIcon key="i" />, ai],
    [<GlobeIcon key="i" />, site],
  ] as const;
  return (
    <figure className="privacy-picture" data-testid="privacy-picture">
      <div className="privacy-computer">
        <div className="privacy-stays">
          <p className="privacy-title">
            <LockIcon /> {stays}
          </p>
          <ul>
            {kept.map(([icon, words]) => (
              <li key={words}>
                {icon} {words}
              </li>
            ))}
          </ul>
        </div>
        <p className="privacy-hub">
          <HubIcon /> {hub}
        </p>
      </div>
      <div className="privacy-leaves">
        <p className="privacy-title">
          <TapIcon /> {leaves}
        </p>
        <ul>
          {ways.map(([icon, way]) => (
            <li key={way.to}>
              <span className="privacy-press">{way.press}</span>{' '}
              <span className="privacy-arrow" aria-hidden="true">
                →
              </span>{' '}
              <span className="privacy-to">
                {icon} {way.to}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
