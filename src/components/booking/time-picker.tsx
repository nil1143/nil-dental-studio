"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { bookAppointment, type BookingState } from "@/app/[lang]/services/[slug]/book/actions";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

export type Period = "morning" | "afternoon" | "evening";
export type Slot = { startsAt: string; label: string; period: Period };

const PERIODS: Period[] = ["morning", "afternoon", "evening"];

/*
 * The free start times of one day plus the visit summary. Choosing a time only selects it; the
 * "Book and pay" button submits locale, slug and that start instant. `children` is the day picker,
 * rendered above the times in the same column.
 */
export function TimePicker({
  locale,
  slug,
  heading,
  slots,
  initialStart,
  summary,
  dict,
  children,
}: {
  locale: Locale;
  slug: string;
  heading: string;
  slots: Slot[];
  initialStart: string | null;
  summary: { service: string; day: string; duration: string; price: string };
  dict: Dictionary["booking"];
  children: ReactNode;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<BookingState, FormData>(bookAppointment, null);
  const [chosen, setChosen] = useState<string | null>(initialStart);
  // A refreshed list may no longer hold the chosen time.
  const selected = slots.find((slot) => slot.startsAt === chosen) ?? null;

  // The choice is mirrored in the URL (no navigation), so the language switch and a reload keep it.
  function choose(startsAt: string) {
    setChosen(startsAt);
    const params = new URLSearchParams(window.location.search);
    params.set("start", startsAt);
    window.history.replaceState(null, "", `?${params}`);
  }

  // A refused time may be gone for good: reload the list so it disappears.
  useEffect(() => {
    if (state?.error) router.refresh();
  }, [state, router]);

  const rows: [string, string, boolean?][] = [
    [dict.serviceLabel, summary.service],
    [dict.dayLabel, summary.day],
    [dict.timeLabel, selected?.label ?? dict.timeNotChosen, !selected],
    [dict.durationLabel, summary.duration],
  ];

  return (
    <form action={formAction} aria-busy={pending} className="grid gap-10 lg:grid-cols-12 lg:gap-12">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="slug" value={slug} />

      <div className="grid gap-10 lg:col-span-7">
        {children}
        <fieldset className="card p-6 md:p-8">
          <legend className="float-left w-full font-display text-h3">{heading}</legend>
          {slots.length === 0 ? (
            <p className="clear-left pt-4 text-ink-muted">{dict.noTimes}</p>
          ) : (
            // The legend floats so it sits inside the card instead of on its border.
            <div className="clear-left grid gap-6 pt-6">
              {PERIODS.map((period) => {
                const group = slots.filter((slot) => slot.period === period);
                if (group.length === 0) return null;
                return (
                  <div key={period} role="group" aria-labelledby={`period-${period}`}>
                    <h3 id={`period-${period}`} className="label">
                      {dict.periods[period]}
                    </h3>
                    <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {group.map((slot) => (
                        <li key={slot.startsAt}>
                          <label className="chip tabular-nums">
                            <input
                              type="radio"
                              name="startsAt"
                              value={slot.startsAt}
                              checked={slot.startsAt === selected?.startsAt}
                              onChange={() => choose(slot.startsAt)}
                              disabled={pending}
                              className="sr-only"
                            />
                            {slot.label}
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </fieldset>
      </div>

      {/* Summary: below the times on phones, in the right column (and sticky) on desktop. */}
      <aside aria-labelledby="booking-summary" className="lg:col-span-5 lg:self-start lg:sticky lg:top-28">
        <div className="card p-7 md:p-8">
          <h2 id="booking-summary" className="label">
            {dict.summaryTitle}
          </h2>
          <dl className="mt-5 divide-y divide-line border-y border-line">
            {rows.map(([term, value, muted]) => (
              <div key={term} className="flex items-baseline justify-between gap-4 py-4">
                <dt className="text-ink-muted">{term}</dt>
                <dd className={`text-right ${muted ? "text-ink-muted" : ""}`}>{value}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="font-medium">{dict.totalLabel}</dt>
              <dd className="text-h3 font-display">{summary.price}</dd>
            </div>
          </dl>
          {state?.error && (
            <p role="alert" className="mt-5 text-small text-danger">
              {dict.errors[state.error]}
            </p>
          )}
          <button
            type="submit"
            disabled={!selected || pending}
            aria-describedby="booking-hint"
            className="btn btn-primary mt-6 w-full"
          >
            {pending ? dict.pending : dict.submit}
          </button>
          <p id="booking-hint" aria-live="polite" className="mt-4 text-small text-ink-muted">
            {selected ? dict.holdNote : dict.chooseTimeHint}
          </p>
        </div>
      </aside>
    </form>
  );
}
