'use client';

import { useState } from 'react';
import { selectWhole } from '@/components/select-whole';
import { useWords } from '@/hooks/useLocale';
import { useSaid } from '@/hooks/useSaid';
import { cleanRobotName, ROBOT_NAME_MAX_LENGTH } from '@/lib/robots/profile';

/**
 * The open robot's name, kept as it is typed. What is kept is made fit for a file's name
 * (`cleanRobotName`: no space at its end, never empty), so the box shows what was typed until it is
 * left: else the space of "Claw robot" would go before its r came, and an emptied box would fill
 * itself. A box left empty has the name again that was there.
 */
export function RobotName({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const words = useWords();
  const sayIt = useSaid();
  const [typed, setTyped] = useState<string | null>(null);
  const [before, setBefore] = useState(name);
  const empty = typed !== null && cleanRobotName(typed) === '';
  return (
    <div className="robot-name">
      <input
        className="panel-name"
        value={typed ?? name}
        maxLength={ROBOT_NAME_MAX_LENGTH}
        aria-label={words('robots.name')}
        title={words('robots.kept')}
        // One press selects the name that is there, as a number's box does: typing replaces it.
        onFocus={(event) => {
          setBefore(name);
          selectWhole(event.target);
        }}
        onChange={(event) => {
          setTyped(event.target.value);
          if (cleanRobotName(event.target.value) !== '') onRename(event.target.value);
        }}
        onBlur={() => {
          if (empty) onRename(before);
          setTyped(null);
        }}
        aria-invalid={empty ? true : undefined}
        data-testid="robot-name"
      />
      {empty && <span className="field-problem">{sayIt({ key: 'robots.problem.name' })}</span>}
    </div>
  );
}
