import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
} from "@bezny/base";
import { Link, useRouterState } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import type { AdminEntityCategory } from "./admin-data-adapter.js";
import { useAdminEntityRegistry } from "./admin-entity-context.js";
import type { AdminEntity } from "./admin-entity-model.js";
import {
  adminRouteLocation,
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

const EntityNavigationLevel = ({
  nodes,
  activeEntity,
  listPath,
  depth = 0,
}: {
  nodes: NavigationLevel;
  activeEntity: AdminEntity | undefined;
  listPath: string;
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
    <ul className={styles.list}>
      {[...nodes].map(([key, node]) => {
        if (node.kind === "entity") {
          return (
            <li key={key}>
              <Link
                to={listPath}
                params={{ entity: node.entity.key }}
                activeOptions={{ exact: true, includeSearch: false }}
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
  const bindings = useAdminRouteBindings();
  const activeEntityKey = useRouterState({
    select: (state) =>
      adminRouteLocation(bindings, state.matches.at(-1))?.entity,
  });
  const tree = useMemo(
    () => entityNavigationTree(registry.entities),
    [registry]
  );
  return (
    <div className={styles.navigation}>
      <EntityNavigationLevel
        nodes={tree}
        activeEntity={
          activeEntityKey ? registry.get(activeEntityKey) : undefined
        }
        listPath={bindings.list.path}
      />
    </div>
  );
};
