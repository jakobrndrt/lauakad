import { format, subHours } from "date-fns";

/** Database key (yyyy-MM-dd) for a calendar day. */
export const toDayKey = (date: Date) => format(date, "yyyy-MM-dd");

/** The game night "now" belongs to: before 06:00 it is still the previous evening. */
export const currentSessionDay = () => toDayKey(subHours(new Date(), 6));

/** The game night a moment in time belongs to. */
export const sessionDayOf = (when: Date | string) => toDayKey(subHours(new Date(when), 6));
