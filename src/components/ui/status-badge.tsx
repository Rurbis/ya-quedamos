import { CircleCheck, CircleDashed, CircleX, Clock } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type Status = "awaiting" | "confirmed" | "rejected" | "pending";

const STATUSES: Record<Status, { label: string; icon: ReactNode; className: string }> = {
  // A payment someone registered and the receiver has not confirmed yet.
  awaiting: {
    label: "Por confirmar",
    icon: <Clock aria-hidden />,
    className: "bg-brand-tint text-brand-ink",
  },
  confirmed: {
    label: "Confirmado",
    icon: <CircleCheck aria-hidden />,
    className: "bg-positive/12 text-positive",
  },
  // Whoever had to receive it says that it did not arrive. Neutral: nobody is being scolded.
  rejected: {
    label: "No confirmado",
    icon: <CircleX aria-hidden />,
    className: "bg-panel text-ink-muted",
  },
  // A member invited who has not joined, or something still to do.
  pending: {
    label: "Pendiente",
    icon: <CircleDashed aria-hidden />,
    className: "bg-warning/12 text-warning",
  },
};

/** Short state label with an icon, so the state never depends on color alone. */
export function StatusBadge({
  status,
  animate = false,
  children,
}: Readonly<{
  status: Status;
  /** Plays a short pop when the state has just changed, e.g. a payment that was just confirmed. */
  animate?: boolean;
  children?: ReactNode;
}>) {
  const { label, icon, className } = STATUSES[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-micro font-semibold whitespace-nowrap [&_svg]:size-3.5",
        animate && "yq-pop-in",
        className,
      )}
    >
      {icon}
      {children ?? label}
    </span>
  );
}
