import type { Metadata } from "next";

import { KeepAwake } from "@/components/katha/keep-awake";
import { BRAND } from "@/lib/brand";

import "./katha.css";

/* The artisan studio, the public maker page and the Craft Passport page use
   the "Mitti" language in katha.css. Fonts come from the root layout. */
export const metadata: Metadata = {
  title: { absolute: `${BRAND.nameHi} · ${BRAND.name}`, template: `%s · ${BRAND.name}` },
};

export default function KathaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="katha">
      <KeepAwake />
      {children}
    </div>
  );
}
