import { defineAdminEntity } from "@bezny/admin/adapters";
import type {
  AdminEntityDefinition,
  AdminFieldComponentProps,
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
import type { EditorialRelationship } from "./editorial-records.js";
import {
  editorialAssignments,
  editorialResources,
  editorialTextLimits,
  parseEditorialRecord,
  parseEditorialValues,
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

const editorialRecordLink = ({ entity, id, label }: EditorialRelationship) =>
  createElement(
    Link,
    { to: `/${encodeURIComponent(entity)}/${encodeURIComponent(id)}` },
    label
  );

const narrativeLabels: Partial<Record<string, string>> = {
  contributors: "editorial:contributorRole",
  sections: "editorial:deskDescription",
};

/** All CRUD pages, fields, commands and confirmation UI come from registration. */
export const createEditorialEntities = (
  repository: EditorialRepositoryClient,
  translations: i18n
): AdminEntityDefinition[] => {
  const contentLocale = () =>
    isEditorialContentLocale(translations.resolvedLanguage)
      ? translations.resolvedLanguage
      : "en";
  const assignmentFields = Object.entries(editorialAssignments).map(
    ([key, entity]) => ({
      component: (props: AdminFieldComponentProps) =>
        createElement(EditorialAssignmentField, {
          ...props,
          entity,
          repository,
        }),
      key,
      label: key,
      labelKey: `editorial:assignment.${key}`,
    })
  );
  return editorialResources.map((resource) => {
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
          render: (data, view) => {
            const { body } = parseEditorialRecord(data);
            return view === "list" ? editorialSummary(body) : body;
          },
        },
        {
          key: "published",
          label: "Status",
          labelKey: "editorial:status",
          render: (data) => {
            const { published } = parseEditorialRecord(data);
            return createElement(
              Badge,
              { type: published ? "success" : "neutral" },
              translations.t(published ? activeLabel : inactiveLabel)
            );
          },
        },
        ...(resource.key === "articles"
          ? Object.entries(editorialAssignments).map(([key, target]) => ({
              key,
              label: key,
              labelKey: `editorial:assignment.${key}`,
              render: (data: unknown, view?: "list" | "detail") => {
                if (view !== "detail") {
                  return null;
                }
                const relation = parseEditorialRecord(data).relationships?.find(
                  ({ entity }) => entity === target
                );
                return relation
                  ? editorialRecordLink(relation)
                  : translations.t("editorial:unassigned");
              },
            }))
          : [
              {
                key: "relationships",
                label: "Articles",
                labelKey: "editorial:entities.articles.plural",
                render: (data: unknown, view?: "list" | "detail") => {
                  if (view !== "detail") {
                    return null;
                  }
                  const relationships =
                    parseEditorialRecord(data).relationships ?? [];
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
              },
            ]),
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
          ...(resource.key === "articles" && {
            contributorId: "",
            relatedPageId: "",
            sectionId: "",
          }),
        }),
        fields: [
          {
            deriveValues: async (values, data) => {
              if (
                data === undefined ||
                !isEditorialContentLocale(values.contentLocale)
              ) {
                return {};
              }
              return await readEditorialContent(
                parseEditorialRecord(data),
                values.contentLocale
              );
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
          ...(resource.key === "articles" ? assignmentFields : []),
        ],
        readValues: (data) => {
          const record = parseEditorialRecord(data);
          return {
            body: record.body,
            contentLocale: contentLocale(),
            published: record.published,
            title: record.title,
            ...(resource.key === "articles" && {
              contributorId: record.contributorId ?? "",
              relatedPageId: record.relatedPageId ?? "",
              sectionId: record.sectionId ?? "",
            }),
          };
        },
      },
      key: resource.key,
      label: resource.label,
      labelKey: `editorial:entities.${resource.key}.plural`,
      pageSize: 3,
      parseValues: parseEditorialValues,
      reference: (record) => ({ id: record.id, label: record.title }),
      singularLabel: resource.singularLabel,
      singularLabelKey: `editorial:entities.${resource.key}.singular`,
    });
  });
};
