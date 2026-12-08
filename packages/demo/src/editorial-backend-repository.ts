import type { AdminDataAdapter, AdminListQuery } from "@bezny/admin/adapters";

import { readEditorialContent } from "./editorial-content.js";
import { contributorSeeds, sectionSeeds } from "./editorial-newsroom-seeds.js";
import {
  editorialAssignments,
  parseEditorialValues,
} from "./editorial-records.js";
import type {
  EditorialAssignment,
  EditorialRecord,
  EditorialValues,
} from "./editorial-records.js";

const articleSeeds: EditorialRecord[] = [
  {
    body: "Build your administration interface from composable building blocks.",
    content: {
      ar: {
        body: "ابنِ واجهة الإدارة من مكونات قابلة لإعادة الاستخدام.",
        title: "مرحبًا ببيزني",
      },
      cs: {
        body: "Sestavte administraci z opakovaně použitelných stavebních bloků.",
        title: "Vítejte v Bezny",
      },
      en: {
        body: "Build your administration interface from composable building blocks.",
        title: "Welcome to Bezny",
      },
    },
    id: "1",
    published: true,
    title: "Welcome to Bezny",
  },
  {
    body: "Draft release brief: confirm the rollout date with engineering, collect screenshots from support, and prepare the reader-facing changelog before sign-off.",
    contributorId: "1",
    id: "2",
    published: false,
    relatedPageId: "2",
    sectionId: "1",
    title: "Planning the next release",
  },
  {
    body: "A newsroom guide to reviewing a batch of stories: verify headlines and links, check image captions, and leave a note for the assigning editor when a story is ready.",
    contributorId: "3",
    id: "3",
    published: true,
    sectionId: "2",
    title: "Working with articles",
  },
];
const eventsPage = {
  body: "Our calendar lists public newsroom events. Each listing includes venue access, registration requirements, and a contact for accommodation requests.",
  title: "Events and accessibility",
};
const pageSeeds: EditorialRecord[] = [
  {
    body: "Meet the editorial team and learn how we commission, verify, and update our reporting. For corrections, include the story URL and the passage in question.",
    id: "1",
    published: true,
    title: "About us",
  },
  {
    body: "We verify names, dates, and claims against primary sources before publication. Material changes are dated and described at the end of the story.",
    id: "2",
    published: true,
    title: "Editorial standards and corrections",
  },
  {
    body: "Pitch one specific story in under 300 words. Tell us what is new, who you would interview, and why our readers need it now. The commissioning editor replies within ten business days.",
    id: "3",
    published: true,
    title: "Pitch a story",
  },
  {
    body: "Draft for the audience team: document the weekly send schedule, where subscribers can change their preferences, and how they can report a delivery problem.",
    id: "4",
    published: false,
    title: "Newsletter subscriber help",
  },
  {
    ...eventsPage,
    content: {
      cs: {
        body: "V kalendáři najdete veřejné akce redakce. U každé uvádíme dostupnost místa, podmínky registrace a kontakt pro žádosti o asistenci.",
        title: "Akce a přístupnost",
      },
      en: eventsPage,
    },
    id: "5",
    published: true,
  },
  {
    body: "Draft checklist: confirm replay rights and caption availability before publishing the archive. Each entry should list speakers, date, and a transcript or recording when available.",
    id: "6",
    published: false,
    title: "Event recordings archive",
  },
  {
    body: "Send syndication requests with the story URL, intended audience, deadline, and distribution channels. Permission must be confirmed before republication.",
    id: "7",
    published: true,
    title: "Reuse and licensing",
  },
  {
    body: "Draft awaiting finance review. List the current partners, state which events they support, and explain how editorial staff retain independence.",
    id: "8",
    published: false,
    title: "Community partnerships",
  },
];
const maxDemoRecords = 200;
const project = async (
  record: EditorialRecord,
  locale: string
): Promise<EditorialRecord> => ({
  ...record,
  ...(await readEditorialContent(record, locale)),
});
const matches = (record: EditorialRecord, query: AdminListQuery) => {
  const text = query.filters.search?.toLocaleLowerCase(query.locale) ?? "";
  const { status } = query.filters;
  return (
    `${record.title} ${record.body}`
      .toLocaleLowerCase(query.locale)
      .includes(text) &&
    (status !== "published" || record.published) &&
    (status !== "draft" || !record.published)
  );
};

/** Worker-owned bounded storage. Disconnecting a client must not dispose it. */
export const createEditorialRepository = () => {
  const seeds = {
    articles: articleSeeds,
    contributors: contributorSeeds,
    pages: pageSeeds,
    sections: sectionSeeds,
  };
  // Monotonic per-entity revisions power the adapter's staleness probe.
  const revisions = new Map<string, number>();
  const bumpRevision = (key: string) => {
    revisions.set(key, (revisions.get(key) ?? 0) + 1);
  };
  const datasets = new Map(
    Object.entries(seeds).map(([key, rows]) => [
      key,
      new Map(rows.map((record) => [record.id, structuredClone(record)])),
    ])
  );
  const nextIds = new Map(
    Object.entries(seeds).map(([key, rows]) => [key, rows.length + 1])
  );
  let disposed = false;
  const dataset = (key: string) => {
    if (disposed) {
      throw new Error("Editorial repository disposed.");
    }
    const records = datasets.get(key);
    if (!records) {
      throw new Error(`Unknown editorial dataset: ${key}`);
    }
    return records;
  };
  const assignmentKeys = Object.keys(
    editorialAssignments
  ) as EditorialAssignment[];
  const assignments = (
    key: string,
    parsed: EditorialValues,
    includeClears = true
  ) => {
    const result: Partial<Pick<EditorialRecord, EditorialAssignment>> = {};
    for (const field of assignmentKeys) {
      const id = parsed[field];
      if (id !== undefined && (includeClears || id !== "")) {
        if (
          key !== "articles" ||
          (id !== "" && !dataset(editorialAssignments[field]).has(id))
        ) {
          throw new Error("Choose an existing assignment for this article.");
        }
        result[field] = id;
      }
    }
    return result;
  };
  const withRelationships = async (
    key: string,
    record: EditorialRecord,
    locale: string
  ) => {
    const linked =
      key === "articles"
        ? assignmentKeys.flatMap((field) => {
            const id = record[field];
            const entity = editorialAssignments[field];
            const target = id && dataset(entity).get(id);
            return target ? [{ entity, target }] : [];
          })
        : [...dataset("articles").values()].flatMap((target) =>
            assignmentKeys.some(
              (field) =>
                editorialAssignments[field] === key &&
                target[field] === record.id
            )
              ? [{ entity: "articles", target }]
              : []
          );
    const relationships = await Promise.all(
      linked.map(async ({ entity, target }) => {
        const translated = await project(target, locale);
        return { entity, id: target.id, label: translated.title };
      })
    );
    return {
      ...(await project(record, locale)),
      ...(relationships.length > 0 && { relationships }),
    };
  };
  const dispose = () => {
    disposed = true;
    datasets.clear();
    nextIds.clear();
    revisions.clear();
  };
  const adapter = (
    key: string
  ): AdminDataAdapter<EditorialRecord, EditorialValues> => ({
    create: async (values, { signal }) => {
      await Promise.resolve();
      signal.throwIfAborted();
      if (
        [...datasets.values()].reduce(
          (total, records) => total + records.size,
          0
        ) >= maxDemoRecords
      ) {
        throw new Error(
          "The bounded demo backend is full; delete a record first."
        );
      }
      const nextId = nextIds.get(key);
      if (nextId === undefined) {
        throw new Error(`Unknown editorial dataset: ${key}`);
      }
      const parsed = parseEditorialValues(values);
      const sourceLocale = parsed.contentLocale ?? "en";
      const record: EditorialRecord = {
        ...assignments(key, parsed, false),
        body: parsed.body,
        content: { [sourceLocale]: { body: parsed.body, title: parsed.title } },
        id: String(nextId),
        published: parsed.published,
        sourceLocale,
        title: parsed.title,
      };
      dataset(key).set(record.id, record);
      nextIds.set(key, nextId + 1);
      bumpRevision(key);
      return record;
    },
    dispose,
    get: async (id, { signal, locale = "en" }) => {
      await Promise.resolve();
      signal.throwIfAborted();
      const record = dataset(key).get(id);
      return record ? await withRelationships(key, record, locale) : null;
    },
    list: async (query, { signal }) => {
      await Promise.resolve();
      signal.throwIfAborted();
      const projected = await Promise.all(
        [...dataset(key).values()].map((record) =>
          project(record, query.locale)
        )
      );
      signal.throwIfAborted();
      const matching = projected.filter((record) => matches(record, query));
      const start = (query.page - 1) * query.pageSize;
      return {
        items: matching.slice(start, start + query.pageSize),
        total: matching.length,
      };
    },
    remove: async (ids, { signal }) => {
      await Promise.resolve();
      signal.throwIfAborted();
      const targets = new Set(ids);
      if (
        key !== "articles" &&
        [...dataset("articles").values()].some((article) =>
          assignmentKeys.some(
            (field) =>
              editorialAssignments[field] === key &&
              targets.has(article[field] ?? "")
          )
        )
      ) {
        throw new Error(
          "Remove this assignment from its articles before deleting the record."
        );
      }
      for (const id of ids) {
        dataset(key).delete(id);
      }
      bumpRevision(key);
    },
    update: async (id, values, { signal }) => {
      await Promise.resolve();
      signal.throwIfAborted();
      if (!dataset(key).has(id)) {
        throw new Error("The record no longer exists.");
      }
      const existing = dataset(key).get(id);
      if (!existing) {
        throw new Error("The record no longer exists.");
      }
      const parsed = parseEditorialValues(values);
      const contentLocale = parsed.contentLocale ?? "en";
      const sourceLocale = existing.sourceLocale ?? "en";
      const content = {
        ...(existing.content ?? {
          [sourceLocale]: { body: existing.body, title: existing.title },
        }),
        [contentLocale]: { body: parsed.body, title: parsed.title },
      };
      const record: EditorialRecord = {
        ...existing,
        ...assignments(key, parsed),
        content,
        published: parsed.published,
        sourceLocale,
        ...(contentLocale === sourceLocale
          ? { body: parsed.body, title: parsed.title }
          : {}),
      };
      dataset(key).set(id, record);
      bumpRevision(key);
      return record;
    },
  });
  return {
    adapter,
    diagnostics: () => ({
      disposed,
      maxRecords: maxDemoRecords,
      records: [...datasets.values()].reduce(
        (total, records) => total + records.size,
        0
      ),
    }),
    dispose,
    inspect: (key: string) => [...dataset(key).values()],
    revision: (entity: string) => revisions.get(entity) ?? 0,
  };
};
export type EditorialRepository = ReturnType<typeof createEditorialRepository>;
