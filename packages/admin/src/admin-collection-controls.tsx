import {
  Button,
  IconButton,
  ModeFilter,
  ValueFilter,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@bezny/base";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAdminEntityContext } from "./admin-entity-context.js";
import type { AdminCommand } from "./admin-entity-model.js";
import {
  adminFilterSelectionLimit,
  decodeAdminFilterSelection,
  encodeAdminFilterSelection,
} from "./admin-filter-values.js";
import { useAdminListControls } from "./admin-list-controls.js";
import { adminListSearch } from "./admin-list-search.js";
import { AdminReferenceFilterInput } from "./admin-reference-filter-input.js";
import {
  adminRouteTarget,
  useAdminRouteBindings,
} from "./admin-route-bindings.js";
import { AdminScalarFilter } from "./admin-scalar-filter.js";

import styles from "./admin-collection.module.scss";

const useCollectionExecution = () => {
  const [failed, setFailed] = useState(false);
  const execute = async (command: AdminCommand, value?: string) => {
    setFailed(false);
    try {
      await (value !== undefined && command.input
        ? command.input.execute(value)
        : command.execute());
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  };
  return { execute, failed };
};
export const AdminCollectionFilters = () => {
  const { filterCommands, clear } = useAdminListControls();
  const { t } = useTranslation("beznyAdmin");
  const { execute, failed } = useCollectionExecution();
  const controls = useRef<HTMLElement>(null);
  return (
    <section ref={controls} aria-label={t("defaults.controls")} tabIndex={-1}>
      <div className={styles.filters}>
        {filterCommands.map((command) => {
          const { input } = command;
          if (!input) {
            return null;
          }
          if (input.type === "date" || input.type === "number") {
            return <AdminScalarFilter key={command.id} command={command} />;
          }
          if (input.reference) {
            return (
              <AdminReferenceFilterInput
                key={command.id}
                reference={input.reference}
                label={input.label}
                value={input.value}
                multiple={input.multiple ?? false}
                onChange={(value) => {
                  void execute(command, value);
                }}
              />
            );
          }
          const selection = input.multiple
            ? decodeAdminFilterSelection(input.value)
            : [];
          const selected = new Set(selection);
          return input.options ? (
            <ModeFilter
              key={command.id}
              label={input.label}
              multiple={input.multiple ?? false}
              allowAll
              value={input.multiple ? selection : input.value || null}
              options={input.options.map((option) => ({
                ...option,
                disabled:
                  selection.length >= adminFilterSelectionLimit &&
                  !selected.has(option.value),
              }))}
              allLabel={t("defaults.all")}
              searchLabel={t("defaults.filterValues")}
              emptyLabel={t("defaults.noValues")}
              summarize={(label, labels) =>
                `${label}: ${labels.length ? labels.join(", ") : t("defaults.all")}`
              }
              onChange={(value) => {
                void execute(
                  command,
                  Array.isArray(value)
                    ? encodeAdminFilterSelection(value)
                    : (value ?? "")
                );
              }}
            />
          ) : (
            <ValueFilter
              key={command.id}
              label={input.label}
              value={input.value || null}
              maxLength={input.maxLength}
              applyLabel={t("defaults.apply")}
              clearLabel={t("defaults.clear")}
              placeholder={t("defaults.filterValue")}
              summarize={(label, value) =>
                `${label}: ${value || t("defaults.all")}`
              }
              onChange={(value) => {
                void execute(command, value ?? "");
              }}
            />
          );
        })}
        {clear && (
          <Button
            variant="secondary"
            onClick={async ({ currentTarget: button }) => {
              if (await execute(clear)) {
                const { activeElement, body } = button.ownerDocument;
                if (activeElement === button || activeElement === body) {
                  controls.current?.focus();
                }
              }
            }}
          >
            {clear.label}
          </Button>
        )}
      </div>
      {failed && <p role="alert">{t("error")}</p>}
    </section>
  );
};

/** A bounded page window with first/last anchors, not an input form. */
const visiblePageNumbers = (page: number, pageCount: number | null) => {
  if (pageCount === null) {
    return [page];
  }
  const pages = new Set([1, pageCount]);
  for (const candidate of [page - 1, page, page + 1]) {
    if (candidate >= 1 && candidate <= pageCount) {
      pages.add(candidate);
    }
  }
  return [...pages].toSorted((first, second) => first - second);
};
export const AdminCollectionPagination = () => {
  const controls = useAdminListControls();
  const { paginationCommands } = controls;
  const { entity, data } = useAdminEntityContext();
  const retained = data?.retainedPage;
  const query = retained?.query ?? controls.query;
  const total = retained?.total ?? controls.total;
  const pageCount =
    total === null ? null : Math.max(1, Math.ceil(total / query.pageSize));
  const bindings = useAdminRouteBindings();
  const { t, i18n } = useTranslation("beznyAdmin");
  const { execute, failed } = useCollectionExecution();
  const pageSizeId = useId();
  const language = i18n.resolvedLanguage ?? i18n.language;
  const isRtl = i18n.dir(language) === "rtl";
  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(language, {
        numberingSystem: language === "ar" ? "arab" : undefined,
      }),
    [language]
  );
  const previous = paginationCommands.find(
    (command) => command.id === `${entity?.key}.page.previous`
  );
  const next = paginationCommands.find(
    (command) => command.id === `${entity?.key}.page.next`
  );
  const size = paginationCommands.find(
    (command) => command.id === `${entity?.key}.page.size`
  );
  const pages = visiblePageNumbers(query.page, pageCount);
  return (
    <nav aria-label={t("defaults.pagination")} className={styles.pagination}>
      <output>
        {t("defaults.pageSummary", {
          page: formatter.format(query.page),
          pages: pageCount === null ? "…" : formatter.format(pageCount),
          total: total === null ? "…" : formatter.format(total),
        })}
      </output>
      <div className={styles.pageNavigation}>
        <IconButton
          variant="secondary"
          icon={isRtl ? ChevronRight : ChevronLeft}
          aria-label={t("previous")}
          disabled={Boolean(retained) || !previous}
          onClick={() => {
            if (previous) {
              void execute(previous);
            }
          }}
        />
        {pages.map((page, index) => (
          <span key={page}>
            {index > 0 && page > (pages[index - 1] ?? 0) + 1 && (
              <span aria-hidden="true">… </span>
            )}
            <Link
              to={adminRouteTarget(bindings, "list", entity?.key ?? "").path}
              params={{ entity: entity?.key ?? "" }}
              search={(current: Record<string, unknown>) =>
                adminListSearch({ ...query, page }, entity ?? {}, current)
              }
              resetScroll={false}
              preload={false}
              className={styles.pageLink}
              aria-current={page === query.page ? "page" : undefined}
              aria-label={t("defaults.page", { page: formatter.format(page) })}
              disabled={pageCount === null}
            >
              {formatter.format(page)}
            </Link>
          </span>
        ))}
        <IconButton
          variant="secondary"
          icon={isRtl ? ChevronLeft : ChevronRight}
          aria-label={t("next")}
          disabled={Boolean(retained) || !next}
          onClick={() => {
            if (next) {
              void execute(next);
            }
          }}
        />
      </div>
      {size?.input?.options && (
        <div className={styles.pageSize}>
          <label htmlFor={pageSizeId}>{size.input.label}</label>
          <Select
            disabled={Boolean(retained)}
            value={String(query.pageSize)}
            onValueChange={(value) => {
              void execute(size, value);
            }}
          >
            <SelectTrigger id={pageSizeId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {size.input.options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {formatter.format(Number(option.value))}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {failed && <p role="alert">{t("error")}</p>}
    </nav>
  );
};
