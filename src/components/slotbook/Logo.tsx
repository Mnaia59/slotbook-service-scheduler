import { Link } from "@tanstack/react-router";
import { CalendarCheck } from "lucide-react";

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2 font-display text-xl font-bold text-foreground">
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><CalendarCheck className="size-4" /></span>
      SlotBook
    </Link>
  );
}
