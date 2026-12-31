const units = [
  "year",
  "month",
  "week",
  "day",
  "hour",
  "minute",
  "second",
] as const;
type Unit = (typeof units)[number];
export interface DurationOptions {
  minUnit?: Unit | undefined;
  maxUnit?: Unit | undefined;
  clockFormat?: "h:mm" | "m:ss" | undefined;
}
const isoPattern =
  /^P(?:(?<year>\d+)Y)?(?:(?<month>\d+)M)?(?:(?<week>\d+)W)?(?:(?<day>\d+)D)?(?:T(?:(?<hour>\d+)H)?(?:(?<minute>\d+)M)?(?:(?<second>\d+(?:[.,]\d+)?)S)?)?$/u;
const leadingZeros = /^0+(?=\d)/u;
const clock = /^\d+(?::[0-5]\d){1,2}$/u;
const tokens = /^(?<number>\d+(?:[.,]\d+)?)\s*(?<unit>[^\d]+)/u;
const symbols = ["Y", "M", "W", "D", "H", "M", "S"];
const aliases = new Map<string, Unit>();
for (const unit of units) {
  aliases.set(unit, unit);
  aliases.set(`${unit}s`, unit);
  aliases.set(unit === "month" ? "mo" : unit.charAt(0), unit);
}
const readToken = (rest: string) => {
  const match = tokens.exec(rest);
  return {
    amount: match?.groups?.number?.replace(",", "."),
    match,
    unit: aliases.get(match?.groups?.unit?.trim().toLowerCase() ?? ""),
  };
};
const serialize = (values: Map<Unit, string>) => {
  if (values.has("week") && values.size > 1) {
    return null;
  }
  let date = "";
  let time = "";
  for (const [index, unit] of units.entries()) {
    const amount = values.get(unit);
    if (!amount) {
      continue;
    }
    const part = `${amount}${symbols[index]}`;
    if (index < 4) {
      date += part;
    } else {
      time += part;
    }
  }
  return `P${date}${time ? `T${time}` : ""}`;
};
export const durationCodec = ({
  minUnit = "second",
  maxUnit = "year",
  clockFormat,
}: DurationOptions) => {
  if (units.indexOf(maxUnit) > units.indexOf(minUnit)) {
    throw new RangeError("maxUnit must not be finer than minUnit");
  }
  const allowed = new Set(
    units.slice(units.indexOf(maxUnit), units.indexOf(minUnit) + 1)
  );
  const readIso = (iso: string) => {
    const fields = isoPattern.exec(iso)?.groups;
    if (!fields || iso === "P" || iso.endsWith("T")) {
      return null;
    }
    const present = units.filter((unit) => fields[unit] !== undefined);
    if (
      (fields.week && present.length > 1) ||
      present.some((unit) => !allowed.has(unit))
    ) {
      return null;
    }
    return fields;
  };
  const display = (iso: string) => {
    const fields = readIso(iso);
    if (!fields) {
      return iso;
    }
    return units
      .flatMap((unit) => {
        const amount = fields[unit]?.replace(",", ".");
        if (!amount) {
          return [];
        }
        return [`${amount} ${unit}${Number(amount) === 1 ? "" : "s"}`];
      })
      .join(" ");
  };
  const shortClock = clockFormat ?? (maxUnit === "minute" ? "m:ss" : "h:mm");
  const parse = (input: string) => {
    let rest = input.trim();
    if (!rest) {
      return "";
    }
    if (rest.startsWith("P")) {
      return readIso(rest) ? rest.replace(",", ".") : null;
    }
    const values = new Map<Unit, string>();
    if (clock.test(rest)) {
      const fields = rest.split(":");
      const start = fields.length === 3 || shortClock === "h:mm" ? 4 : 5;
      for (const [index, field] of fields.entries()) {
        const unit = units[start + index];
        if (!unit || !allowed.has(unit)) {
          return null;
        }
        values.set(unit, field.replace(leadingZeros, ""));
      }
    } else {
      while (rest) {
        const { match, amount, unit } = readToken(rest);
        if (
          !match ||
          !unit ||
          !amount ||
          !allowed.has(unit) ||
          values.has(unit) ||
          (unit !== "second" && amount.includes("."))
        ) {
          return null;
        }
        values.set(unit, amount);
        rest = rest.slice(match[0].length).trim();
      }
    }
    return serialize(values);
  };
  const sample = shortClock === "h:mm" ? "PT1H23M" : "PT1M23S";
  return {
    display,
    example: display(
      parse("1:23")
        ? sample
        : `P${units.indexOf(minUnit) >= 4 ? "T" : ""}2${symbols[units.indexOf(minUnit)]}`
    ),
    parse,
  };
};
