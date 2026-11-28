import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-xl font-semibold">Property not found</h1>
      <p className="mt-2 text-sm text-ink-2">It may have been deleted, or it belongs to another account.</p>
      <Link href="/properties" className={buttonClass("secondary", "md", "mt-5")}>Back to properties</Link>
    </div>
  );
}
