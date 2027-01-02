import { useMemo } from "react";
import type { ReactNode } from "react";

import { Button } from "../controls/button.js";
import { calendarPeriod } from "../inputs/calendar-period.js";
import type { CalendarPeriod, WeekStart } from "../inputs/calendar-period.js";
import {
  calendarDate,
  calendarValue,
  localCalendarToday,
  parseCalendarValue,
  shiftCalendarDate,
  validCalendarDate,
  DAYS_PER_WEEK,
} from "../inputs/calendar-value.js";
import { ToggleGroup, ToggleGroupItem } from "../inputs/toggle-group.js";

import actions from "../controls/action-group.module.scss";
import styles from "./calendar-view.module.scss";

export interface CalendarEvent {
  id: string;
  date: string;
  through?: string;
  content: ReactNode | ((day: { date: string; label: string }) => ReactNode);
}
const captions = {
  day: "Day",
  month: "Month",
  next: "Next",
  period: "Calendar view",
  previous: "Previous",
  today: "Today",
  week: "Week",
};
export interface CalendarViewProps {
  date: string;
  period: CalendarPeriod;
  events: readonly CalendarEvent[];
  onNavigate: (date: string, period: CalendarPeriod) => void;
  locale?: string;
  today?: string;
  weekStartsOn?: WeekStart;
  labels?: Partial<typeof captions>;
}
const readDate = (value: string) => {
  const parsed = parseCalendarValue(value, "date");
  if (!parsed) {
    throw new RangeError("Expected a calendar date in YYYY-MM-DD format");
  }
  return parsed;
};
const calendarDays = (
  date: string,
  period: CalendarPeriod,
  weekStartsOn: WeekStart
) => {
  const range = calendarPeriod(date, period, weekStartsOn);
  const start = readDate(range.from);
  const end = readDate(range.through);
  const days = [];
  for (
    let current = start;
    calendarDate(current) <= calendarDate(end);
    current = shiftCalendarDate(current, 1, "day")
  ) {
    days.push({
      date: calendarValue(current, "date"),
      instant: calendarDate(current),
    });
  }
  return { days, end: calendarDate(end), start: calendarDate(start) };
};
const neighbor = (date: string, period: CalendarPeriod, delta: number) => {
  const anchor = readDate(date);
  const shifted =
    period === "week"
      ? shiftCalendarDate(anchor, delta * DAYS_PER_WEEK, "day")
      : shiftCalendarDate(anchor, delta, period);
  return validCalendarDate(shifted) ? calendarValue(shifted, "date") : null;
};
const periods = ["day", "week", "month"] as const;
export const CalendarView = ({
  date,
  period,
  events,
  onNavigate,
  locale,
  weekStartsOn = 1,
  today = localCalendarToday("date"),
  labels,
}: CalendarViewProps) => {
  const text = { ...captions, ...labels };
  const { days, start, end } = calendarDays(date, period, weekStartsOn);
  const previous = neighbor(date, period, -1);
  const next = neighbor(date, period, 1);
  const format = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        calendar: "gregory",
        dateStyle: "long",
        timeZone: "UTC",
      }),
    [locale]
  );
  const weekday = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        calendar: "gregory",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
        weekday: "short",
      }),
    [locale]
  );
  const offset =
    (start.getUTCDay() + DAYS_PER_WEEK - weekStartsOn) % DAYS_PER_WEEK;
  return (
    <div className={actions.stack}>
      <div className={actions.actions}>
        <ToggleGroup
          type="single"
          value={period}
          aria-label={text.period}
          className={actions.actions}
          onValueChange={(choice) => {
            const selected = periods.find((item) => item === choice);
            if (selected) {
              onNavigate(date, selected);
            }
          }}
        >
          {periods.map((item) => (
            <ToggleGroupItem key={item} value={item}>
              {text[item]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button
          variant="secondary"
          disabled={!previous}
          onClick={() => previous && onNavigate(previous, period)}
        >
          {text.previous}
        </Button>
        <Button variant="secondary" onClick={() => onNavigate(today, period)}>
          {text.today}
        </Button>
        <Button
          variant="secondary"
          disabled={!next}
          onClick={() => next && onNavigate(next, period)}
        >
          {text.next}
        </Button>
      </div>
      <output>
        <strong>{format.formatRange(start, end)}</strong>
      </output>
      <ol className={styles.calendar} data-period={period}>
        {days.map(({ date: day, instant }, index) => (
          <li
            className={styles.day}
            key={day}
            style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
          >
            <time
              dateTime={day}
              aria-current={day === today ? "date" : undefined}
            >
              {weekday.format(instant)}
            </time>
            {events.map(
              (event) =>
                event.date <= day &&
                (event.through ?? event.date) >= day && (
                  <div key={event.id} className={styles.event}>
                    {typeof event.content === "function"
                      ? event.content({
                          date: day,
                          label: format.format(instant),
                        })
                      : event.content}
                  </div>
                )
            )}
          </li>
        ))}
      </ol>
    </div>
  );
};
