import type { MetadataRoute } from "next";

import { BRAND, COLORS } from "@/lib/brand";

/* Lets an artisan add the studio to her home screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name} Studio`,
    short_name: BRAND.name,
    description: BRAND.description,
    start_url: "/studio",
    scope: "/",
    display: "standalone",
    background_color: COLORS.paper,
    theme_color: COLORS.paper,
    lang: "hi",
    icons: [{ src: "/logo.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
