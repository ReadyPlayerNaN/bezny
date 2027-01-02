import { useId, useState } from "react";

import { Button } from "../controls/button.js";
import { DateInput } from "./calendar-input.js";
import type { DateInputProps } from "./calendar-input.js";
import { calendarPeriod } from "./calendar-period.js";
import type { DateRange } from "./calendar-period.js";
import {
  localCalendarToday,
  calendarValue,
  parseCalendarValue,
  shiftCalendarDate,
  validCalendarDate,
} from "./calendar-value.js";

import styles from "../controls/action-group.module.scss";

const captions = {
  clear: "Clear range",
  from: "From",
  nextMonth: "Next month",
  openFrom: "Open start calendar",
  openThrough: "Open end calendar",
  through: "Through",
  today: "Today",
  week: "This week",
};
export type DateRangeInputProps = Pick<
  DateInputProps,
  | "disabled"
  | "locale"
  | "today"
  | "weekStartsOn"
  | "portalContainer"
  | "onBlur"
  | "labels"
  | "min"
  | "max"
  | "id"
  | "aria-describedby"
> & {
  value: DateRange;
  onValueChange: (range: DateRange) => void;
  rangeLabels?: Partial<typeof captions>;
};

export const DateRangeInput = ({
  value,
  onValueChange,
  rangeLabels,
  disabled = false,
  today = localCalendarToday("date"),
  weekStartsOn = 1,
  labels,
  id,
  ...other
}: DateRangeInputProps) => {
  const uid = useId();
  const [reset, setReset] = useState(0);
  const replaceRange = (range: DateRange) => {
    // Discard invalid typed drafts even when the committed dates are unchanged.
    setReset((count) => count + 1);
    onValueChange(range);
  };
  const text = { ...captions, ...rangeLabels };
  const common = { ...other, disabled, today, weekStartsOn };
  const date = parseCalendarValue(today, "date");
  if (!date) {
    throw new RangeError("Invalid calendar date for today");
  }
  const next = shiftCalendarDate(date, 1, "month");
  const presets = [
    { label: text.today, range: calendarPeriod(today, "day") },
    { label: text.week, range: calendarPeriod(today, "week", weekStartsOn) },
  ];
  if (validCalendarDate(next)) {
    presets.push({
      label: text.nextMonth,
      range: calendarPeriod(calendarValue(next, "date"), "month"),
    });
  }
  return (
    <div id={id} className={styles.stack}>
      <div className={styles.actions}>
        {presets.map(({ label, range }) => (
          <Button
            type="button"
            variant="secondary"
            key={label}
            disabled={
              disabled ||
              Boolean(
                (other.min && range.from < other.min) ||
                (other.max && range.through > other.max)
              )
            }
            onClick={() => replaceRange(range)}
          >
            {label}
          </Button>
        ))}
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          onClick={() => replaceRange({ from: "", through: "" })}
        >
          {text.clear}
        </Button>
      </div>
      <label htmlFor={`${uid}-start`}>{text.from}</label>
      <DateInput
        {...common}
        key={`from-${reset}`}
        id={`${uid}-start`}
        labels={{ ...labels, open: text.openFrom }}
        value={value.from}
        onValueChange={(from) =>
          onValueChange({
            from,
            through: from > value.through ? "" : value.through,
          })
        }
      />
      <label htmlFor={`${uid}-end`}>{text.through}</label>
      <DateInput
        {...common}
        key={`through-${reset}`}
        id={`${uid}-end`}
        labels={{ ...labels, open: text.openThrough }}
        value={value.through}
        onValueChange={(through) =>
          onValueChange({
            from: through && through < value.from ? "" : value.from,
            through,
          })
        }
      />
    </div>
  );
};
