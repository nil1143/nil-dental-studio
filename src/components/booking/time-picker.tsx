"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { bookAppointment, type BookingState } from "@/app/[lang]/services/[slug]/book/actions";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";

export type Slot = { startsAt: string; label: string };

// The free start times of one day. Each button submits only locale, slug and its start instant.
export function TimePicker({
  locale,
  slug,
  heading,
  slots,
  dict,
}: {
  locale: Locale;
  slug: string;
  heading: string;
  slots: Slot[];
  dict: Dictionary["booking"];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<BookingState, FormData>(bookAppointment, null);

  // A refused time may be gone for good: reload the list so it disappears.
  useEffect(() => {
    if (state?.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} aria-labelledby="booking-times" aria-busy={pending}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="slug" value={slug} />
      <h2 id="booking-times" className="text-h3">
        {heading}
      </h2>
      {state?.error && (
        <p role="alert" className="mt-4 text-small text-danger">
          {dict.errors[state.error]}
        </p>
      )}
      <p aria-live="polite" className="mt-2 text-small text-ink-muted">
        {pending ? dict.pending : ""}
      </p>
      {slots.length === 0 ? (
        <p className="mt-4 text-ink-muted">{dict.noTimes}</p>
      ) : (
        <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {slots.map((slot) => (
            <li key={slot.startsAt}>
              <button
                type="submit"
                name="startsAt"
                value={slot.startsAt}
                disabled={pending}
                aria-label={fill(dict.timeAction, { time: slot.label })}
                className="btn btn-secondary w-full px-3 tabular-nums"
              >
                {slot.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
