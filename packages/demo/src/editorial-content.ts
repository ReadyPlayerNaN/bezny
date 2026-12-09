import { createInstance } from "i18next";
import { z } from "zod";

export const editorialContentLocales = ["en", "cs", "ar"] as const;
export type EditorialContentLocale = (typeof editorialContentLocales)[number];

/** One localized title/body pair stored alongside the source record. */
export const editorialContentEntrySchema = z.object({
  body: z.string(),
  title: z.string(),
});
export type EditorialContent = z.output<typeof editorialContentEntrySchema>;

/** Localized record content keyed by the supported editorial content locales. */
export const editorialContentTranslationsSchema = z.object({
  ar: editorialContentEntrySchema.optional(),
  cs: editorialContentEntrySchema.optional(),
  en: editorialContentEntrySchema.optional(),
});
export type EditorialContentTranslations = z.output<
  typeof editorialContentTranslationsSchema
>;

export const isEditorialContentLocale = (
  value: unknown
): value is EditorialContentLocale =>
  value === "en" || value === "cs" || value === "ar";

/** Content resources are per-record and ephemeral, never added to the long-lived UI resource store. */
export const readEditorialContent = async (
  record: {
    title: string;
    body: string;
    content?: EditorialContentTranslations | undefined;
    sourceLocale?: EditorialContentLocale | undefined;
  },
  locale: string
): Promise<EditorialContent> => {
  const sourceLocale = record.sourceLocale ?? "en";
  const translations = record.content ?? {
    [sourceLocale]: { body: record.body, title: record.title },
  };
  const resources = Object.fromEntries(
    Object.entries(translations)
      .filter(
        (entry): entry is [string, EditorialContent] => entry[1] !== undefined
      )
      .map(([language, content]) => [language, { content }])
  );
  const instance = createInstance();
  await instance.init({
    defaultNS: "content",
    fallbackLng: ["en", sourceLocale],
    initAsync: false,
    interpolation: { escapeValue: false },
    lng: locale,
    resources,
  });
  return {
    body: instance.t("body", { skipInterpolation: true }),
    title: instance.t("title", { skipInterpolation: true }),
  };
};
