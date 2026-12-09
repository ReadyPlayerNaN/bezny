import { Component, createElement } from "react";
import { expectTypeOf } from "vitest";
import { z } from "zod";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import type {
  AdminCollectionAdapter,
  AdminEntityDetailConfiguration,
  AdminEntityDefinition,
  AdminListResult,
  AdminRecordSchema,
  AdminSchemaBackedEntityConfiguration,
} from "../src/admin-data-adapter.js";

const articleSchema = z.object({
  id: z.string(),
  status: z.enum(["draft", "published"]),
  title: z.string(),
});

const revisionsSchema = z
  .object({ id: z.string(), revisions: z.string() })
  .transform(({ id, revisions }) => ({ id, revisions: Number(revisions) }));

// Zod schemas satisfy the structural record schema contract.
const schemaProbe: AdminRecordSchema = articleSchema;
expectTypeOf(schemaProbe).not.toBeNever();

const articleAdapter: AdminCollectionAdapter<
  z.input<typeof articleSchema>,
  { title: string }
> = {
  list: () =>
    Promise.resolve({
      items: [{ id: "a1", status: "draft", title: "First" }],
      total: 1,
    }),
};

const revisionsAdapter: AdminCollectionAdapter<
  z.input<typeof revisionsSchema>,
  { title: string }
> = {
  list: () =>
    Promise.resolve({ items: [{ id: "a1", revisions: "3" }], total: 1 }),
};

// Schema-backed registration: callbacks receive schema output types.
defineAdminEntity({
  adapter: articleAdapter,
  columns: [
    {
      key: "status",
      label: "Status",
      render: (record, view) => {
        expectTypeOf(record.title).toEqualTypeOf<string>();
        expectTypeOf(record.status).toEqualTypeOf<"draft" | "published">();
        expectTypeOf(view).toEqualTypeOf<"list" | "detail" | undefined>();
        return record.status;
      },
    },
  ],
  form: {
    canSubmit: (scope) => {
      expectTypeOf(scope.record?.status).toEqualTypeOf<
        "draft" | "published" | undefined
      >();
      return Boolean(scope.record);
    },
    fields: [
      {
        deriveValues: (values, record) => {
          expectTypeOf(values).toMatchTypeOf<
            Record<string, string | number | boolean>
          >();
          expectTypeOf(record?.status).toEqualTypeOf<
            "draft" | "published" | undefined
          >();
          return record ? { status: record.status } : {};
        },
        key: "status",
        label: "Status",
      },
    ],
    readValues: (record) => {
      expectTypeOf(record.status).toEqualTypeOf<"draft" | "published">();
      return { status: record.status };
    },
  },
  isMutationAvailable: (scope) => {
    expectTypeOf(scope.view).toEqualTypeOf<"create" | "update">();
    expectTypeOf(scope.record?.data.status).toEqualTypeOf<
      "draft" | "published" | undefined
    >();
    return true;
  },
  key: "articles",
  label: "Articles",
  parseValues: () => ({ title: "Parsed" }),
  recordSchema: articleSchema,
  reference: (article) => {
    expectTypeOf(article.id).toEqualTypeOf<string>();
    expectTypeOf(article.status).toEqualTypeOf<"draft" | "published">();
    return { id: article.id, label: article.title };
  },
  singularLabel: "Article",
});

// Transformed schemas: adapters deliver the input type, callbacks the output type.
defineAdminEntity({
  adapter: revisionsAdapter,
  key: "articles",
  label: "Articles",
  parseValues: () => ({ title: "Parsed" }),
  recordSchema: revisionsSchema,
  reference: (record) => {
    expectTypeOf(record.revisions).toEqualTypeOf<number>();
    return { id: record.id, label: String(record.revisions) };
  },
  singularLabel: "Article",
});

// Schema-less registrations keep adapter-typed callbacks.
defineAdminEntity<{ id: string }, unknown>({
  adapter: {
    list: () => Promise.resolve({ items: [{ id: "a1" }], total: 1 }),
  },
  key: "articles",
  label: "Articles",
  parseValues: (values) => values,
  reference: (record) => {
    expectTypeOf(record.id).toEqualTypeOf<string>();
    return { id: record.id, label: record.id };
  },
  singularLabel: "Article",
});

// Registered definitions remain erased at the public boundary.
const erasedEntity: AdminEntityDefinition = defineAdminEntity({
  adapter: articleAdapter,
  key: "articles",
  label: "Articles",
  parseValues: () => ({ title: "Parsed" }),
  recordSchema: articleSchema,
  reference: (article) => ({ id: article.id, label: article.title }),
  singularLabel: "Article",
});
expectTypeOf(erasedEntity.recordSchema).toEqualTypeOf<
  AdminRecordSchema | undefined
>();

/** Schema-backed configuration shape used to assert individual member types. */
type ArticleConfiguration = AdminSchemaBackedEntityConfiguration<
  typeof articleSchema,
  { title: string }
>;

// Unknown record properties are rejected in references.
const invalidReference: ArticleConfiguration["reference"] =
  // @ts-expect-error unknown record properties are rejected
  (article) => ({ id: article.id, label: article.missing });

// Unknown record properties are rejected in columns.
const invalidColumns: ArticleConfiguration["columns"] = [
  {
    key: "status",
    label: "Status",
    // @ts-expect-error unknown record properties are rejected
    render: (record) => record.headline,
  },
];

// Adapter records must satisfy the schema input type.
const invalidAdapter: ArticleConfiguration["adapter"] = {
  list: () => {
    const result: AdminListResult<z.input<typeof articleSchema>> = {
      // @ts-expect-error adapter records must satisfy the schema input type
      items: [{ id: "a1", status: "archived", title: "First" }],
      total: 1,
    };
    return Promise.resolve(result);
  },
};

void [invalidReference, invalidColumns, invalidAdapter];

type ArticleRecord = z.infer<typeof articleSchema>;

// Narrowing callback parameter types beyond the schema guarantee is
// rejected: strict registration signatures, bivariance only on the erased
// AdminEntityDefinition boundary.
const narrowedColumn: ArticleConfiguration["columns"] = [
  {
    key: "status",
    label: "Status",
    // @ts-expect-error narrowed record parameters are rejected
    render: (record: ArticleRecord & { headline: string }) => record.headline,
  },
];

const narrowedForm: NonNullable<ArticleConfiguration["form"]> = {
  fields: [
    {
      key: "status",
      label: "Status",
      // @ts-expect-error derivation callbacks cannot require a record; it is
      // absent while creating
      deriveValues: async (values, record: ArticleRecord) => ({}),
    },
  ],
  // @ts-expect-error narrowed projection parameters are rejected
  readValues: (record: ArticleRecord & { headline: string }) => ({
    title: record.title,
  }),
};

const detailFields: NonNullable<
  AdminEntityDetailConfiguration<ArticleRecord>["fields"]
> = {
  status: {
    // @ts-expect-error narrowed render parameters are rejected
    render: (value: string & { tag: string }) => value,
  },
  title: {
    // @ts-expect-error narrowed component props are rejected
    component: (props: {
      value: string;
      record: ArticleRecord & { headline: string };
    }) => null,
  },
};

// Class components are rejected: the component slot is a strict function
// signature owned by the framework's mounting seam.
class LegacyBadge extends Component<{
  value: "draft" | "published";
  record: ArticleRecord;
}> {
  render() {
    return createElement("strong", null, this.props.value);
  }
}
const classComponentDetail: NonNullable<
  AdminEntityDetailConfiguration<ArticleRecord>["fields"]
> = {
  status: {
    // @ts-expect-error class components are rejected
    component: LegacyBadge,
  },
};

// Unknown detail keys are compile errors.
const unknownKeyDetail: NonNullable<
  AdminEntityDetailConfiguration<ArticleRecord>["fields"]
> = {
  // @ts-expect-error unknown record properties are rejected
  sttatus: { render: (value) => value },
};

void [
  narrowedColumn,
  narrowedForm,
  detailFields,
  classComponentDetail,
  unknownKeyDetail,
];
