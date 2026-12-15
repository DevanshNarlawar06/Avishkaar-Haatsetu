import { WORDMARK_PATH, WORDMARK_VIEWBOX } from "@/components/brand-wordmark-path";
import { BRAND } from "@/lib/brand";

/* The wordmark from the launch film. Height sets the size; colour follows
   currentColor. */
export function BrandWordmark({ height = 22, className, style }: { height?: number; className?: string; style?: React.CSSProperties }) {
  const [, , w, h] = WORDMARK_VIEWBOX.split(" ").map(Number);
  return (
    <svg
      viewBox={WORDMARK_VIEWBOX}
      role="img"
      aria-label={BRAND.name}
      className={className}
      style={{ height, width: (height * w) / h, display: "block", ...style }}
    >
      <path fill="currentColor" d={WORDMARK_PATH} />
    </svg>
  );
}
