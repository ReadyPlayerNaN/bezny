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
  locale?: string | undefined;
  minUnit?: Unit | undefined;
  maxUnit?: Unit | undefined;
  clockFormat?: "h:mm" | "m:ss" | undefined;
}
const isoPattern =
  /^P(?:(?<year>\d+)Y)?(?:(?<month>\d+)M)?(?:(?<week>\d+)W)?(?:(?<day>\d+)D)?(?:T(?:(?<hour>\d+)H)?(?:(?<minute>\d+)M)?(?:(?<second>\d+(?:[.,]\d+)?)S)?)?$/u;
const clock = /^\d+(?::[0-5]\d){1,2}$/u;
const tokens = /^(?<number>\d+(?:[.,]\d+)?)\s*(?<unit>[^\d]+)/u;
const symbols = ["Y", "M", "W", "D", "H", "M", "S"];
const normalize = (text: string) =>
  text.replaceAll(/[\s.\u200E\u200F\u061C]/gu, "").toLowerCase();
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
  locale,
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
  const aliases = new Map<string, Unit>();
  const formats = new Map<Unit, Intl.NumberFormat>();
  for (const unit of units) {
    for (const unitDisplay of ["long", "short", "narrow"] as const) {
      const formatter = new Intl.NumberFormat(locale, {
        maximumFractionDigits: 20,
        numberingSystem: "latn",
        style: "unit",
        unit,
        unitDisplay,
        useGrouping: false,
      });
      if (unitDisplay === "long") {
        formats.set(unit, formatter);
      }
      for (const sample of [0, 1, 2, 3, 5, 11, 21, 1.5]) {
        const label = formatter
          .formatToParts(sample)
          .find((part) => part.type === "unit")?.value;
        if (label) {
          aliases.set(normalize(label), unit);
        }
      }
    }
  }
  aliases.set("m", "minute");
  aliases.set("h", "hour");
  aliases.set("s", "second");
  const display = (iso: string) => {
    const fields = isoPattern.exec(iso)?.groups;
    if (!fields) {
      return iso;
    }
    return units
      .flatMap((unit) => {
        const amount = fields[unit]?.replace(",", ".");
        if (!amount) {
          return [];
        }
        const formatter = formats.get(unit);
        const text = formatter?.format(Number(amount));
        return text && /\d/u.test(text)
          ? [text]
          : [
              `${amount} ${formatter?.formatToParts(3).find((part) => part.type === "unit")?.value}`,
            ];
      })
      .join(" ");
  };
  const shortClock = clockFormat ?? (maxUnit === "minute" ? "m:ss" : "h:mm");
  const readToken = (rest: string) => {
    const match = tokens.exec(rest);
    return {
      amount: match?.groups?.number?.replace(",", "."),
      match,
      unit: aliases.get(normalize(match?.groups?.unit ?? "")),
    };
  };
  const parse = (input: string) => {
    let rest = input.trim();
    if (!rest) {
      return "";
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
        values.set(unit, String(Number(field)));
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
