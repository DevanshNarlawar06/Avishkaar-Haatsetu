"use client";

import Link from "next/link";
import { useEffect } from "react";

import { Mark, One, T } from "@/components/katha/ui";

import "./(katha)/katha.css";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="katha grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-sm flex-col items-center text-center">
        <Mark size={56} />
        <h1 className="mt-8 text-[1.9rem]"><One hi="कुछ गड़बड़ हो गई" en="Something went wrong" /></h1>
        <p className="mt-1 text-[var(--muted)]">The problem is on our side. Nothing you saved is lost.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button className="kh-btn kh-btn-primary" onClick={() => retry()}>
            <T k="फिर कोशिश करें · Try again" />
          </button>
          <Link href="/" className="kh-btn kh-btn-ghost">
            Home
          </Link>
        </div>
        {error.digest && <p className="mt-6 font-mono text-xs text-[var(--muted)]">Ref {error.digest}</p>}
      </div>
    </div>
  );
}
