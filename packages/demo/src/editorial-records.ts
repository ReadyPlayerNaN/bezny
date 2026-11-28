import { isEditorialContentLocale } from "./editorial-content.js";
import type {
  EditorialContentLocale,
  EditorialContentTranslations,
} from "./editorial-content.js";

export interface EditorialRecord {
  id: string;
  title: string;
  body: string;
  published: boolean;
  sourceLocale?: EditorialContentLocale;
  content?: EditorialContentTranslations;
  contributorId?: string;
  sectionId?: string;
  relatedPageId?: string;
  relationships?: readonly EditorialRelationship[];
}
export interface EditorialValues {
  title: string;
  body: string;
  published: boolean;
  contentLocale?: EditorialContentLocale;
  contributorId?: string;
  sectionId?: string;
  relatedPageId?: string;
}
export interface EditorialRelationship {
  entity: string;
  id: string;
  label: string;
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
export const isEditorialRecord = (value: unknown): value is EditorialRecord =>
  typeof value === "object" &&
  value !== null &&
  "id" in value &&
  typeof value.id === "string" &&
  "title" in value &&
  typeof value.title === "string" &&
  "body" in value &&
  typeof value.body === "string" &&
  "published" in value &&
  typeof value.published === "boolean";
export const parseEditorialRecord = (value: unknown): EditorialRecord => {
  if (!isEditorialRecord(value)) {
    throw new Error("Invalid editorial record returned by the adapter.");
  }
  return value;
};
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
