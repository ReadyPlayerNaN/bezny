// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, it, expect } from "vitest";

import { PasswordInput } from "../src/index.js";

describe(PasswordInput, () => {
  afterEach(cleanup);

  it("keeps form data intact through keyboard reveal and hide", async () => {
    const user = userEvent.setup();
    render(
      <form aria-label="Access">
        <PasswordInput
          name="key"
          aria-label="Token"
          visibilityLabel="Show key"
        />
      </form>
    );
    const input = screen.getByLabelText<HTMLInputElement>("Token");
    expect(input.type).toBe("password");
    await user.type(input, "abc");
    await user.tab();
    await user.keyboard(" ");
    expect(input.type).toBe("text");
    expect(
      new FormData(screen.getByRole<HTMLFormElement>("form")).get("key")
    ).toBe("abc");
    await user.keyboard(" ");
    expect(input.type).toBe("password");
  });
});
