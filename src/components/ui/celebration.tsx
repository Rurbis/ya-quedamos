import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import { MEMBER_COLORS } from "@/lib/members/initials";

// Ten sparks around the check, one every 36 degrees, cycling through the member colors.
const SPARKS = Array.from({ length: 10 }, (_, index) => ({
  angle: index * 36,
  color: MEMBER_COLORS[index % MEMBER_COLORS.length],
}));

type CelebrationProps = {
  title?: string;
  description?: string;
};

/**
 * The "¡Ya quedaron!" moment when a Plan is settled (DESIGN.md → Motion). CSS only and played once:
 * the check grows in, sparks in the member colors fly out and fade, then the words rise. Under
 * reduced motion the sparks are not drawn and everything only fades in.
 */
export function Celebration({
  title = "¡Ya quedaron!",
  description = "Todos están a mano en este Plan.",
}: CelebrationProps) {
  return (
    <div className="flex flex-col items-center gap-1 py-2 text-center">
      <span
        aria-hidden
        className="yq-celebrate-badge relative mb-2 flex size-16 items-center justify-center rounded-full bg-positive/12 text-positive [&>svg]:size-8"
      >
        <Check strokeWidth={2.5} />
        {SPARKS.map(({ angle, color }) => (
          <span
            key={angle}
            className="yq-spark"
            style={
              {
                "--spark-angle": `${angle}deg`,
                "--spark-color": `var(--yq-member-${color})`,
              } as CSSProperties
            }
          />
        ))}
      </span>
      <p className="yq-celebrate-text text-title text-ink">{title}</p>
      <p className="yq-celebrate-text text-body text-ink-muted [animation-delay:240ms]">
        {description}
      </p>
    </div>
  );
}
