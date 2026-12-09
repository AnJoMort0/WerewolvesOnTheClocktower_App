import type { GMGlowCategory } from "@/lib/gmEffectGlows";

/** Decorative supplement to the individually labelled status icons. No hit area or disclosure of its own. */
export function GMEffectGlow({ categories }: { categories: readonly GMGlowCategory[] }) {
  if (!categories.length) return null;
  const segment = 100 / categories.length;
  return <svg aria-hidden="true" focusable="false" data-effect-glow={categories.join(" ")}
    className="gm-effect-glow" viewBox="0 0 100 100" fill="none">
    {categories.map((category, index) => <rect key={category} className={`gm-glow-${category}`}
      x="2" y="2" width="96" height="96" rx="12" pathLength="100"
      stroke="currentColor" strokeWidth="4"
      strokeDasharray={categories.length > 1 ? `${segment - 1.5} ${100 - segment + 1.5}` : undefined}
      strokeDashoffset={-index * segment} />)}
  </svg>;
}
