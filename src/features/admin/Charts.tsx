import { Card } from '../../components/ui';

export interface Point {
  label: string;
  value: number;
  /** Fuller wording for the tooltip and the table, such as a whole date. */
  full?: string;
}

/** The same numbers for screen readers: a chart must never be the only way to read them. */
function DataTable({ title, rows }: { title: string; rows: Point[] }) {
  return (
    <table className="sr-only">
      <caption>{title}</caption>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.full ?? r.label}</th>
            <td>{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** One series over time or over the pilot days. Hover or tap a column for its number. */
export function Columns({ title, note, rows }: { title: string; note?: string; rows: Point[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const empty = rows.every((r) => r.value === 0);
  return (
    <Card className="p-5">
      <p className="font-semibold">{title}</p>
      {note ? <p className="text-sm text-ink-3">{note}</p> : null}
      {empty ? (
        <p className="mt-3 text-sm text-ink-3">No data yet.</p>
      ) : (
        <>
          <div className="mt-8 flex h-28 items-end gap-0.5 border-b border-line" aria-hidden>
            {rows.map((r) => (
              <div
                key={r.label}
                title={`${r.full ?? r.label}: ${r.value}`}
                className="group relative flex h-full min-w-0 flex-1 items-end"
              >
                {r.value > 0 ? (
                  <span
                    className="block w-full rounded-t bg-neel transition group-hover:brightness-125"
                    style={{ height: `${Math.max(4, (r.value / max) * 100)}%` }}
                  />
                ) : null}
                <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 rounded-lg bg-ink px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-paper group-hover:block">
                  {r.full ?? r.label}: {r.value}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-ink-3" aria-hidden>
            <span>{rows[0]?.label}</span>
            <span>{rows.at(-1)?.label}</span>
          </div>
          <DataTable title={title} rows={rows} />
        </>
      )}
    </Card>
  );
}

/** Named groups, each with its number beside the bar. */
export function Bars({
  title,
  note,
  rows,
  showShare,
}: {
  title: string;
  note?: string;
  rows: Point[];
  /** Adds each row's share of the first row, which suits a funnel. */
  showShare?: boolean;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const first = rows[0]?.value ?? 0;
  const empty = rows.every((r) => r.value === 0);
  return (
    <Card className="p-5">
      <p className="font-semibold">{title}</p>
      {note ? <p className="text-sm text-ink-3">{note}</p> : null}
      {empty ? (
        <p className="mt-3 text-sm text-ink-3">No data yet.</p>
      ) : (
        <>
          <ul className="mt-3 space-y-2" aria-hidden>
            {rows.map((r, i) => (
              <li
                key={r.label}
                title={`${r.full ?? r.label}: ${r.value}`}
                className="grid grid-cols-[8.5rem_minmax(0,1fr)_auto] items-center gap-2 text-sm"
              >
                <span className="truncate text-ink-2">{r.label.replace(/_/g, ' ')}</span>
                <span className="h-2.5 rounded-full bg-paper-2">
                  {r.value > 0 ? (
                    <span
                      className="block h-full rounded-full bg-neel"
                      style={{ width: `${(r.value / max) * 100}%` }}
                    />
                  ) : null}
                </span>
                <span className="text-right text-ink-2 tabular-nums">
                  {r.value}
                  {showShare && i > 0 && first > 0 ? (
                    <span className="ml-1 text-xs text-ink-3">{Math.round((r.value / first) * 100)}%</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          <DataTable title={title} rows={rows} />
        </>
      )}
    </Card>
  );
}
