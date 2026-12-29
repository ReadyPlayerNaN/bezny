// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { BreadcrumbItem, Breadcrumbs } from "../src/index.js";

describe(Breadcrumbs, () => {
  afterEach(cleanup);

  it("renders a named ordered trail, with native links and a current page", async () => {
    const user = userEvent.setup();
    render(
      <Breadcrumbs aria-label="Location">
        <BreadcrumbItem>
          <a href="/">Home</a>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <a href="/articles">Articles</a>
        </BreadcrumbItem>
        <BreadcrumbItem>Editorial notes</BreadcrumbItem>
      </Breadcrumbs>
    );
    const list = within(
      screen.getByRole("navigation", { name: "Location" })
    ).getByRole("list");
    const items = within(list).getAllByRole("listitem");
    expect(list.tagName).toBe("OL");
    expect(
      items.map((item) => item.getAttribute("aria-current"))
    ).toStrictEqual([null, null, "page"]);
    expect(list.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(3);
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "Home" })
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "Articles" })
    );
  });

  it("does not render a landmark for an empty trail", () => {
    render(<Breadcrumbs>{null}</Breadcrumbs>);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("marks the last rendered item when optional trailing children are absent", () => {
    render(
      <Breadcrumbs>
        <BreadcrumbItem>Home</BreadcrumbItem>
        {null}
      </Breadcrumbs>
    );
    expect(
      within(screen.getByRole("navigation", { name: "Breadcrumb" }))
        .getByRole("listitem")
        .getAttribute("aria-current")
    ).toBe("page");
  });
});
