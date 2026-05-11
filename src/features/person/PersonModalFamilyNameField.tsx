/**
 * Clan/house (family_name) for relationship modals: quick-pick from workspace names,
 * match the focus profile, clear, or type a new name (datalist suggestions).
 */
import { useMemo } from "react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";

function quickPickKey(value: string, profileDefault: string, names: string[]): string {
  const val = value.trim();
  const profile = profileDefault.trim();
  if (val === profile) return "__profile__";
  if (val === "") return "__none__";
  if (names.includes(val)) return val;
  return "__custom__";
}

type PersonModalFamilyNameFieldProps = {
  listId: string;
  value: string;
  onChange: (v: string) => void;
  profileDefault: string;
  workspaceNames: string[];
};

export function PersonModalFamilyNameField({
  listId,
  value,
  onChange,
  profileDefault,
  workspaceNames,
}: PersonModalFamilyNameFieldProps) {
  const profile = profileDefault.trim();
  const quick = useMemo(() => quickPickKey(value, profileDefault, workspaceNames), [value, profileDefault, workspaceNames]);

  return (
    <div className="space-y-2">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-[var(--color-text-muted)]">Family (clan / house)</span>
        <Select
          value={quick}
          onChange={(e) => {
            const next = e.target.value;
            if (next === "__custom__") return;
            if (next === "__profile__") onChange(profileDefault.trim());
            else if (next === "__none__") onChange("");
            else onChange(next);
          }}
        >
          <option value="__profile__">Same as this profile ({profile || "not set"})</option>
          {workspaceNames.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
          <option value="__none__">No clan / house</option>
          <option value="__custom__">New name (type below)</option>
        </Select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-[var(--color-text-muted)]">Refine or enter a new name</span>
        <Input
          list={listId}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Pick from suggestions or type a new clan / house"
        />
        <datalist id={listId}>
          {workspaceNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <span className="text-xs text-[var(--color-text-muted)]">
          Defaults to this profile&apos;s clan/house when you open this dialog. Not the same as legal surname.
        </span>
      </label>
    </div>
  );
}
