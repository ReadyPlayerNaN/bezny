import {
  calendarDate,
  calendarValue,
  parseCalendarValue,
  shiftCalendarDate,
  validCalendarDate,
  DAYS_PER_WEEK,
} from "./calendar-value.js";
import type { CalendarDate } from "./calendar-value.js";

export interface DateRange {
  from: string;
  through: string;
}
export type CalendarPeriod = "day" | "week" | "month";
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const boundedDate = (date: CalendarDate) => {
  if (validCalendarDate(date)) {
    return calendarValue(date, "date");
  }
  return date.year < 1 ? "0001-01-01" : "9999-12-31";
};

/** Inclusive civil dates, independent of the host's UTC offset. */
export const calendarPeriod = (
  anchor: string,
  period: CalendarPeriod,
  weekStartsOn: WeekStart = 1
): DateRange => {
  const date = parseCalendarValue(anchor, "date");
  if (!date) {
    throw new RangeError("Expected a calendar date in YYYY-MM-DD format");
  }
  if (period === "day") {
    return { from: anchor, through: anchor };
  }
  if (period === "month") {
    const first = { ...date, day: 1 };
    const end = shiftCalendarDate(
      shiftCalendarDate(first, 1, "month"),
      -1,
      "day"
    );
    return { from: boundedDate(first), through: boundedDate(end) };
  }
  const offset =
    (calendarDate(date).getUTCDay() + DAYS_PER_WEEK - weekStartsOn) %
    DAYS_PER_WEEK;
  return {
    from: boundedDate(shiftCalendarDate(date, -offset, "day")),
    through: boundedDate(
      shiftCalendarDate(date, DAYS_PER_WEEK - 1 - offset, "day")
    ),
  };
};
