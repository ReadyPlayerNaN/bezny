import { Badge } from "./badge.js";

import styles from "./diff-viewer.module.scss";

export interface DiffField {
  id: string;
  label: string;
  before: string | null;
  after: string | null;
}
export interface DiffViewerProps {
  fields: readonly DiffField[];
  beforeLabel?: string;
  afterLabel?: string;
  missingLabel?: string;
  emptyLabel?: string;
  unchangedLabel?: string;
}

// Keep the surrounding context, even for long, single-line edits. Work in
// code points so that two different emoji cannot share half a surrogate.
const changedSpan = (value: string, other: string) => {
  const chars = [...value];
  const comparison = [...other];
  const limit = Math.min(chars.length, comparison.length);
  let start = 0;
  let end = 0;
  while (start < limit && chars[start] === comparison[start]) {
    start += 1;
  }
  while (
    end < limit - start &&
    chars.at(-end - 1) === comparison.at(-end - 1)
  ) {
    end += 1;
  }
  const stop = chars.length - end;
  return (
    <>
      {chars.slice(0, start).join("")}
      {stop > start && <mark>{chars.slice(start, stop).join("")}</mark>}
      {chars.slice(stop).join("")}
    </>
  );
};

export const DiffViewer = ({
  fields,
  beforeLabel = "Before",
  afterLabel = "After",
  missingLabel = "Not set",
  emptyLabel = "Empty",
  unchangedLabel = "No changes",
}: DiffViewerProps) => {
  const changes = fields.filter((field) => field.before !== field.after);
  const renderValue = (value: string | null, other: string | null) => {
    if (value === null) {
      return <em>{missingLabel}</em>;
    }
    if (!value) {
      return <em>{emptyLabel}</em>;
    }
    return <bdi>{changedSpan(value, other ?? "")}</bdi>;
  };
  if (!changes.length) {
    return <p>{unchangedLabel}</p>;
  }
  return (
    <dl className={styles.changes}>
      {changes.map(({ id, label, before, after }) => (
        <div key={id}>
          <dt>
            <strong>{label}</strong>
          </dt>
          <dd>
            <Badge type="neutral">{beforeLabel}</Badge>{" "}
            {renderValue(before, after)}
          </dd>
          <dd>
            <Badge type="info">{afterLabel}</Badge> {renderValue(after, before)}
          </dd>
        </div>
      ))}
    </dl>
  );
};
