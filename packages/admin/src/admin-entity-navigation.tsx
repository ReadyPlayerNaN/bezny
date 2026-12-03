import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
} from "@bezny/base";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useStore } from "jotai";
import { useMemo, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { useTranslation } from "react-i18next";

import type { AdminEntityCategory } from "./admin-data-adapter.js";
import {
  useAdminDiscoverableEntities,
  useAdminEntityRegistry,
} from "./admin-entity-context.js";
import type { AdminEntity } from "./admin-entity-model.js";
import {
  adminRouteLocation,
  adminRouteTarget,
  useAdminRouteBindings,
} from "./admin-route-bindings.js";

import styles from "./admin-entity-navigation.module.scss";

type NavigationNode =
  | {
      category: AdminEntityCategory;
      children: NavigationLevel;
      kind: "category";
    }
  | { entity: AdminEntity; kind: "entity" };
type NavigationLevel = Map<string, NavigationNode>;

const entityNavigationTree = (entities: readonly AdminEntity[]) => {
  const root: NavigationLevel = new Map();
  for (const entity of entities) {
    let level = root;
    for (const category of entity.category ?? []) {
      const key = `category:${category.key}`;
      const existing = level.get(key);
      if (existing?.kind === "category") {
        level = existing.children;
      } else {
        const children: NavigationLevel = new Map();
        level.set(key, { category, children, kind: "category" });
        level = children;
      }
    }
    level.set(`entity:${entity.key}`, { entity, kind: "entity" });
  }
  return root;
};

const compactDrawerForLink = (event: MouseEvent<HTMLAnchorElement>) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  ) {
    return null;
  }
  const drawer = event.currentTarget.closest<HTMLElement>("nav[popover]");
  const close = drawer?.querySelector<HTMLButtonElement>(
    'button[popovertargetaction="hide"]'
  );
  // Shell shows this native close control only in the modal drawer layout.
  return close?.getClientRects().length && drawer?.matches(":popover-open")
    ? drawer
    : null;
};

const focusDrawerDestination = (drawer: HTMLElement) => {
  const active = drawer.ownerDocument.activeElement;
  const shouldMoveFocus =
    drawer.contains(active) || active === drawer.ownerDocument.body;
  drawer.hidePopover();
  if (!shouldMoveFocus) {
    return;
  }
  const main = drawer.parentElement?.querySelector("main");
  const destination = main?.querySelector("h1") ?? main;
  if (destination && !destination.hasAttribute("tabindex")) {
    destination.tabIndex = -1;
  }
  destination?.focus();
};

const EntityNavigationLevel = ({
  nodes,
  activeEntity,
  listPath,
  onEntityClick,
  depth = 0,
}: {
  nodes: NavigationLevel;
  activeEntity: AdminEntity | undefined;
  listPath: (entity: string) => string;
  onEntityClick: (event: MouseEvent<HTMLAnchorElement>, entity: string) => void;
  depth?: number;
}) => {
  const { t } = useTranslation("beznyAdmin");
  const activeCategory = activeEntity?.category?.[depth];
  const activeKey = activeCategory && `category:${activeCategory.key}`;
  const activeEntityKey = activeEntity?.key;
  const [previousEntityKey, setPreviousEntityKey] = useState(activeEntityKey);
  const [expanded, setExpanded] = useState(() =>
    activeKey ? [activeKey] : []
  );
  if (activeEntityKey !== previousEntityKey) {
    // Reveal newly active branches without closing groups the user opened.
    setPreviousEntityKey(activeEntityKey);
    if (activeKey && !expanded.includes(activeKey)) {
      setExpanded([...expanded, activeKey]);
    }
  }
  const list = (
    <ul
      className={styles.list}
      style={{ "--admin-nav-depth": depth } as CSSProperties}
    >
      {[...nodes].map(([key, node]) => {
        if (node.kind === "entity") {
          return (
            <li key={key}>
              <Link
                className={styles.link}
                to={listPath(node.entity.key)}
                params={{ entity: node.entity.key }}
                activeOptions={{ exact: true, includeSearch: false }}
                onClick={(event) => onEntityClick(event, node.entity.key)}
                data-current-collection={
                  node.entity.key === activeEntityKey ? "" : undefined
                }
              >
                {node.entity.label}
              </Link>
            </li>
          );
        }
        return (
          <AccordionItem asChild key={key} value={key}>
            <li className={styles.item}>
              <AccordionHeader asChild>
                <h2 aria-level={depth + 2}>
                  <AccordionTrigger
                    className={styles.trigger}
                    data-current-branch={key === activeKey ? "" : undefined}
                  >
                    {t(node.category.labelKey ?? node.category.label, {
                      defaultValue: node.category.label,
                    })}
                  </AccordionTrigger>
                </h2>
              </AccordionHeader>
              <AccordionContent className={styles.panel}>
                <EntityNavigationLevel
                  nodes={node.children}
                  activeEntity={key === activeKey ? activeEntity : undefined}
                  listPath={listPath}
                  onEntityClick={onEntityClick}
                  depth={depth + 1}
                />
              </AccordionContent>
            </li>
          </AccordionItem>
        );
      })}
    </ul>
  );
  if (![...nodes.values()].some((node) => node.kind === "category")) {
    return list;
  }
  return (
    <Accordion
      asChild
      type="multiple"
      value={expanded}
      onValueChange={setExpanded}
    >
      {list}
    </Accordion>
  );
};

/** Registry-backed collection links for the layout's navigation slot. */
export const AdminEntityNavigation = () => {
  const registry = useAdminEntityRegistry();
  const entities = useAdminDiscoverableEntities();
  const store = useStore();
  const bindings = useAdminRouteBindings();
  const router = useRouter();
  const onEntityClick = async (
    event: MouseEvent<HTMLAnchorElement>,
    entity: string
  ) => {
    if (
      registry.discoverableKeysAtom &&
      !store.get(registry.discoverableKeysAtom).includes(entity)
    ) {
      event.preventDefault();
      return;
    }
    const drawer = compactDrawerForLink(event);
    if (!drawer) {
      return;
    }
    event.preventDefault();
    try {
      await router.navigate({
        params: { entity },
        to: adminRouteTarget(bindings, "list", entity).path,
      });
    } catch {
      // Keep the drawer available if routing fails.
      return;
    }
    const match = router.state.matches.at(-1);
    const location = adminRouteLocation(bindings, match);
    const close = drawer.querySelector('button[popovertargetaction="hide"]');
    if (
      location?.entity === entity &&
      location.view === "list" &&
      match?.status === "success" &&
      drawer.isConnected &&
      drawer.matches(":popover-open") &&
      close?.getClientRects().length
    ) {
      focusDrawerDestination(drawer);
    }
  };
  const activeEntityKey = useRouterState({
    select: (state) =>
      adminRouteLocation(bindings, state.matches.at(-1))?.entity,
  });
  const tree = useMemo(() => entityNavigationTree(entities), [entities]);
  return (
    <div className={styles.navigation}>
      <EntityNavigationLevel
        nodes={tree}
        activeEntity={
          activeEntityKey ? registry.get(activeEntityKey) : undefined
        }
        listPath={(key) => adminRouteTarget(bindings, "list", key).path}
        onEntityClick={onEntityClick}
      />
    </div>
  );
};
