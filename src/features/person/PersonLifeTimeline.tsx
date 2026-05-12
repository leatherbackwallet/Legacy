/**
 * Vertical timeline of dated milestones (birth, partnerships, family births, death).
 */
import { useMemo } from "react";
import { buildLifeTimelineEvents } from "@/lib/personLifeTimeline";
import type { ChildParentRow, CoupleRow, PersonRow } from "@/types/database";

type PersonLifeTimelineProps = {
  person: PersonRow;
  persons: PersonRow[];
  couples: CoupleRow[];
  childParents: ChildParentRow[];
};

export function PersonLifeTimeline({ person, persons, couples, childParents }: PersonLifeTimelineProps) {
  const events = useMemo(
    () => buildLifeTimelineEvents(person, persons, couples, childParents),
    [person, persons, couples, childParents],
  );

  if (events.length === 0) {
    return (
      <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-0)] p-3">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">Life timeline</h3>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          No dated milestones yet. Add birth, death, partnership dates, or birth dates on linked relatives to see a
          vertical timeline here.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-0)] p-3">
      <h3 className="text-sm font-semibold text-[var(--color-text)]">Life timeline</h3>
      <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
        From this profile and linked people (children, siblings with birth dates, partnerships with start dates).
      </p>
      <ul className="relative mt-3 space-y-0 border-l border-[var(--color-border)] pl-4">
        {events.map((e) => (
          <li key={e.id} className="relative pb-4 last:pb-0">
            <span
              className="absolute -left-[calc(0.25rem+5px)] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--color-accent)] ring-2 ring-[var(--color-surface-0)]"
              aria-hidden
            />
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
              {e.dateLabel}
            </p>
            <p className="text-sm text-[var(--color-text)]">{e.title}</p>
            {e.subtitle ? <p className="text-xs text-[var(--color-text-muted)]">{e.subtitle}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
