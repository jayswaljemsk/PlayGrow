import { Download } from 'lucide-react';
import { useState } from 'react';
import { useFamily } from '../../app/family';
import { PushToggle } from '../../components/PushToggle';
import { Button, Card, Notice } from '../../components/ui';
import { type ResultScope, UserFacingError } from '../../data';
import { flattenSurveys, toCsv } from '../../domain/pilot';
import { FounderMessages } from '../FounderMessages';
import { PortalHeader } from './AdminApp';
import { ScopeSwitch } from './shared';

function saveFile(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Tools() {
  const { store } = useFamily();
  const [scope, setScope] = useState<ResultScope>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function exportData() {
    setBusy(true);
    setError(null);
    try {
      const { plays, surveys } = await store.pilotExport(scope);
      const date = new Date().toISOString().slice(0, 10);
      saveFile(`playgrow-${scope}-plays-${date}.csv`, toCsv(plays));
      saveFile(`playgrow-${scope}-surveys-${date}.csv`, toCsv(flattenSurveys(surveys)));
    } catch (err) {
      setError(err instanceof UserFacingError ? err.message : 'Could not export. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PortalHeader title="Tools" />
      <div className="space-y-6">
        <Card className="p-5">
          <h2 className="text-xl font-semibold">Phone alerts</h2>
          <p className="mt-1 mb-4 text-sm text-ink-3">
            Turn this on for each phone you want alerts on. Names only, never Moment Notes or survey answers;
            founders and test families are left out.
          </p>
          <PushToggle purpose="founder" />
        </Card>
        <Card className="p-5">
          <h2 className="text-xl font-semibold">Anonymous data export</h2>
          <p className="mt-1 text-sm text-ink-3">
            Only families who joined the research, with no names, emails, numbers or Moment Notes. Founders
            and test accounts are left out. The hosting plan has no automatic backups, so please download this
            every week and keep it safe.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <ScopeSwitch value={scope} onChange={setScope} />
            <Button variant="secondary" size="sm" busy={busy} onClick={exportData} className="h-11 px-4">
              <Download className="size-4" /> Export CSV
            </Button>
          </div>
          {error ? (
            <div className="mt-3">
              <Notice tone="warn">{error}</Notice>
            </div>
          ) : null}
        </Card>
        <FounderMessages />
      </div>
    </div>
  );
}
