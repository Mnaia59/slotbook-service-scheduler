import { Link } from "@tanstack/react-router";

export function SiteFooter() {
  return (
    <footer className="py-8 text-center text-sm text-muted-foreground">
      <span>© SlotBook</span>
      <span className="mx-2">·</span>
      <Link to="/privacy" className="hover:text-foreground hover:underline">Privacy</Link>
      <span className="mx-2">·</span>
      <Link to="/terms" className="hover:text-foreground hover:underline">Terms</Link>
    </footer>
  );
}
