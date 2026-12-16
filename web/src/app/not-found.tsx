import Link from "next/link";

import { Mark, One } from "@/components/katha/ui";

import "./(katha)/katha.css";

export default function NotFound() {
  return (
    <div className="katha relative grid min-h-dvh place-items-center overflow-hidden px-6">
      <div aria-hidden className="kh-glow-wrap pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden">
        <div className="kh-glow" />
      </div>
      <div className="relative flex max-w-sm flex-col items-center text-center">
        <Mark size={56} />
        <p className="num mt-8 text-[4rem] leading-none text-[var(--clay)]">404</p>
        <h1 className="mt-3 text-[1.9rem]"><One hi="यह पेज नहीं मिला" en="Page not found" /></h1>
        <p className="mt-1 text-[var(--muted)]">This page is not here. The link may be old or mistyped.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="kh-btn kh-btn-ghost">
            Home
          </Link>
          <Link href="/studio" className="kh-btn kh-btn-primary">
            Open the studio
          </Link>
        </div>
      </div>
    </div>
  );
}
