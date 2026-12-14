import { BRAND, COLORS } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { BrandWordmark } from "@/components/brand-wordmark";

/**
 * The HaatSetu mark: one arch and a dot. The arch is the setu (a bridge) and
 * the doorway of the village haat; the dot under it is the maker, kept at the
 * centre. Same drawing as /public/logo.svg. See /BRAND.md.
 */
export function LogoMark({
  className,
  tile = true,
  onDark = false,
}: {
  className?: string;
  /** Draw on the clay tile (app icon). Without it the bare arch is used. */
  tile?: boolean;
  onDark?: boolean;
}) {
  const arch = tile ? COLORS.paper : onDark ? COLORS.paper : COLORS.clay;
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("size-9 shrink-0", className)}>
      {tile && <rect width="48" height="48" rx="13" fill={COLORS.clay} />}
      <path d="M11 37V24a13 13 0 0 1 26 0v13" fill="none" stroke={arch} strokeWidth="4.4" strokeLinecap="round" />
      <circle cx="24" cy="30" r="4.2" fill={COLORS.haldi} />
    </svg>
  );
}

export function Wordmark({
  className,
  showTagline = false,
  onDark = false,
  size = "md",
}: {
  className?: string;
  showTagline?: boolean;
  onDark?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const mark = { sm: "size-7", md: "size-9", lg: "size-12" }[size];
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={mark} />
      <span className="flex min-w-0 flex-col">
        <BrandWordmark
          height={{ sm: 16, md: 20, lg: 28 }[size]}
          className={onDark ? "text-[#FBF7F2]" : "text-[#1D1D1F]"}
        />
        {showTagline ? (
          <span
            lang="hi"
            className={cn("mt-1 truncate text-xs leading-none", onDark ? "text-[#FBF7F2]/75" : "text-muted-foreground")}
          >
            {BRAND.taglineHi}
          </span>
        ) : null}
      </span>
    </span>
  );
}
