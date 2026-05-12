/**
 * First/last fields plus a live list of existing workspace people matching the typed text.
 * Picking a row sets names and records an existing person id so the parent can link instead of insert.
 */
import { useEffect, useMemo } from "react";
import { Input } from "@/components/ui/Input";
import { displayNameForPerson } from "@/lib/displayName";
import type { PersonRow } from "@/types/database";

type PersonModalPersonPickProps = {
  persons: PersonRow[];
  excludedIds: string[];
  firstName: string;
  lastName: string;
  onFirstChange: (v: string) => void;
  onLastChange: (v: string) => void;
  pickedExistingId: string | null;
  onPickExisting: (p: PersonRow) => void;
  onClearPick: () => void;
  /** When false, name fields and matching list are disabled (e.g. parent slots already full). */
  disabled?: boolean;
};

export function PersonModalPersonPick({
  persons,
  excludedIds,
  firstName,
  lastName,
  onFirstChange,
  onLastChange,
  pickedExistingId,
  onPickExisting,
  onClearPick,
  disabled = false,
}: PersonModalPersonPickProps) {
  const excluded = useMemo(() => new Set(excludedIds), [excludedIds]);

  const needle = useMemo(
    () => `${firstName.trim()} ${lastName.trim()}`.trim().toLowerCase(),
    [firstName, lastName],
  );

  const matches = useMemo(() => {
    if (!needle) return [];
    return persons
      .filter((p) => {
        if (excluded.has(p.id)) return false;
        const display = displayNameForPerson(p).toLowerCase();
        const first = p.first_name.trim().toLowerCase();
        const last = p.last_name.trim().toLowerCase();
        const fl = `${first} ${last}`.trim();
        return display.includes(needle) || first.includes(needle) || last.includes(needle) || fl.includes(needle);
      })
      .slice(0, 12);
  }, [persons, excluded, needle]);

  useEffect(() => {
    if (!pickedExistingId) return;
    const p = persons.find((x) => x.id === pickedExistingId);
    if (!p) {
      onClearPick();
      return;
    }
    if (p.first_name.trim() !== firstName.trim() || p.last_name.trim() !== lastName.trim()) {
      onClearPick();
    }
  }, [pickedExistingId, persons, firstName, lastName, onClearPick]);

  return (
    <div className="space-y-2">
      <Input
        placeholder="First name"
        value={firstName}
        disabled={disabled}
        onChange={(e) => onFirstChange(e.target.value)}
      />
      <Input
        placeholder="Last name"
        value={lastName}
        disabled={disabled}
        onChange={(e) => onLastChange(e.target.value)}
      />
      {pickedExistingId ? (
        <p className="text-xs text-[var(--color-accent)]">
          Using an existing profile — save will only add the relationship, not a duplicate person.
        </p>
      ) : null}
      {needle.length > 0 && matches.length > 0 ? (
        <ul
          className="max-h-40 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-0)] text-sm"
          role="listbox"
          aria-label="Matching people"
        >
          {matches.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={disabled}
                className="focus-ring w-full px-3 py-2 text-left hover:bg-[var(--color-surface-2)] disabled:opacity-50"
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (!disabled) onPickExisting(p);
                }}
              >
                {displayNameForPerson(p)}
              </button>
            </li>
          ))}
        </ul>
      ) : needle.length > 0 && matches.length === 0 ? (
        <p className="text-xs text-[var(--color-text-muted)]">No match — a new person will be created with these names.</p>
      ) : null}
    </div>
  );
}
