import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  AdminDataUnavailableError,
  defineAdminEntity,
} from "../src/admin-data-adapter.js";
import type {
  AdminAdapterRequest,
  AdminCollectionAdapter,
  AdminListQuery,
  AdminListResult,
} from "../src/admin-data-adapter.js";
import { parseAdminRecord } from "../src/admin-record-schema.js";

const articleSchema = z.object({
  id: z.string(),
  status: z.enum(["draft", "published"]),
  title: z.string(),
});
type ArticleRecord = z.infer<typeof articleSchema>;
interface ArticleValues {
  title: string;
}

const adapterRequest: AdminAdapterRequest = {
  signal: new AbortController().signal,
};
const listQuery: AdminListQuery = {
  filters: {},
  locale: "en",
  page: 1,
  pageSize: 10,
};

/** Simulates a lying backend: delivered payloads need not satisfy the declared adapter contract. */
const delivered = (payload: unknown): AdminListResult<ArticleRecord> =>
  payload as AdminListResult<ArticleRecord>;
const deliveredRecord = <TRecord>(payload: unknown): TRecord =>
  payload as TRecord;

const deliveredArticle = (id: string): unknown => {
  if (id === "a1") {
    return { id: "a1", status: "published", title: "First" };
  }
  if (id === "broken") {
    return { id: "a2", status: "archived" };
  }
  return null;
};

const defineArticleEntity = (
  adapter: AdminCollectionAdapter<ArticleRecord, ArticleValues>
) =>
  defineAdminEntity({
    adapter,
    key: "articles",
    label: "Articles",
    parseValues: (values) => z.object({ title: z.string() }).parse(values),
    recordSchema: articleSchema,
    reference: (article) => ({ id: article.id, label: article.title }),
    singularLabel: "Article",
  });

const expectContractViolation = async (
  operation: Promise<unknown>
): Promise<void> => {
  try {
    await operation;
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(AdminDataUnavailableError);
    return;
  }
  throw new Error("Expected the adapter operation to reject.");
};

describe("defineAdminEntity record schemas", () => {
  it("delivers validated list records", async () => {
    const entity = defineArticleEntity({
      list: () =>
        Promise.resolve(
          delivered({
            items: [{ id: "a1", status: "draft", title: "First" }],
            total: 1,
          })
        ),
    });
    const result = await entity.adapter.list(listQuery, adapterRequest);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe("a1");
    expect(result.items[0]?.label).toBe("First");
    expect(result.items[0]?.data).toStrictEqual({
      id: "a1",
      status: "draft",
      title: "First",
    });
  });

  it("rejects invalid list records as adapter contract violations", async () => {
    const entity = defineArticleEntity({
      list: () =>
        Promise.resolve(
          delivered({
            items: [
              { id: "a1", status: "draft", title: "First" },
              { id: "a2", status: "archived", title: "Second" },
            ],
            total: 2,
          })
        ),
    });
    await expectContractViolation(
      entity.adapter.list(listQuery, adapterRequest)
    );
    await expect(
      entity.adapter.list(listQuery, adapterRequest)
    ).rejects.toThrow(/articles.*status/u);
  });

  it("validates get results and passes null through", async () => {
    const entity = defineArticleEntity({
      get: (id) =>
        Promise.resolve(deliveredArticle(id)).then(
          deliveredRecord<ArticleRecord | null>
        ),
      list: () => Promise.resolve(delivered({ items: [], total: 0 })),
    });
    const record = await entity.adapter.get?.("a1", adapterRequest);
    expect(record?.data).toStrictEqual({
      id: "a1",
      status: "published",
      title: "First",
    });
    await expect(
      entity.adapter.get?.("missing", adapterRequest)
    ).resolves.toBeNull();
    await expectContractViolation(
      entity.adapter.get?.("broken", adapterRequest) ?? Promise.resolve()
    );
  });

  it("validates created records after parsing mutation values", async () => {
    let received: unknown;
    const entity = defineArticleEntity({
      create: (values) => {
        received = values;
        return Promise.resolve({ id: "a9", status: "draft", title: "Created" });
      },
      list: () => Promise.resolve(delivered({ items: [], total: 0 })),
    });
    const record = await entity.adapter.create?.(
      { title: "Created" },
      adapterRequest
    );
    expect(received).toStrictEqual({ title: "Created" });
    expect(record?.data).toStrictEqual({
      id: "a9",
      status: "draft",
      title: "Created",
    });
  });

  it("rejects schema-invalid created records", async () => {
    const entity = defineArticleEntity({
      create: () =>
        Promise.resolve(
          deliveredRecord({ id: "a9", status: "archived", title: "Created" })
        ),
      list: () => Promise.resolve(delivered({ items: [], total: 0 })),
    });
    await expect(
      entity.adapter.create?.({ title: "Created" }, adapterRequest)
    ).rejects.toThrow(/articles.*status/u);
    await expectContractViolation(
      entity.adapter.create?.({ title: "Created" }, adapterRequest) ??
        Promise.resolve()
    );
  });

  it("validates updated records and acknowledges undefined results", async () => {
    const entity = defineArticleEntity({
      list: () => Promise.resolve(delivered({ items: [], total: 0 })),
      update: () =>
        Promise.resolve(deliveredRecord<ArticleRecord | null>(null)).then(
          (record) => record ?? undefined
        ),
    });
    await expect(
      entity.adapter.update?.(
        "a1",
        { title: "T" },
        {
          ...adapterRequest,
        }
      )
    ).resolves.toBeUndefined();
    const returning = defineArticleEntity({
      list: () => Promise.resolve(delivered({ items: [], total: 0 })),
      update: () =>
        Promise.resolve({ id: "a1", status: "published", title: "Saved" }),
    });
    const record = await returning.adapter.update?.(
      "a1",
      { title: "Saved" },
      adapterRequest
    );
    expect(record?.data).toStrictEqual({
      id: "a1",
      status: "published",
      title: "Saved",
    });
    const lying = defineArticleEntity({
      list: () => Promise.resolve(delivered({ items: [], total: 0 })),
      update: () =>
        Promise.resolve(
          deliveredRecord({ id: "a1", status: "archived", title: "Saved" })
        ),
    });
    await expectContractViolation(
      lying.adapter.update?.("a1", { title: "Saved" }, adapterRequest) ??
        Promise.resolve()
    );
  });

  it("delivers schema output for transformed records", async () => {
    const countedSchema = z
      .object({ id: z.string(), revisions: z.string() })
      .transform(({ id, revisions }) => ({
        id,
        revisions: Number(revisions),
      }));
    const entity = defineAdminEntity({
      adapter: {
        list: () =>
          Promise.resolve({
            items: [{ id: "a1", revisions: "3" }],
            total: 1,
          }),
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      recordSchema: countedSchema,
      reference: (article) => ({
        id: article.id,
        label: `rev-${article.revisions}`,
      }),
      singularLabel: "Article",
    });
    const result = await entity.adapter.list(listQuery, adapterRequest);
    expect(result.items[0]?.label).toBe("rev-3");
    expect(result.items[0]?.data).toStrictEqual({ id: "a1", revisions: 3 });
  });

  it("awaits asynchronous schema refinements", async () => {
    const asyncSchema = articleSchema.refine((article) =>
      Promise.resolve(Boolean(article.title))
    );
    const entity = defineAdminEntity({
      adapter: {
        list: () =>
          Promise.resolve(
            delivered({
              items: [{ id: "a1", status: "draft", title: "First" }],
              total: 1,
            })
          ),
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      recordSchema: asyncSchema,
      reference: (article) => ({ id: article.id, label: article.title }),
      singularLabel: "Article",
    });
    await expect(
      entity.adapter.list(listQuery, adapterRequest)
    ).resolves.toMatchObject({ total: 1 });
    const rejecting = defineAdminEntity({
      adapter: {
        list: () =>
          Promise.resolve(
            delivered({
              items: [{ id: "a1", status: "draft", title: "" }],
              total: 1,
            })
          ),
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => z.object({ title: z.string() }).parse(values),
      recordSchema: asyncSchema,
      reference: (article) => ({ id: article.id, label: article.title }),
      singularLabel: "Article",
    });
    await expectContractViolation(
      rejecting.adapter.list(listQuery, adapterRequest)
    );
  });

  it("stores the registered schema on the definition", () => {
    const entity = defineArticleEntity({
      list: () => Promise.resolve(delivered({ items: [], total: 0 })),
    });
    expect(entity.recordSchema).toBe(articleSchema);
  });

  it("keeps adapter-typed registrations authoritative without a schema", async () => {
    const raw = { id: "a1", marker: Symbol("untouched") };
    const entity = defineAdminEntity<{ id: string; marker: symbol }, unknown>({
      adapter: {
        list: () => Promise.resolve({ items: [raw], total: 1 }),
      },
      key: "articles",
      label: "Articles",
      parseValues: (values) => values,
      reference: (record) => ({ id: record.id, label: record.id }),
      singularLabel: "Article",
    });
    const result = await entity.adapter.list(listQuery, adapterRequest);
    expect(result.items[0]?.data).toBe(raw);
    expect(entity.recordSchema).toBeUndefined();
  });
});

describe(parseAdminRecord, () => {
  it("describes failing paths in the thrown error", async () => {
    await expect(
      parseAdminRecord(
        articleSchema,
        { id: 1, status: "archived", title: "T" },
        "articles"
      )
    ).rejects.toThrow(/articles.*id.*status/u);
  });

  it("returns the parsed value for valid records", async () => {
    const record = await parseAdminRecord(
      articleSchema,
      {
        id: "a1",
        status: "draft",
        title: "First",
      },
      "articles"
    );
    expect(record).toStrictEqual({ id: "a1", status: "draft", title: "First" });
  });
});
