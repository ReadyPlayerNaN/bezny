import { Button } from "@bezny/base";
import { Command as CommandMenu } from "cmdk";
import { useStore } from "jotai";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import type { AdminCommand } from "./admin-entity-model.js";
import {
  adminSearchContextAtom,
  validateAdminSearchResults,
} from "./admin-remote-search.js";
import type {
  AdminSearchContext,
  AdminSearchSource,
  AdminSearchResult,
} from "./admin-remote-search.js";

import styles from "./admin-chrome.module.scss";

interface SearchState {
  context: AdminSearchContext;
  attempt: number;
  status: "error" | "ready";
  items: readonly AdminSearchResult[];
}

// The palette keys this component by source and normalized query. Returning to
// an earlier query starts a new request rather than reviving completed state.
export const AdminSearchGroup = ({
  source,
  context,
  query,
  select,
  feedbackHost,
  focusSearch,
}: {
  source: AdminSearchSource;
  context: AdminSearchContext;
  query: string;
  select: (command: AdminCommand) => void;
  feedbackHost: HTMLDivElement;
  focusSearch: () => void;
}) => {
  const headingId = useId();
  const store = useStore();
  const { t } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SearchState | null>(null);
  useEffect(() => {
    if (context.signal.aborted) {
      return;
    }
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, context.signal]);
    const owner = { attempt, context };
    const timer = setTimeout(async () => {
      try {
        signal.throwIfAborted();
        const items = validateAdminSearchResults(
          await source.search({
            limit: 20,
            locale: context.locale,
            query,
            signal,
          })
        );
        if (!signal.aborted) {
          setState({ ...owner, items, status: "ready" });
        }
      } catch {
        if (!signal.aborted) {
          setState({ ...owner, items: [], status: "error" });
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [context, query, source, attempt]);
  if (context.signal.aborted) {
    return null;
  }
  const current =
    state?.context === context && state.attempt === attempt ? state : null;
  if (current?.status === "ready" && current.items.length > 0) {
    return (
      <CommandMenu.Group
        forceMount
        className={styles.remoteGroup}
        heading={source.label}
      >
        {current.items.map((result) => (
          <CommandMenu.Item
            forceMount
            key={result.id}
            value={`remote:${JSON.stringify([source.id, result.id])}`}
            className={styles.paletteItem}
            onSelect={() =>
              select({
                execute: () => {
                  if (
                    context.signal.aborted ||
                    store.get(adminSearchContextAtom) !== context ||
                    (result.isAvailable && !result.isAvailable())
                  ) {
                    return;
                  }
                  return result.execute();
                },
                id: `remote:${JSON.stringify([source.id, result.id])}`,
                label: result.label,
              })
            }
          >
            <span>{result.label}</span>
          </CommandMenu.Item>
        ))}
      </CommandMenu.Group>
    );
  }
  // Keep feedback out of the option composite, even though its source owns both.
  return createPortal(
    <section aria-labelledby={headingId} className={styles.remoteSource}>
      <h3 id={headingId}>{source.label}</h3>
      {current?.status === "error" ? (
        <>
          <p role="alert">{t("searchError")}</p>
          <Button
            variant="secondary"
            aria-label={t("searchRetry", { source: source.label })}
            onKeyDown={(event) => {
              // Portals still bubble to cmdk in React. Let the button own Enter.
              if (event.key === "Enter") {
                event.stopPropagation();
              }
            }}
            onClick={(event) => {
              if (
                event.currentTarget ===
                event.currentTarget.ownerDocument.activeElement
              ) {
                focusSearch();
              }
              setAttempt((value) => value + 1);
            }}
          >
            {t("searchRetryAction")}
          </Button>
        </>
      ) : (
        <output>{t(current ? "searchEmpty" : "searchLoading")}</output>
      )}
    </section>,
    feedbackHost
  );
};
