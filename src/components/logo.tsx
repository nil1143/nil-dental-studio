import type { Dictionary } from "@/i18n/dictionaries";

/*
 * Brand mark + stacked wordmark. Decorative: the link around it carries the accessible name.
 * The mark is a tooth whose two roots read as a lowercase "n".
 */
export function Logo({ dict }: { dict: Dictionary["common"]["logo"] }) {
  return (
    <span aria-hidden="true" className="flex items-center gap-2.5 text-ink">
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" fill="none">
        <path
          d="M9 5.5C5.6 5.5 4 8.4 4 11.8c0 3.9 2 6.1 3.1 10.3.9 3.6 1.7 5.9 3.3 5.9 1.7 0 2.2-3.1 2.7-5.8.4-2.1 1.4-3.2 2.9-3.2s2.5 1.1 2.9 3.2c.5 2.7 1 5.8 2.7 5.8 1.6 0 2.4-2.3 3.3-5.9C26 17.9 28 15.7 28 11.8c0-3.4-1.6-6.3-5-6.3-2.9 0-4.3 1.9-7 1.9S11.9 5.5 9 5.5Z"
          className="fill-accent stroke-primary"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
      <span className="flex flex-col">
        <span className="font-medium text-h3 leading-none tracking-widest">{dict.name}</span>
        <span className="mt-1 text-[0.625rem] leading-none font-medium tracking-[0.2em] text-ink-muted uppercase">
          {dict.descriptor}
        </span>
      </span>
    </span>
  );
}
