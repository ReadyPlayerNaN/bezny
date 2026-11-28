import { Heading, Shell } from "@bezny/base";
import type { ShellProps } from "@bezny/base";
import { createContext, useContext, useId, useMemo } from "react";
import type { ComponentPropsWithRef, ComponentType, ReactNode } from "react";

import styles from "./admin-chrome.module.scss";

export type AdminLayoutProps = ShellProps;

export interface AdminPageHeaderProps {
  heading: ReactNode;
  headingId: string;
  description?: ReactNode;
  actions?: ReactNode;
}

export type AdminPageProps = ComponentPropsWithRef<"section"> & {
  heading: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
};

export interface AdminBuildingBlocks {
  Layout: ComponentType<AdminLayoutProps>;
  Page: ComponentType<AdminPageProps>;
  PageHeader: ComponentType<AdminPageHeaderProps>;
}

const AdminBuildingBlocksContext = createContext<AdminBuildingBlocks | null>(
  null
);

/** Responsive framework shell. Supply entity links, not a second nav landmark. */
export const DefaultAdminLayout = ({
  navigationLabel = "Administration",
  className,
  ...props
}: AdminLayoutProps) => (
  <Shell
    {...props}
    className={[styles.layout, className].filter(Boolean).join(" ")}
    navigationLabel={navigationLabel}
  />
);

export const DefaultAdminPageHeader = ({
  heading,
  headingId,
  description,
  actions,
}: AdminPageHeaderProps) => (
  <div className={styles.pageHeader}>
    <div className={styles.pageHeadingRow} data-admin-page-heading-row>
      <Heading
        level={1}
        id={headingId}
        className={styles.pageHeading}
        tabIndex={-1}
      >
        {heading}
      </Heading>
      {actions !== null && actions !== undefined && (
        <div className={styles.pageActions} data-admin-page-actions>
          {actions}
        </div>
      )}
    </div>
    {description !== null && description !== undefined && (
      <p className={styles.pageDescription}>{description}</p>
    )}
  </div>
);

export const DefaultAdminPage = ({
  heading,
  description,
  actions,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  ...sectionProps
}: AdminPageProps) => {
  const headingId = useId();
  const PageHeader =
    useContext(AdminBuildingBlocksContext)?.PageHeader ??
    DefaultAdminPageHeader;
  return (
    <section
      aria-label={ariaLabel}
      aria-labelledby={
        ariaLabelledBy ?? (ariaLabel === undefined ? headingId : undefined)
      }
      {...sectionProps}
      className={[styles.page, className].filter(Boolean).join(" ")}
    >
      <PageHeader
        heading={heading}
        headingId={headingId}
        description={description}
        actions={actions}
      />
      {children}
    </section>
  );
};

export type AdminBuildingBlockOverrides = {
  [Block in keyof AdminBuildingBlocks]?: AdminBuildingBlocks[Block] | undefined;
};

const defaultBuildingBlocks: AdminBuildingBlocks = {
  Layout: DefaultAdminLayout,
  Page: DefaultAdminPage,
  PageHeader: DefaultAdminPageHeader,
};

/** Returns the nearest configuration, or the defaults outside a provider. */
export const useAdminBuildingBlocks = (): AdminBuildingBlocks =>
  useContext(AdminBuildingBlocksContext) ?? defaultBuildingBlocks;

export interface AdminBuildingBlocksProviderProps {
  children: ReactNode;
  components?: AdminBuildingBlockOverrides | undefined;
}

/** Nested providers replace only supplied blocks without resetting atom state. */
export const AdminBuildingBlocksProvider = ({
  children,
  components,
}: AdminBuildingBlocksProviderProps) => {
  const parent = useAdminBuildingBlocks();
  const Layout = components?.Layout ?? parent.Layout;
  const Page = components?.Page ?? parent.Page;
  const PageHeader = components?.PageHeader ?? parent.PageHeader;
  const value = useMemo(
    () => ({ Layout, Page, PageHeader }),
    [Layout, Page, PageHeader]
  );
  return (
    <AdminBuildingBlocksContext.Provider value={value}>
      {children}
    </AdminBuildingBlocksContext.Provider>
  );
};
