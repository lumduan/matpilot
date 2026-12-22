import { useWords } from '@/hooks/useLocale';
import type { SimResult } from '@/lib/sim/runner';

/** Says when a program printed, or its hub showed, more than a run keeps (lib/sim/output.ts). */
export function OutputCut({ results }: { results: readonly (SimResult | null)[] }) {
  const words = useWords();
  if (!results.some((result) => result?.outputCut)) return null;
  return (
    <p className="notice notice-warn" role="status" data-testid="run-output-cut">
      {words('matrun.outputCut')}
    </p>
  );
}
