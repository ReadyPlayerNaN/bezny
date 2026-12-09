import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import { act, cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import type {
  AdminCollectionAdapter,
  AdminDetailFieldComponentProps,
  AdminEntityDetailConfiguration,
} from "../src/admin-data-adapter.js";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";
import { AdminHeader } from "../src/admin-header.js";

const articleSchema = z.object({
  id: z.string(),
  status: z.enum(["draft", "published"]),
  title: z.string(),
});
type ArticleRecord = z.infer<typeof articleSchema>;
interface ArticleValues {
  title: string;
}

const StatusBadge = ({
  value,
}: AdminDetailFieldComponentProps<ArticleRecord, ArticleRecord["status"]>) =>
  createElement("strong", null, value === "published" ? "LIVE" : "DRAFT");

const articleAdapter: AdminCollectionAdapter<ArticleRecord, ArticleValues> = {
  get: (id) =>
    Promise.resolve(
      id === "1" ? { id: "1", status: "draft", title: "First" } : null
    ),
  list: () =>
    Promise.resolve({
      items: [{ id: "1", status: "draft", title: "First" }],
      total: 1,
    }),
};

const defineArticleEntity = (
  detail?: AdminEntityDetailConfiguration<ArticleRecord>
) =>
  defineAdminEntity({
    adapter: articleAdapter,
    detail,
    form: {
      fields: [
        { key: "title", label: "Title" },
        {
          key: "status",
          label: "Status",
          options: [
            { label: "Draft", value: "draft" },
            { label: "Published", value: "published" },
          ],
          type: "select",
        },
      ],
    },
    key: "articles",
    label: "Articles",
    parseValues: (values) => z.object({ title: z.string() }).parse(values),
    recordSchema: articleSchema,
    reference: (article) => ({ id: article.id, label: article.title }),
    singularLabel: "Article",
  });

describe("detail field overrides", () => {
  it("desugars a component reference into a typed renderer", () => {
    const entity = defineArticleEntity({
      fields: { status: { component: StatusBadge } },
    });
    const renderer = entity.detail?.fields?.status;
    expect(renderer).toBeDefined();
    const markup = renderToStaticMarkup(
      createElement(
        "div",
        null,
        renderer?.render({
          id: "1",
          status: "published",
          title: "First",
        })
      )
    );
    expect(markup).toContain("<strong>LIVE</strong>");
  });

  it("keeps render functions working with value and record", () => {
    const entity = defineArticleEntity({
      fields: {
        status: {
          render: (value, record) =>
            createElement("em", null, `${value}:${record.id}`),
        },
      },
    });
    const markup = renderToStaticMarkup(
      createElement(
        "div",
        null,
        entity.detail?.fields?.status?.render({
          id: "1",
          status: "draft",
          title: "First",
        })
      )
    );
    expect(markup).toContain("<em>draft:1</em>");
  });

  it("delivers schema output values through transformed records", () => {
    const countedSchema = z
      .object({ id: z.string(), revisions: z.string() })
      .transform(({ id, revisions }) => ({ id, revisions: Number(revisions) }));
    const entity = defineAdminEntity({
      adapter: {
        list: () => Promise.resolve({ items: [], total: 0 }),
      },
      detail: {
        fields: {
          revisions: {
            render: (value) => createElement("span", null, value + 1),
          },
        },
      },
      form: {
        fields: [{ key: "revisions", label: "Revisions" }],
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      recordSchema: countedSchema,
      reference: (record) => ({ id: record.id, label: record.id }),
      singularLabel: "Article",
    });
    const markup = renderToStaticMarkup(
      createElement(
        "div",
        null,
        entity.detail?.fields?.revisions?.render({
          id: "1",
          revisions: 3,
        })
      )
    );
    expect(markup).toContain("<span>4</span>");
  });

  it("does not register detail when no overrides exist", () => {
    const entity = defineArticleEntity();
    expect(entity.detail).toBeUndefined();
    const empty = defineArticleEntity({ fields: {} });
    expect(empty.detail).toBeUndefined();
  });

  it("rejects overrides with both component and render", () => {
    expect(() =>
      defineArticleEntity({
        fields: {
          status: {
            component: StatusBadge,
            render: (value) => createElement("span", null, value),
          },
        },
      })
    ).toThrow(/exactly one of component or render/u);
  });

  it("rejects overrides with neither component nor render", () => {
    expect(() => defineArticleEntity({ fields: { status: {} } })).toThrow(
      /exactly one of component or render/u
    );
  });

  it("rejects overrides for keys outside the detail form", () => {
    expect(() =>
      defineArticleEntity({ fields: { id: { render: (value) => value } } })
    ).toThrow(/Unknown detail field override id for articles/u);
  });

  it("rejects overrides for sensitive fields", () => {
    expect(() =>
      defineAdminEntity({
        adapter: articleAdapter,
        detail: {
          fields: {
            title: { render: (value) => createElement("em", null, value) },
          },
        },
        form: {
          fields: [
            { key: "title", label: "Title", sensitive: true },
            {
              key: "status",
              label: "Status",
              options: [
                { label: "Draft", value: "draft" },
                { label: "Published", value: "published" },
              ],
              type: "select",
            },
          ],
        },
        key: "articles",
        label: "Articles",
        parseValues: (values) => z.object({ title: z.string() }).parse(values),
        recordSchema: articleSchema,
        reference: (article) => ({ id: article.id, label: article.title }),
        singularLabel: "Article",
      })
    ).toThrow(/Sensitive field title cannot have a detail override/u);
  });

  it("rejects overrides when columns are registered", () => {
    expect(() =>
      defineAdminEntity({
        adapter: articleAdapter,
        columns: [
          { key: "status", label: "Status", render: (record) => record.status },
        ],
        detail: {
          fields: { status: { component: StatusBadge } },
        },
        form: {
          fields: [{ key: "status", label: "Status" }],
        },
        key: "articles",
        label: "Articles",
        parseValues: (values) => z.object({ title: z.string() }).parse(values),
        recordSchema: articleSchema,
        reference: (article) => ({ id: article.id, label: article.title }),
        singularLabel: "Article",
      })
    ).toThrow(/Detail field overrides require columns to be absent/u);
  });

  it("rejects overrides without a detail form", () => {
    expect(() =>
      defineAdminEntity({
        adapter: articleAdapter,
        detail: {
          fields: { status: { component: StatusBadge } },
        },
        key: "articles",
        label: "Articles",
        parseValues: (values) => z.object({ title: z.string() }).parse(values),
        recordSchema: articleSchema,
        reference: (article) => ({ id: article.id, label: article.title }),
        singularLabel: "Article",
      })
    ).toThrow(/Detail field overrides require a detail form/u);
  });

  it("supports adapter-typed registrations without a schema", () => {
    const entity = defineAdminEntity<ArticleRecord, ArticleValues>({
      adapter: {
        list: () =>
          Promise.resolve({
            items: [{ id: "1", status: "draft", title: "First" }],
            total: 1,
          }),
      },
      detail: {
        fields: {
          status: {
            render: (value, record) =>
              createElement("em", null, `${value}:${record.id}`),
          },
        },
      },
      form: {
        fields: [{ key: "status", label: "Status" }],
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      reference: (record) => ({ id: record.id, label: record.title }),
      singularLabel: "Article",
    });
    const markup = renderToStaticMarkup(
      createElement(
        "div",
        null,
        entity.detail?.fields?.status?.render({
          id: "1",
          status: "draft",
          title: "First",
        })
      )
    );
    expect(markup).toContain("<em>draft:1</em>");
  });

  it("rejects malformed non-callable renderer values at registration", () => {
    /** Simulates an untyped JavaScript caller bypassing the mapped keys. */
    const jsDetail = (
      fields: object
    ): AdminEntityDetailConfiguration<ArticleRecord> =>
      fields as AdminEntityDetailConfiguration<ArticleRecord>;
    expect(() =>
      defineAdminEntity({
        adapter: articleAdapter,
        detail: jsDetail({
          fields: {
            status: { render: null },
          },
        }),
        form: {
          fields: [{ key: "status", label: "Status" }],
        },
        key: "articles",
        label: "Articles",
        parseValues: (values) => z.object({ title: z.string() }).parse(values),
        recordSchema: articleSchema,
        reference: (article) => ({ id: article.id, label: article.title }),
        singularLabel: "Article",
      })
    ).toThrow(/exactly one of component or render/u);
    expect(() =>
      defineAdminEntity({
        adapter: articleAdapter,
        detail: jsDetail({
          fields: {
            status: { component: 123 },
          },
        }),
        form: {
          fields: [{ key: "status", label: "Status" }],
        },
        key: "articles",
        label: "Articles",
        parseValues: (values) => z.object({ title: z.string() }).parse(values),
        recordSchema: articleSchema,
        reference: (article) => ({ id: article.id, label: article.title }),
        singularLabel: "Article",
      })
    ).toThrow(/exactly one of component or render/u);
  });

  it("falls back to render when component is malformed in a mixed configuration", () => {
    const jsDetail = (
      fields: object
    ): AdminEntityDetailConfiguration<ArticleRecord> =>
      fields as AdminEntityDetailConfiguration<ArticleRecord>;
    const entity = defineAdminEntity({
      adapter: articleAdapter,
      detail: jsDetail({
        fields: {
          status: {
            component: 123,
            render: (value: unknown) =>
              createElement("em", null, String(value)),
          },
        },
      }),
      form: {
        fields: [{ key: "status", label: "Status" }],
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      recordSchema: articleSchema,
      reference: (article) => ({ id: article.id, label: article.title }),
      singularLabel: "Article",
    });
    const markup = renderToStaticMarkup(
      createElement(
        "div",
        null,
        entity.detail?.fields?.status?.render({
          id: "1",
          status: "draft",
          title: "First",
        })
      )
    );
    expect(markup).toContain("<em>draft</em>");
    expect(markup).not.toContain("123");
  });

  it("delivers undefined for absent schema-optional record properties", () => {
    const optionalSchema = articleSchema.extend({
      contributorId: z.string().optional(),
    });
    const entity = defineAdminEntity({
      adapter: articleAdapter,
      detail: {
        fields: {
          contributorId: {
            render: (value) => createElement("em", null, value ?? "none"),
          },
        },
      },
      form: {
        fields: [{ key: "contributorId", label: "Contributor" }],
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      recordSchema: optionalSchema,
      reference: (record) => ({ id: record.id, label: record.title }),
      singularLabel: "Article",
    });
    const markup = renderToStaticMarkup(
      createElement(
        "div",
        null,
        entity.detail?.fields?.contributorId?.render({
          id: "1",
          status: "draft",
          title: "First",
        })
      )
    );
    expect(markup).toContain("<em>none</em>");
  });

  it("rejects override keys that are not detail form fields even from variables", () => {
    const overrides: AdminEntityDetailConfiguration<ArticleRecord> = {
      fields: {
        title: { render: (value) => createElement("em", null, value) },
      },
    };
    const widened = Object.assign(overrides, {
      fields: Object.assign(Object.create(null), {
        ghost: { render: (value: unknown) => String(value) },
        status: { render: (value: unknown) => String(value) },
      }),
    });
    expect(() => defineArticleEntity(widened)).toThrow(
      /Unknown detail field override ghost for articles/u
    );
  });
});

const Root = () => (
  <>
    <AdminHeader
      title="Test administration"
      commandPalette={{ shortcut: false }}
    />
    <main>
      <Outlet />
    </main>
  </>
);

describe("default detail page field overrides", () => {
  const applications: AdminApplication[] = [];

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn<() => void>();
        unobserve = vi.fn<() => void>();
        disconnect = vi.fn<() => void>();
      }
    );
    vi.spyOn(window, "scrollTo").mockReturnValue();
  });
  afterEach(() => {
    cleanup();
    for (const app of applications.splice(0)) {
      app.dispose();
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders overridden rows with components and keeps stock rows", async () => {
    const entity = defineAdminEntity({
      adapter: articleAdapter,
      detail: {
        fields: { status: { component: StatusBadge } },
      },
      form: {
        fields: [
          { key: "toString", label: "Inherited name" },
          { key: "title", label: "Title" },
          {
            key: "status",
            label: "Status",
            options: [
              { label: "Draft", value: "draft" },
              { label: "Published", value: "published" },
            ],
            type: "select",
          },
        ],
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      recordSchema: articleSchema,
      reference: (article) => ({ id: article.id, label: article.title }),
      singularLabel: "Article",
    });
    const app = createAdminApplication({
      Root,
      entities: [entity],
      history: createMemoryHistory({ initialEntries: ["/articles/1"] }),
    });
    applications.push(app);
    await act(async () => {
      await app.router.load();
    });
    render(<AdminApplicationProvider application={app} />);
    const details = document.querySelector("[data-admin-record-details]");
    expect(details).toBeTruthy();
    // The "toString" field has no record property: the stock row renders the
    // projected empty string, and the prototype lookup stays out of the way.
    expect(
      [...(details?.querySelectorAll("dt, dd") ?? [])].map(
        (element) => element.textContent
      )
    ).toStrictEqual([
      "Inherited name:",
      "",
      "Title:",
      "First",
      "Status:",
      "DRAFT",
    ]);
    await expect(
      screen.findByRole("heading", { name: "First" })
    ).resolves.toBeTruthy();
  });
});
