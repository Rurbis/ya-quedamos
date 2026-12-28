"use client";

import { Check, Clock } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { Avatar, type AvatarMember } from "./avatar";

export type MemberStatus = AvatarMember & {
  /** Leave it out while the Plan has no expenses: nobody owes and nobody has settled. */
  settled?: boolean;
  /** Opens who they are. Without it, the circle is only a picture. */
  onSelect?: () => void;
};

function StatusMark({ settled }: Readonly<{ settled: boolean }>) {
  return (
    <span
      key={settled ? "settled" : "missing"}
      className={cx(
        "absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full border-[1.5px] [&_svg]:size-3 [&_svg]:stroke-3",
        settled
          ? "yq-pop-in border-surface bg-brand text-on-brand"
          : "border-line-strong bg-surface-raised text-ink-muted",
      )}
    >
      {settled ? <Check aria-hidden /> : <Clock aria-hidden />}
      <span className="sr-only">{settled ? "ya quedó" : "le falta"}</span>
    </span>
  );
}

// 44 px for the finger around a circle of 40, without moving the others.
const REACH = "yq-press relative -m-0.5 flex rounded-full p-0.5";

/**
 * Who is already even in the Plan: a check for those who are, a clock for those who are not. A member
 * who has just settled gets the check with a pop. Those that do not fit wait behind "+N".
 */
export function MemberStatusList({
  members,
  max = 6,
  className,
}: Readonly<{ members: readonly MemberStatus[]; max?: number; className?: string }>) {
  const list = useRef<HTMLUListElement>(null);
  const [showsAll, setShowsAll] = useState(false);
  const hasOpened = useRef(false);
  const shown = showsAll || members.length <= max ? members : members.slice(0, max - 1);
  const hidden = members.length - shown.length;

  // "+N" goes away when it is pressed: the focus goes to the first one that it was hiding.
  useLayoutEffect(() => {
    if (!showsAll || hasOpened.current) return;
    hasOpened.current = true;
    const next = list.current?.children[max - 1]?.querySelector("button") ?? list.current;
    next?.focus({ preventScroll: true });
  }, [showsAll, max]);

  return (
    <ul
      ref={list}
      tabIndex={-1}
      aria-label="Miembros del Plan"
      className={cx("flex flex-wrap justify-center gap-2.5 rounded-lg", className)}
    >
      {shown.map(({ settled, onSelect, ...member }) => {
        const circle = (
          <>
            <Avatar {...member} />
            {settled === undefined ? null : <StatusMark settled={settled} />}
          </>
        );
        return (
          <li
            key={`${member.colorIndex}-${member.name}`}
            className={cx(
              "relative rounded-full ring-2 ring-offset-2 ring-offset-surface",
              settled ? "ring-brand" : "ring-line",
            )}
          >
            {onSelect ? (
              <button type="button" onClick={onSelect} className={REACH}>
                {circle}
              </button>
            ) : (
              circle
            )}
          </li>
        );
      })}
      {hidden > 0 ? (
        <li>
          <button
            type="button"
            aria-label={`+${hidden}, ver a todos`}
            onClick={() => setShowsAll(true)}
            className={REACH}
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-tint text-label text-brand-ink">
              +{hidden}
            </span>
          </button>
        </li>
      ) : null}
    </ul>
  );
}
