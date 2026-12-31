# Spock specs

Read `pnpm exec spock skill` for the installed language and workflow reference. Place project models here as `.spock` files, then run `pnpm exec spock spec/` from the repository root.

`entity-row-bulk.spock` models two host-selected rows and one explicit bulk command. To replay menu dismissal, rejection, retry and confirmation cancellation against the real component, run `pnpm --filter @bezny/base exec vitest run test/entity-row-bulk-trace.test.tsx`. The trace observes both checkboxes, menu, error, confirmation and selection-clear requests after each settled action; it does not model overlapping requests or uncontrolled selection.
