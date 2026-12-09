import { z } from "zod";

import {
  isEditorialContentLocale,
  editorialContentLocales,
  editorialContentTranslationsSchema,
} from "./editorial-content.js";
import type { EditorialContentLocale } from "./editorial-content.js";

export interface EditorialValues {
  title: string;
  body: string;
  published: boolean;
  contentLocale?: EditorialContentLocale;
  contributorId?: string;
  sectionId?: string;
  relatedPageId?: string;
}
export const editorialAssignments = {
  contributorId: "contributors",
  relatedPageId: "pages",
  sectionId: "sections",
} as const;
export type EditorialAssignment = keyof typeof editorialAssignments;
export const editorialTextLimits = { body: 10_000, title: 200 };
export const editorialResources = [
  { key: "articles", label: "Articles", singularLabel: "Article" },
  { key: "pages", label: "Pages", singularLabel: "Page" },
  { key: "contributors", label: "Contributors", singularLabel: "Contributor" },
  { key: "sections", label: "Sections", singularLabel: "Section" },
] as const;
export const isEditorialResource = (
  value: unknown
): value is (typeof editorialResources)[number]["key"] =>
  editorialResources.some(({ key }) => key === value);

/** One back-reference from a record to a related editorial record. */
export const editorialRelationshipSchema = z.object({
  entity: z.string(),
  id: z.string(),
  label: z.string(),
});
export type EditorialRelationship = z.output<
  typeof editorialRelationshipSchema
>;

/**
 * Record schemas are the source of truth for entity records: the admin
 * boundary validates every backend response against them, and registration
 * callbacks receive the validated output types. The shared base models what
 * every editorial resource delivers; articles extend it with their
 * assignment fields. Records also carry localized content and
 * relationships that never appear in mutation values.
 */
export const editorialBaseRecordSchema = z.object({
  body: z.string(),
  content: editorialContentTranslationsSchema.optional(),
  id: z.string(),
  published: z.boolean(),
  relationships: z.array(editorialRelationshipSchema).optional(),
  sourceLocale: z.enum(editorialContentLocales).optional(),
  title: z.string(),
});
export type EditorialArticleRecord = z.output<
  typeof editorialArticleRecordSchema
>;

/**
 * What the editorial backend may deliver for any resource. The shared wire
 * shape carries the base record plus the article assignment identifiers,
 * which only articles actually populate.
 */
export type EditorialRecord = z.output<typeof editorialBaseRecordSchema> &
  Partial<Pick<EditorialArticleRecord, EditorialAssignment>>;

export const editorialArticleRecordSchema = editorialBaseRecordSchema.extend({
  contributorId: z.string().optional(),
  relatedPageId: z.string().optional(),
  sectionId: z.string().optional(),
});
export const editorialPageRecordSchema = editorialBaseRecordSchema;
export const editorialContributorRecordSchema = editorialBaseRecordSchema;
export const editorialSectionRecordSchema = editorialBaseRecordSchema;

export const editorialRecordSchemas = {
  articles: editorialArticleRecordSchema,
  contributors: editorialContributorRecordSchema,
  pages: editorialPageRecordSchema,
  sections: editorialSectionRecordSchema,
} as const;

const assignmentIdPattern = /^[1-9]\d{0,8}$/u;
const readAssignmentFields = (value: object) => {
  const assignments: Partial<Pick<EditorialValues, EditorialAssignment>> = {};
  for (const key of Object.keys(
    editorialAssignments
  ) as EditorialAssignment[]) {
    const id: unknown = Object.getOwnPropertyDescriptor(value, key)?.value;
    if (id === undefined) {
      continue;
    }
    if (
      typeof id !== "string" ||
      (id !== "" && !assignmentIdPattern.test(id))
    ) {
      throw new Error("Invalid editorial assignment.");
    }
    assignments[key] = id;
  }
  return assignments;
};
export const parseEditorialValues = (value: unknown): EditorialValues => {
  if (
    typeof value !== "object" ||
    value === null ||
    !("title" in value) ||
    typeof value.title !== "string" ||
    !("body" in value) ||
    typeof value.body !== "string" ||
    !("published" in value) ||
    typeof value.published !== "boolean"
  ) {
    throw new Error("Invalid editorial form values.");
  }
  const title = value.title.trim();
  const body = value.body.trim();
  if (
    !title ||
    !body ||
    title.length > editorialTextLimits.title ||
    body.length > editorialTextLimits.body
  ) {
    throw new TypeError(
      "Editorial text is empty or exceeds the configured length limit."
    );
  }
  const contentLocale = "contentLocale" in value ? value.contentLocale : "en";
  if (!isEditorialContentLocale(contentLocale)) {
    throw new TypeError("Unsupported content language.");
  }
  const parsed: EditorialValues = {
    body,
    contentLocale,
    published: value.published,
    title,
  };
  return { ...parsed, ...readAssignmentFields(value) };
};
export interface EditorialNotice {
  key: "created" | "updated" | "deleted";
  entity: string;
  count: number;
}
