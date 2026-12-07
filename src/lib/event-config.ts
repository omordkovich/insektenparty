import type { DateMode } from "@/lib/date-poll";

export type EventConfig = {
  kicker: string;
  title: string;
  greeting: string;
  dateLabel: string;
  timeLabel: string;
  locationLabel: string;
  defaultArrivalTime: string;
  /** Termin-Status (see lib/date-poll.ts). */
  dateMode: DateMode;
  /** ISO date (YYYY-MM-DD) and 24h times (HH:MM), used to build the "add to
   * calendar" link - kept separate from the human-readable labels above
   * since those aren't reliably machine-parseable. Null until the owner
   * sets a date via the edit page - the calendar link is skipped until then. */
  eventDate: string | null;
  /** Last day of a multi-day event, null for a single day. */
  eventEndDate: string | null;
  eventStartTime: string | null;
  eventEndTime: string | null;
  contact: {
    name: string;
    phone: string;
    email: string;
  };
  assets: {
    logo: string;
    /** Thumbnail when the logo alone doesn't work small or on a plain
     *  background (colour designs: the logo on a coloured disc). Read it
     *  via themeBadge(). */
    badge?: string;
    // Optional: themes without decorative side/floating graphics (e.g. the
    // minimal "schwarz" theme) omit these entirely rather than pointing at
    // an empty image.
    plantsLeft?: string;
    plantsRight?: string;
    accentOne?: string;
    accentTwo?: string;
  };
};
