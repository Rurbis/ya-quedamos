import {
  BedDouble,
  Car,
  Fuel,
  HeartPulse,
  KeyRound,
  Lightbulb,
  PartyPopper,
  ReceiptText,
  ShoppingBag,
  ShoppingCart,
  Utensils,
} from "lucide-react";
import type { ReactNode } from "react";
import { CategoryIcon } from "@/components/ui/list";
import { CATEGORY_IDS, CATEGORY_NAMES, type CategoryId } from "@/lib/expenses/categories";
import type { MemberColor } from "@/lib/members/initials";

const LOOKS: Readonly<Record<CategoryId, { icon: ReactNode; color: MemberColor }>> = {
  food: { icon: <Utensils aria-hidden />, color: "orange" },
  groceries: { icon: <ShoppingCart aria-hidden />, color: "green" },
  transport: { icon: <Car aria-hidden />, color: "blue" },
  fuel: { icon: <Fuel aria-hidden />, color: "yellow" },
  lodging: { icon: <BedDouble aria-hidden />, color: "purple" },
  fun: { icon: <PartyPopper aria-hidden />, color: "pink" },
  services: { icon: <Lightbulb aria-hidden />, color: "yellow" },
  rent: { icon: <KeyRound aria-hidden />, color: "blue" },
  shopping: { icon: <ShoppingBag aria-hidden />, color: "pink" },
  health: { icon: <HeartPulse aria-hidden />, color: "green" },
  other: { icon: <ReceiptText aria-hidden />, color: "purple" },
};

/** The categories as options of a ChipGroup. */
export const CATEGORY_OPTIONS = CATEGORY_IDS.map((id) => ({
  value: id,
  label: CATEGORY_NAMES[id],
  icon: LOOKS[id].icon,
}));

/** What the money went to, in a circle of its color. Decorative: the category has a name elsewhere. */
export const ExpenseIcon = ({ category }: Readonly<{ category: CategoryId }>) => (
  <CategoryIcon {...LOOKS[category]} />
);
