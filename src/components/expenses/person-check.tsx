import type { ReactNode } from "react";
import { MemberAvatar } from "@/components/plan/plan-members";
import type { Member } from "@/lib/plans/plans";

type PersonCheckProps = {
  member: Member;
  /** "Tú" or their name. */
  name: string;
  photos: Record<string, string>;
  checked: boolean;
  onToggle: () => void;
  /** What goes at the end of the row, e.g. what they pay. */
  children?: ReactNode;
};

/** Somebody who takes part or not: the whole row turns them on and off. */
export function PersonCheck({
  member,
  name,
  photos,
  checked,
  onToggle,
  children,
}: Readonly<PersonCheckProps>) {
  return (
    <li>
      <label className="flex min-h-16.5 cursor-pointer items-center gap-3 py-2 max-xs:flex-wrap">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="size-5.5 shrink-0 cursor-pointer accent-brand"
        />
        <span aria-hidden className="flex shrink-0 max-xs:hidden">
          <MemberAvatar member={member} photos={photos} />
        </span>
        <span className="min-w-0 flex-1 text-body font-semibold wrap-anywhere text-ink">
          {name}
        </span>
        <span className="text-body text-ink-muted tabular-nums">{children}</span>
      </label>
    </li>
  );
}
