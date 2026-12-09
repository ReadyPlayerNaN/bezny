import { defineAdminEntity } from "@bezny/admin/adapters";
import type {
  AdminEntityColumn,
  AdminEntityDefinition,
  AdminEntityField,
  AdminFieldComponentProps,
  AdminFormValues,
  AdminRecordSchemaOutput,
} from "@bezny/admin/adapters";
import { Badge } from "@bezny/base";
import { Link } from "@tanstack/react-router";
import type { i18n } from "i18next";
import { createElement } from "react";

import { EditorialAssignmentField } from "./editorial-assignment-field.js";
import {
  editorialContentLocales,
  isEditorialContentLocale,
  readEditorialContent,
} from "./editorial-content.js";
import {
  editorialAssignments,
  editorialArticleRecordSchema,
  editorialContributorRecordSchema,
  editorialPageRecordSchema,
  editorialResources,
  editorialSectionRecordSchema,
  editorialTextLimits,
  parseEditorialValues,
} from "./editorial-records.js";
import type {
  EditorialArticleRecord,
  EditorialRecord,
  editorialBaseRecordSchema,
} from "./editorial-records.js";
import type { EditorialRepositoryClient } from "./editorial-repository-client.js";

const summaryCharacterLimit = 140;
const summaryWhitespace = /\s+/gu;
const editorialSummary = (body: string) => {
  const characters = [...body.replace(summaryWhitespace, " ").trim()];
  return characters.length > summaryCharacterLimit
    ? `${characters.slice(0, summaryCharacterLimit).join("").trimEnd()}…`
    : characters.join("");
};

const contentCategory = {
  key: "content",
  label: "Content",
  labelKey: "editorial:categories.content",
};
const siteCategory = {
  key: "site",
  label: "Site",
  labelKey: "editorial:categories.site",
};

const editorialRecordLink = ({
  entity,
  id,
  label,
}: {
  entity: string;
  id: string;
  label: string;
}) =>
  createElement(
    Link,
    { to: `/${encodeURIComponent(entity)}/${encodeURIComponent(id)}` },
    label
  );

const narrativeLabels: Partial<Record<string, string>> = {
  contributors: "editorial:contributorRole",
  sections: "editorial:deskDescription",
};

/** Article assignments project into editable form values with empty defaults. */
const articleDefaultValues = (): Partial<AdminFormValues> => ({
  contributorId: "",
  relatedPageId: "",
  sectionId: "",
});
const articleReadValues = (
  record: EditorialArticleRecord
): Partial<AdminFormValues> => ({
  contributorId: record.contributorId ?? "",
  relatedPageId: record.relatedPageId ?? "",
  sectionId: record.sectionId ?? "",
});

/** All CRUD pages, fields, commands and confirmation UI come from registration. */
export const createEditorialEntities = (
  repository: EditorialRepositoryClient,
  translations: i18n
): AdminEntityDefinition[] => {
  const contentLocale = () =>
    isEditorialContentLocale(translations.resolvedLanguage)
      ? translations.resolvedLanguage
      : "en";
  const articleAssignmentFields: readonly AdminEntityField<EditorialArticleRecord>[] =
    Object.entries(editorialAssignments).map(([key, entity]) => ({
      component: (props: AdminFieldComponentProps) =>
        createElement(EditorialAssignmentField, {
          ...props,
          entity,
          repository,
        }),
      key,
      label: key,
      labelKey: `editorial:assignment.${key}`,
    }));
  const articleAssignmentColumns: readonly AdminEntityColumn<EditorialArticleRecord>[] =
    Object.entries(editorialAssignments).map(([key, target]) => ({
      key,
      label: key,
      labelKey: `editorial:assignment.${key}`,
      render: (record, view) => {
        if (view !== "detail") {
          return null;
        }
        const relation = record.relationships?.find(
          ({ entity }) => entity === target
        );
        return relation
          ? editorialRecordLink(relation)
          : translations.t("editorial:unassigned");
      },
    }));
  const relationshipsColumn: AdminEntityColumn<EditorialRecord> = {
    key: "relationships",
    label: "Articles",
    labelKey: "editorial:entities.articles.plural",
    render: (record, view) => {
      if (view !== "detail") {
        return null;
      }
      const relationships = record.relationships ?? [];
      if (relationships.length === 0) {
        return translations.t("editorial:noAssignedArticles");
      }
      return createElement(
        "ul",
        null,
        relationships.map(({ entity, id, label }) =>
          createElement(
            "li",
            { key: `${entity}:${id}` },
            editorialRecordLink({ entity, id, label })
          )
        )
      );
    },
  };

  /**
   * Register one editorial entity. The record schema drives validation at
   * the adapter boundary and types every display callback; mutation values
   * remain governed by parseEditorialValues, which need not mirror the
   * record structure.
   */
  const createEditorialEntity = <S extends typeof editorialBaseRecordSchema>(
    resource: (typeof editorialResources)[number],
    recordSchema: S,
    editorial: {
      columns?: readonly AdminEntityColumn<AdminRecordSchemaOutput<S>>[];
      defaultValues?: () => Partial<AdminFormValues>;
      fields?: readonly AdminEntityField<AdminRecordSchemaOutput<S>>[];
      readValues?: (
        record: AdminRecordSchemaOutput<S>
      ) => Partial<AdminFormValues>;
    } = {}
  ): AdminEntityDefinition => {
    const directory =
      resource.key === "contributors" || resource.key === "sections";
    const activeLabel = directory ? "editorial:active" : "editorial:published";
    const inactiveLabel = directory ? "editorial:inactive" : "editorial:draft";
    const narrativeLabel = narrativeLabels[resource.key];
    return defineAdminEntity({
      adapter: repository.adapter(resource.key),
      category:
        resource.key === "pages"
          ? [contentCategory, siteCategory]
          : [contentCategory],
      columns: [
        {
          key: "body",
          label: "Summary",
          labelKey: narrativeLabel ?? "editorial:summary",
          render: (record, view) =>
            view === "list" ? editorialSummary(record.body) : record.body,
        },
        {
          key: "published",
          label: "Status",
          labelKey: "editorial:status",
          render: (record) =>
            createElement(
              Badge,
              { type: record.published ? "success" : "neutral" },
              translations.t(record.published ? activeLabel : inactiveLabel)
            ),
        },
        ...(editorial.columns ?? []),
      ],
      filters: [
        { key: "search", label: "Search", labelKey: "editorial:search" },
        {
          key: "status",
          label: "Status",
          labelKey: "editorial:status",
          options: [
            { label: "Draft", labelKey: inactiveLabel, value: "draft" },
            {
              label: "Published",
              labelKey: activeLabel,
              value: "published",
            },
          ],
        },
      ],
      form: {
        defaultValues: () => ({
          body: "",
          contentLocale: contentLocale(),
          published: false,
          title: "",
          ...editorial.defaultValues?.(),
        }),
        fields: [
          {
            deriveValues: async (values, record) => {
              if (
                record === undefined ||
                !isEditorialContentLocale(values.contentLocale)
              ) {
                return {};
              }
              return await readEditorialContent(record, values.contentLocale);
            },
            key: "contentLocale",
            label: "Content language",
            labelKey: "editorial:contentLanguage",
            options: editorialContentLocales.map((locale) => ({
              label: locale,
              labelKey: `beznyAdmin:languages.${locale}`,
              value: locale,
            })),
            required: true,
            type: "select",
          },
          {
            key: "title",
            label: "Title",
            labelKey: "editorial:title",
            maxLength: editorialTextLimits.title,
            required: true,
          },
          {
            key: "body",
            label: "Body",
            labelKey: narrativeLabel ?? "editorial:body",
            maxLength: editorialTextLimits.body,
            required: true,
            type: "textarea",
          },
          {
            key: "published",
            label: "Published",
            labelKey: activeLabel,
            type: "checkbox",
          },
          ...(editorial.fields ?? []),
        ],
        readValues: (record) => ({
          body: record.body,
          contentLocale: contentLocale(),
          published: record.published,
          title: record.title,
          ...editorial.readValues?.(record),
        }),
      },
      key: resource.key,
      label: resource.label,
      labelKey: `editorial:entities.${resource.key}.plural`,
      pageSize: 3,
      parseValues: parseEditorialValues,
      recordSchema,
      reference: (record) => ({ id: record.id, label: record.title }),
      singularLabel: resource.singularLabel,
      singularLabelKey: `editorial:entities.${resource.key}.singular`,
    });
  };

  const [
    articlesResource,
    pagesResource,
    contributorsResource,
    sectionsResource,
  ] = editorialResources;
  return [
    createEditorialEntity(articlesResource, editorialArticleRecordSchema, {
      columns: articleAssignmentColumns,
      defaultValues: articleDefaultValues,
      fields: articleAssignmentFields,
      readValues: articleReadValues,
    }),
    createEditorialEntity(pagesResource, editorialPageRecordSchema, {
      columns: [relationshipsColumn],
    }),
    createEditorialEntity(
      contributorsResource,
      editorialContributorRecordSchema,
      {
        columns: [relationshipsColumn],
      }
    ),
    createEditorialEntity(sectionsResource, editorialSectionRecordSchema, {
      columns: [relationshipsColumn],
    }),
  ];
};
