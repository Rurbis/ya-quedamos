import { Check, Clock } from "lucide-react";
import Image from "next/image";
import { initials, memberColor, type MemberColor } from "@/lib/members/initials";
import { cx } from "@/lib/cx";

const COLORS: Record<MemberColor, string> = {
  orange: "bg-member-orange text-on-member",
  green: "bg-member-green text-on-member",
  pink: "bg-member-pink text-on-member",
  blue: "bg-member-blue text-on-member",
  yellow: "bg-member-yellow text-on-member-yellow",
  purple: "bg-member-purple text-on-member",
};

const SIZES = {
  sm: { box: "size-8 text-caption", px: 32 },
  md: { box: "size-10 text-label", px: 40 },
  lg: { box: "size-14 text-heading", px: 56 },
  xl: { box: "size-24 text-display", px: 96 },
} as const;

export type AvatarMember = {
  name: string;
  /** Order in which the member joined the Plan; picks the color (DESIGN.md → Member palette). */
  colorIndex: number;
  photoUrl?: string;
  /** Invited but has not joined yet: dashed outline, no fill. */
  pending?: boolean;
};

type AvatarProps = AvatarMember & { size?: keyof typeof SIZES; className?: string };

export function Avatar({
  name,
  colorIndex,
  photoUrl,
  pending = false,
  size = "md",
  className,
}: AvatarProps) {
  const { box, px } = SIZES[size];
  const spokenName = pending ? `${name} (pendiente)` : name || "Sin nombre";

  if (photoUrl && !pending) {
    return (
      <Image
        src={photoUrl}
        alt={spokenName}
        width={px}
        height={px}
        unoptimized
        className={cx("shrink-0 rounded-full object-cover", box, className)}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={spokenName}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none",
        box,
        pending
          ? "border-2 border-dashed border-line-strong text-ink-muted"
          : COLORS[memberColor(colorIndex)],
        className,
      )}
    >
      <span aria-hidden>{initials(name)}</span>
    </span>
  );
}

type AvatarGroupProps = {
  members: readonly AvatarMember[];
  /** How many avatars to draw before "+N". */
  max?: number;
  size?: keyof typeof SIZES;
  className?: string;
};

/** Overlapping avatars for a Plan header. The ring keeps each one separate on any surface. */
export function AvatarGroup({ members, max = 4, size = "sm", className }: AvatarGroupProps) {
  const shown = members.slice(0, max);
  const hidden = members.length - shown.length;

  return (
    <ul
      aria-label={`${members.length} miembros`}
      className={cx("flex items-center -space-x-2", className)}
    >
      {shown.map((member) => (
        <li
          key={`${member.colorIndex}-${member.name}`}
          className="flex rounded-full ring-2 ring-surface"
        >
          <Avatar {...member} size={size} />
        </li>
      ))}
      {hidden > 0 ? (
        <li
          aria-label={`y ${hidden} más`}
          className={cx(
            "inline-flex items-center justify-center rounded-full bg-brand-tint font-semibold text-brand-ink ring-2 ring-surface",
            SIZES[size].box,
          )}
        >
          <span aria-hidden>+{hidden}</span>
        </li>
      ) : null}
    </ul>
  );
}

export type MemberStatus = AvatarMember & {
  /** Leave it out while the Plan has no expenses: nobody owes and nobody has settled. */
  settled?: boolean;
};

/**
 * Who is already even in the Plan: a check for those who are, a clock for those who are not. A member
 * who has just settled gets the check with a pop.
 */
export function MemberStatusList({
  members,
  max = 6,
  className,
}: Readonly<{ members: readonly MemberStatus[]; max?: number; className?: string }>) {
  const shown = members.length > max ? members.slice(0, max - 1) : members;
  const hidden = members.length - shown.length;

  return (
    <ul
      aria-label="Miembros del Plan"
      className={cx("flex flex-wrap justify-center gap-2.5", className)}
    >
      {shown.map(({ settled, ...member }) => (
        <li
          key={`${member.colorIndex}-${member.name}`}
          className={cx(
            "relative rounded-full ring-2 ring-offset-2 ring-offset-surface",
            settled ? "ring-brand" : "ring-line",
          )}
        >
          <Avatar {...member} />
          {settled === undefined ? null : (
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
          )}
        </li>
      ))}
      {hidden > 0 ? (
        <li className="flex size-10 items-center justify-center rounded-full bg-brand-tint text-label text-brand-ink">
          <span aria-hidden>+{hidden}</span>
          <span className="sr-only">y {hidden} más</span>
        </li>
      ) : null}
    </ul>
  );
}
