import { createMemoryHistory } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { createDemoApplication } from "../src/demo-application.js";
import { createEditorialRepository } from "../src/editorial-backend-repository.js";
import { editorialTextLimits } from "../src/editorial-records.js";

describe("editorial adapter lifecycle", () => {
  it("bounds the demo backend's record count and releases all data on disposal", async () => {
    const repository = createEditorialRepository();
    const adapter = repository.adapter("articles");
    const request = { signal: new AbortController().signal };
    if (!adapter.create) {
      throw new Error("Expected writable demo adapter.");
    }
    const remaining =
      repository.diagnostics().maxRecords - repository.diagnostics().records;
    await Promise.all(
      Array.from({ length: remaining }, (_, index) =>
        adapter.create?.(
          { body: "Example", published: false, title: `Record ${index}` },
          request
        )
      )
    );
    expect(repository.diagnostics().records).toBe(
      repository.diagnostics().maxRecords
    );
    await expect(
      adapter.create(
        { body: "Example", published: false, title: "Overflow" },
        request
      )
    ).rejects.toThrow("bounded demo backend is full");
    repository.dispose();
    repository.dispose();
    expect(repository.diagnostics()).toMatchObject({
      disposed: true,
      records: 0,
    });
  });

  it("tracks per-entity revisions that reset on disposal", async () => {
    const repository = createEditorialRepository();
    const adapter = repository.adapter("articles");
    const request = { signal: new AbortController().signal };
    const before = repository.revision("articles");
    if (!adapter.create) {
      throw new Error("Expected writable demo adapter.");
    }
    await adapter.create(
      { body: "Example", published: false, title: "Revisioned" },
      request
    );
    expect(repository.revision("articles")).toBe(before + 1);
    expect(repository.revision("contributors")).toBe(0);
    repository.dispose();
    expect(repository.revision("articles")).toBe(0);
  });

  it("bounds field lengths independently of frontend form validation", async () => {
    const repository = createEditorialRepository();
    const adapter = repository.adapter("articles");
    const initialRecords = repository.diagnostics().records;
    if (!adapter.create) {
      throw new Error("Expected writable demo adapter.");
    }
    await expect(
      adapter.create(
        {
          body: "Body",
          published: false,
          title: "x".repeat(editorialTextLimits.title + 1),
        },
        { signal: new AbortController().signal }
      )
    ).rejects.toThrow("configured length limit");
    expect(repository.diagnostics().records).toBe(initialRecords);
    repository.dispose();
  });

  it("disconnects the client through the public application lifecycle", async () => {
    const application = createDemoApplication(
      createMemoryHistory({ initialEntries: ["/articles"] })
    );
    application.dispose();
    application.dispose();
    await application.authenticationReady;
    expect(application.backend.diagnostics()).toMatchObject({
      disposed: true,
      pendingRequests: 0,
    });
    expect(application.session.diagnostics()).toMatchObject({
      activeRecords: 0,
      cacheEntries: 0,
      disposed: true,
      expiryScheduled: false,
      pendingRequests: 0,
    });
  });
});
