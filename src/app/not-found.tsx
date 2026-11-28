import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-ink-2">The link may be old, or the page was moved.</p>
        <Link href="/" className={buttonClass("secondary", "md", "mt-5")}>Go home</Link>
      </div>
    </main>
  );
}
