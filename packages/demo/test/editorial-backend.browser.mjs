/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals -- Exercise real SharedWorkers and the production UI in Chromium. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { preview } from "vite";

const connectDevtools = async (url) => {
  const socket = new WebSocket(url);
  await once(socket, "open");
  const pending = new Map();
  const restoreTimeline = [];
  const traceComplete = Promise.withResolvers();
  let nextId = 0;
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Tracing.dataCollected") {
      for (const { name, ts, pid, tid } of message.params.value) {
        if (
          /^editorial\.restore\.\d+\.(?:send|receive|restored|reply|timeout)$/u.test(
            name
          )
        ) {
          restoreTimeline.push({ name, pid, tid, ts });
        }
      }
    } else if (message.method === "Tracing.tracingComplete") {
      traceComplete.resolve();
    }
    const request = pending.get(message.id);
    if (!request) {
      return;
    }
    pending.delete(message.id);
    clearTimeout(request.timeout);
    if (message.error) {
      request.reject(new Error(JSON.stringify(message.error)));
    } else {
      request.resolve(message.result);
    }
  });
  const send = (method, params, sessionId) => {
    nextId += 1;
    const id = nextId;
    const { promise, resolve, reject } = Promise.withResolvers();
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`DevTools timed out: ${method}`));
    }, 10_000);
    pending.set(id, { reject, resolve, timeout });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
    return promise;
  };
  return {
    close: () => {
      for (const request of pending.values()) {
        clearTimeout(request.timeout);
        request.reject(new Error("DevTools closed"));
      }
      pending.clear();
      socket.close();
    },
    finishRestoreTrace: async () => {
      await send("Tracing.end");
      await traceComplete.promise;
      return restoreTimeline.toSorted((a, b) => a.ts - b.ts);
    },
    send,
    startRestoreTrace: () =>
      send("Tracing.start", {
        categories: "blink.user_timing",
        transferMode: "ReportEvents",
      }),
  };
};

const openPage = async (devtools) => {
  const { targetId } = await devtools.send("Target.createTarget", {
    url: "about:blank",
  });
  const { sessionId } = await devtools.send("Target.attachToTarget", {
    flatten: true,
    targetId,
  });
  const send = (method, params) => devtools.send(method, params, sessionId);
  await send("Page.enable");
  const evaluate = async (expression) => {
    const response = await send("Runtime.evaluate", {
      awaitPromise: true,
      expression,
      returnByValue: true,
    });
    assert.equal(
      response.exceptionDetails,
      undefined,
      JSON.stringify(response.exceptionDetails)
    );
    return response.result.value;
  };
  const waitFor = async (expression) => {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- Poll the real browser until its async UI settles.
      if (await evaluate(expression)) {
        return;
      }
      // oxlint-disable-next-line eslint/no-await-in-loop -- Do not busy-spin the browser.
      await delay(50);
    }
    assert.fail(
      `Browser condition timed out: ${expression}\n${await evaluate("document.body.innerText")}`
    );
  };
  return { evaluate, send, targetId, waitFor };
};

const readSessionSnapshot = (page) =>
  page.evaluate(`(async () => {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open('bezny-demo-auth', 1);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction('sessions').objectStore('sessions').get('active');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
})()`);

const waitForWorkerExit = async (devtools, workerId) => {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- Verify the old worker stopped before opening another client.
    const { targetInfos } = await devtools.send("Target.getTargets");
    if (!targetInfos.some(({ targetId }) => targetId === workerId)) {
      return;
    }
    // oxlint-disable-next-line eslint/no-await-in-loop -- Avoid busy-spinning DevTools.
    await delay(50);
  }
  assert.fail("The SharedWorker did not stop after its last tab closed");
};

const pressKey = async (page, key, windowsVirtualKeyCode) => {
  const params = { code: key, key, windowsVirtualKeyCode };
  await page.send("Input.dispatchKeyEvent", {
    ...params,
    ...(key === "Enter" ? { text: "\r", unmodifiedText: "\r" } : {}),
    type: "keyDown",
  });
  await page.send("Input.dispatchKeyEvent", { ...params, type: "keyUp" });
};

const login = async (page) => {
  await page.waitFor(
    `document.querySelector('button[aria-label="Google"]') !== null`
  );
  await page.evaluate(
    `document.querySelector('button[aria-label="Google"]').click()`
  );
  await page.waitFor(
    "document.querySelector('[aria-label=\"Account menu\"]') !== null"
  );
};

// Run after `pnpm --filter @bezny/demo build`; no automation dependency is needed.
test(
  "production SharedWorker shares edits across tabs, survives reload/disconnect, and reports unsupported browsers",
  { timeout: 60_000 },
  async (context) => {
    const directory = await mkdtemp(
      path.join(tmpdir(), "bezny-shared-worker-")
    );
    const server = await preview({
      configFile: false,
      preview: { host: "127.0.0.1", port: 0 },
      root: fileURLToPath(new URL("../", import.meta.url)),
    });
    const address = server.httpServer.address();
    const origin = `http://127.0.0.1:${address.port}`;
    const browser = spawn(
      process.env.CHROMIUM_PATH ?? "chromium",
      [
        "--headless",
        "--no-sandbox",
        "--disable-gpu",
        "--no-first-run",
        "--remote-debugging-port=0",
        `--user-data-dir=${directory}`,
        "about:blank",
      ],
      { stdio: ["ignore", "ignore", "pipe"] }
    );
    let devtools;
    context.after(async () => {
      if (devtools && process.env.VITE_EDITORIAL_RESTORE_TRACE === "1") {
        context.diagnostic(JSON.stringify(await devtools.finishRestoreTrace()));
      }
      devtools?.close();
      if (
        browser.pid &&
        browser.exitCode === null &&
        browser.signalCode === null
      ) {
        const exited = once(browser, "exit");
        browser.kill();
        await exited;
      }
      server.httpServer.closeAllConnections();
      const closed = Promise.withResolvers();
      server.httpServer.close(closed.resolve);
      await closed.promise;
      // Chromium children may finish profile writes just after the parent exits.
      await rm(directory, {
        force: true,
        maxRetries: 5,
        recursive: true,
        retryDelay: 100,
      });
    });
    const endpoint = Promise.withResolvers();
    const startupTimeout = setTimeout(
      () => endpoint.reject(new Error("Chromium did not start")),
      10_000
    );
    let stderr = "";
    browser.on("error", endpoint.reject);
    browser.stderr.on("data", (data) => {
      stderr += data;
      const match = stderr.match(/DevTools listening on (?<url>ws:\/\/\S+)/u);
      if (match) {
        endpoint.resolve(match.groups.url);
      }
    });
    try {
      devtools = await connectDevtools(await endpoint.promise);
      if (process.env.VITE_EDITORIAL_RESTORE_TRACE === "1") {
        await devtools.startRestoreTrace();
      }
    } finally {
      clearTimeout(startupTimeout);
    }
    const first = await openPage(devtools);
    // Observe the transient loading screen in-page. Holding the restore message
    // until the driver polls would spend the real client's request deadline.
    const restoreObserver = await first.send(
      "Page.addScriptToEvaluateOnNewDocument",
      {
        source: `(() => {
        const observer = new MutationObserver(() => {
          const status = document.querySelector('main output');
          if (status?.textContent === 'Restoring session…' && status.getClientRects().length > 0 && !document.querySelector('form')) {
            window.observedEditorialRestore = true;
            observer.disconnect();
          }
        });
        observer.observe(document, { childList: true, subtree: true, characterData: true });
      })()`,
      }
    );
    await first.send("Page.navigate", { url: `${origin}/articles` });
    await first.waitFor("window.observedEditorialRestore === true");
    await first.send("Page.removeScriptToEvaluateOnNewDocument", {
      identifier: restoreObserver.identifier,
    });
    await first.waitFor(
      `document.querySelector('button[aria-label="Google"]') !== null`
    );
    // A first visit has no session to restore. Persist only after sign-in.
    assert.equal(
      await first.evaluate(
        "(async () => (await indexedDB.databases()).some(db => db.name === 'bezny-demo-auth'))()"
      ),
      false
    );
    await login(first);
    assert.equal(
      await first.evaluate(
        "document.body.textContent.includes('Restoring session…')"
      ),
      false
    );
    await first.waitFor(
      "document.querySelectorAll('[data-admin-record-summary]').length >= 2"
    );
    for (const width of [800, 1023, 1024, 1440]) {
      // oxlint-disable-next-line no-await-in-loop -- Resize and measure the same page sequentially.
      await first.send("Emulation.setDeviceMetricsOverride", {
        deviceScaleFactor: 1,
        height: 900,
        mobile: false,
        width,
      });
      // oxlint-disable-next-line no-await-in-loop -- Wait for the resize before reading computed layout.
      await first.waitFor(`innerWidth === ${width}`);
      // oxlint-disable-next-line no-await-in-loop -- Capture each breakpoint before changing it.
      const positions = await first.evaluate(`(() => {
        document.querySelector('[data-selection-control]').focus({ preventScroll: true });
        return [...document.querySelectorAll('[data-admin-record-summary] [data-admin-column=published]')].map((cell) => Math.round(cell.getBoundingClientRect().right));
      })()`);
      assert.ok(
        positions.length >= 2 && new Set(positions).size === 1,
        `${width}px: ${positions.join(", ")}`
      );
    }
    await first.send("Emulation.setDeviceMetricsOverride", {
      deviceScaleFactor: 1,
      height: 900,
      mobile: false,
      width: 390,
    });
    await first.waitFor("innerWidth === 390");
    const narrowLayout = await first.evaluate(`(() => {
      const record = document.querySelector('[data-admin-record-summary]');
      const selection = document.querySelector('button[data-selection-control]')?.parentElement;
      const row = selection.closest('fieldset');
      const selectionInset = selection.getBoundingClientRect().top - row.getBoundingClientRect().top;
      const style = getComputedStyle(row);
      const contentInset = parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop);
      return { columns: getComputedStyle(record).gridTemplateColumns, selectionAtTop: Math.abs(selectionInset - contentInset) < 1 };
    })()`);
    assert.equal(narrowLayout.columns.split(" ").length, 1);
    assert.equal(narrowLayout.selectionAtTop, true);
    const second = await openPage(devtools);
    await second.send("Page.navigate", { url: `${origin}/articles/1` });
    await second.waitFor(
      "document.querySelector('[aria-label=\"Account menu\"]') !== null"
    );
    assert.equal(
      await second.evaluate(
        "localStorage.getItem('bezny.demo.session-token.v1')"
      ),
      null
    );
    await second.waitFor(
      "document.querySelector('h1')?.textContent === 'Welcome to Bezny'"
    );

    await second.send("Emulation.setDeviceMetricsOverride", {
      deviceScaleFactor: 1,
      height: 900,
      mobile: false,
      width: 1440,
    });
    await second.waitFor("innerWidth === 1440");
    const detailLayout = await second.evaluate(`(() => {
      const details = document.querySelector('[data-admin-record-details]');
      const status = details.querySelector('[data-admin-column=published]');
      const narrative = details.querySelector('[data-admin-column=body]');
      const rows = [...details.children].map((row) => row.getBoundingClientRect());
      return {
        singleColumn: rows.length > 2 && rows.every((row, index) => index === 0 || (row.left === rows[0].left && row.top >= rows[index - 1].bottom)),
        statusLabel: status.querySelector('dt').textContent.trim(),
        statusInline: status.querySelector('dd').getBoundingClientRect().left > status.querySelector('dt').getBoundingClientRect().left,
        narrativeStacked: narrative.querySelector('dd').getBoundingClientRect().top >= narrative.querySelector('dt').getBoundingClientRect().bottom,
      };
    })()`);
    assert.deepEqual(detailLayout, {
      narrativeStacked: true,
      singleColumn: true,
      statusInline: true,
      statusLabel: "Status:",
    });

    // A full document navigation reconnects while the other tab keeps the worker alive.
    await first.send("Page.navigate", { url: `${origin}/articles/1/edit` });
    await first.waitFor("document.querySelector('input[name=title]') !== null");
    await first.evaluate(`(() => {
    const input = document.querySelector('input[name=title]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Shared worker edit');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('form').requestSubmit();
  })()`);
    await first.waitFor(
      "document.querySelector('h1')?.textContent === 'Shared worker edit'"
    );
    await second.waitFor(
      "document.querySelector('h1')?.textContent === 'Shared worker edit'"
    );
    await first.send("Page.reload");
    await first.waitFor(
      "document.querySelector('h1')?.textContent === 'Shared worker edit'"
    );
    const reloadedSnapshot = await readSessionSnapshot(first);
    assert.match(reloadedSnapshot.activeToken, /^[a-f\d-]{36}$/u);
    assert.equal(
      await first.evaluate(
        "localStorage.getItem('bezny.demo.session-token.v1')"
      ),
      null
    );
    assert.equal(
      await first.evaluate(
        "sessionStorage.getItem('bezny.demo.session-token.v1')"
      ),
      null
    );

    const targets = await devtools.send("Target.getTargets");
    assert.equal(
      targets.targetInfos.filter(
        (target) =>
          target.type === "shared_worker" &&
          target.url.includes("editorial-backend.worker")
      ).length,
      1
    );
    await devtools.send("Target.closeTarget", { targetId: first.targetId });
    assert.equal(
      await second.evaluate("document.querySelector('h1').textContent"),
      "Shared worker edit"
    );

    await second.evaluate(
      `document.querySelector('[aria-label="Account menu"]').focus()`
    );
    await pressKey(second, "Enter", 13);
    await second.waitFor("document.querySelector('[role=menu]') !== null");
    await pressKey(second, "End", 35);
    await second.waitFor(
      "document.activeElement.textContent.trim() === 'Log out'"
    );
    await pressKey(second, "Enter", 13);
    await second.waitFor(
      "document.querySelector('h1')?.textContent === 'Sign in to Bezny'"
    );
    const signedOutSnapshot = await readSessionSnapshot(second);
    assert.equal(signedOutSnapshot.activeToken, null);
    await login(second);
    const { activeToken: persistedToken } = await readSessionSnapshot(second);
    assert.match(persistedToken, /^[a-f\d-]{36}$/u);
    const worker = targets.targetInfos.find(
      ({ type, url }) => type === "shared_worker" && url.startsWith(origin)
    );
    assert.ok(worker);
    await devtools.send("Target.closeTarget", { targetId: second.targetId });
    await waitForWorkerExit(devtools, worker.targetId);

    const reopened = await openPage(devtools);
    await reopened.send("Page.navigate", { url: `${origin}/articles/1` });
    await reopened.waitFor(
      "document.querySelector('[aria-label=\"Account menu\"]') !== null"
    );
    const reopenedSnapshot = await readSessionSnapshot(reopened);
    assert.equal(reopenedSnapshot.activeToken, persistedToken);
    await reopened.evaluate(
      `document.querySelector('[aria-label="Account menu"]').focus()`
    );
    await pressKey(reopened, "Enter", 13);
    await reopened.waitFor("document.querySelector('[role=menu]') !== null");
    await pressKey(reopened, "End", 35);
    await reopened.waitFor(
      "document.activeElement.textContent.trim() === 'Log out'"
    );
    await pressKey(reopened, "Enter", 13);
    await reopened.waitFor(
      "document.querySelector('h1')?.textContent === 'Sign in to Bezny'"
    );
    const afterLogout = await readSessionSnapshot(reopened);
    assert.equal(afterLogout.activeToken, null);
    assert.equal(
      afterLogout.sessions.some(({ token }) => token === persistedToken),
      false
    );

    const restartedTargets = await devtools.send("Target.getTargets");
    const restartedWorker = restartedTargets.targetInfos.find(
      ({ type, url }) => type === "shared_worker" && url.startsWith(origin)
    );
    assert.ok(restartedWorker);
    assert.notEqual(restartedWorker.targetId, worker.targetId);
    await devtools.send("Target.closeTarget", { targetId: reopened.targetId });
    await waitForWorkerExit(devtools, restartedWorker.targetId);

    const third = await openPage(devtools);
    await third.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `localStorage.setItem('bezny.demo.session-token.v1', ${JSON.stringify(persistedToken)})`,
    });
    await third.send("Page.navigate", { url: `${origin}/articles/1` });
    await third.send("Emulation.setDeviceMetricsOverride", {
      deviceScaleFactor: 1,
      height: 420,
      mobile: false,
      width: 320,
    });
    await third.waitFor("document.querySelector('form') !== null");
    assert.equal(
      await third.evaluate(
        "localStorage.getItem('bezny.demo.session-token.v1')"
      ),
      null
    );
    await third.evaluate(`(() => {
      document.documentElement.style.fontSize = '200%';
      document.querySelector('button[aria-label="Google"]').focus();
    })()`);
    await pressKey(third, "Enter", 13);
    await third.waitFor(
      "document.activeElement.matches('main, main h1') && document.activeElement.getBoundingClientRect().top >= -1 && document.activeElement.getBoundingClientRect().top < innerHeight && document.querySelector('[aria-label=\"Account menu\"]') !== null"
    );
    await third.waitFor(
      "document.querySelector('h1')?.textContent === 'Welcome to Bezny'"
    );

    await third.evaluate(
      `document.querySelector('[aria-label="Account menu"]').focus()`
    );
    await pressKey(third, "Enter", 13);
    await third.waitFor("document.querySelector('[role=menu]') !== null");
    await pressKey(third, "End", 35);
    await third.waitFor(
      "document.activeElement.textContent.trim() === 'Log out'"
    );
    await pressKey(third, "Enter", 13);
    await third.waitFor("document.querySelector('form') !== null");
    const logoutFocus = await third.evaluate(`(() => {
      const heading = document.querySelector('main h1');
      const { top } = heading.getBoundingClientRect();
      return { active: document.activeElement.tagName, inView: top >= -1 && top < innerHeight, top };
    })()`);
    assert.ok(
      logoutFocus.active === "H1" && logoutFocus.inView,
      JSON.stringify(logoutFocus)
    );

    const unsupported = await openPage(devtools);
    await unsupported.send("Page.addScriptToEvaluateOnNewDocument", {
      source:
        "Object.defineProperty(window, 'SharedWorker', { value: undefined })",
    });
    await unsupported.send("Page.navigate", { url: origin });
    await unsupported.waitFor(
      "document.querySelector('[role=alert]')?.textContent.includes('SharedWorker support')"
    );
  }
);
