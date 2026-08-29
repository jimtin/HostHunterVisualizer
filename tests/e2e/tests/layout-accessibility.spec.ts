import { expect, test } from "@playwright/test";
import { ingestProcessStart, seedHosts } from "./helpers/api.js";
import {
  expectNoPageOverflow,
  expectNoSeriousAccessibilityViolations,
  expectViewportBounded,
} from "./helpers/assertions.js";
import { signIn } from "./helpers/auth.js";

const viewports = [
  { width: 360, height: 740, name: "phone-small" },
  { width: 430, height: 932, name: "phone-large" },
  { width: 768, height: 1024, name: "tablet-portrait" },
  { width: 1024, height: 768, name: "tablet-landscape" },
  { width: 1280, height: 720, name: "desktop-short" },
  { width: 1440, height: 900, name: "desktop-standard" },
  { width: 1920, height: 1080, name: "desktop-wide" },
] as const;

async function settleResponsiveLayout(page: import("@playwright/test").Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );

  const band = await page.locator(".topology-band").boundingBox();
  const controls = await page
    .getByRole("group", { name: "Topology viewport controls" })
    .boundingBox();
  expect(band).not.toBeNull();
  expect(controls).not.toBeNull();
  expect(controls?.x).toBeGreaterThanOrEqual(band?.x ?? 0);
  expect((controls?.x ?? 0) + (controls?.width ?? 0)).toBeLessThanOrEqual(
    (band?.x ?? 0) + (band?.width ?? 0),
  );
}

test("E2E-11/12/13/16 remains accessible and recoverable with hostile metadata at every viewport", async ({
  page,
  request,
}, testInfo) => {
  await seedHosts(request, [
    { hostname: "A-VERY-LONG-HOSTNAME-WITHOUT-LOSS-OF-EVIDENCE", longMetadata: true },
    { hostname: "KEYBOARD-SECOND-HOST", membership: "unknown", osType: "linux" },
  ]);
  await signIn(page);
  const firstHost = page
    .getByLabel("Host list")
    .getByRole("button", { name: /A-VERY-LONG-HOSTNAME/ });
  await firstHost.focus();
  await expect(firstHost).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Host details")).toContainText("A-VERY-LONG-HOSTNAME");

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(page.getByLabel("Search hosts")).toBeVisible();
    if (viewport.width < 1280) {
      await page.getByRole("button", { name: "Hosts" }).click();
      await expect(page.getByRole("dialog", { name: "Host roster" })).toBeVisible();
      await expect(page.getByRole("dialog", { name: "Host roster" })).toContainText(
        "A-VERY-LONG-HOSTNAME",
      );
      await page.getByRole("button", { name: "Close host roster" }).click();
      await page.getByRole("button", { name: "Details" }).click();
      await expect(page.getByRole("dialog", { name: "Host details" })).toBeVisible();
      await expect(page.getByRole("dialog", { name: "Host details" })).toContainText(
        "A-VERY-LONG-HOSTNAME",
      );
      await page.getByRole("button", { name: "Close endpoint details" }).click();
    } else {
      await expect(page.getByLabel("Host list")).toBeVisible();
      await expect(page.getByLabel("Host details")).toBeVisible();
    }
    await settleResponsiveLayout(page);
    await expectNoPageOverflow(page);
    await expectViewportBounded(page);
    await page.screenshot({
      path: testInfo.outputPath(`${viewport.name}-${viewport.width}x${viewport.height}.png`),
      fullPage: false,
    });
  }

  await expectNoSeriousAccessibilityViolations(page);
});

test("E2E-12 provides named controls, visible focus, and no keyboard trap", async ({
  page,
  request,
}) => {
  await seedHosts(request, [{ hostname: "KEYBOARD-HOST", membership: "unknown" }]);
  await signIn(page);

  await page.getByLabel("Search hosts").focus();
  await expect(page.getByLabel("Search hosts")).toBeFocused();
  await page.keyboard.press("Tab");
  const focusedName = await page.evaluate(
    () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent,
  );
  expect(focusedName?.trim().length).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Sign out" }).focus();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeFocused();
  await expectNoSeriousAccessibilityViolations(page);
});

test("E2E-18 compact panels dismiss safely and restore visible trigger focus", async ({
  page,
  request,
}) => {
  await seedHosts(request, [{ hostname: "COMPACT-FOCUS-HOST", membership: "unknown" }]);
  await page.setViewportSize({ width: 430, height: 932 });
  await signIn(page);

  const hostsTrigger = page.getByRole("button", { name: "Hosts" });
  await hostsTrigger.click();
  await expect(page.getByRole("dialog", { name: "Host roster" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(hostsTrigger).toBeFocused();

  await hostsTrigger.click();
  await page
    .getByRole("dialog", { name: "Host roster" })
    .getByRole("button", { name: /COMPACT-FOCUS-HOST/ })
    .click();
  await expect(page.getByRole("dialog", { name: "Host details" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Details" })).toBeFocused();
});

test("E2E-21 process workspace remains bounded and accessible at every viewport", async ({
  page,
  request,
}, testInfo) => {
  const { runId, hostIds } = await seedHosts(request, [{ hostname: "PROCESS-VIEWPORT-HOST" }]);
  const hostId = hostIds[0];
  if (!hostId) throw new Error("process viewport seed did not return an endpoint ID");
  await ingestProcessStart(request, runId, hostId, {
    pid: 700,
    name: "a-very-long-process-name-that-must-never-overlap-the-node.exe",
    executable:
      "C:\\Windows\\System32\\a-very-long-process-name-that-must-never-overlap-the-node.exe",
    commandLine: "a-very-long-process-name-that-must-never-overlap-the-node.exe --synthetic --safe",
    parentPid: 3700,
    parentName: "explorer.exe",
    occurredAt: "2026-08-29T04:12:31.000Z",
    recordId: "viewport-process-1",
  });
  await signIn(page);

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    if (viewport.width < 1280) {
      await page.getByRole("button", { name: "Hosts" }).click();
      await page
        .getByRole("dialog", { name: "Host roster" })
        .getByRole("button", { name: /PROCESS-VIEWPORT-HOST/ })
        .click();
    } else {
      await page
        .getByLabel("Host list")
        .getByRole("button", { name: /PROCESS-VIEWPORT-HOST/ })
        .click();
    }
    await page.getByRole("tab", { name: "Processes" }).click();
    const activity = page.getByRole("region", { name: "Process activity" });
    await expect(activity).toContainText("a-very-long-process-name");
    const activityBounds = await activity.boundingBox();
    expect(activityBounds).not.toBeNull();
    expect(activityBounds?.x).toBeGreaterThanOrEqual(0);
    expect((activityBounds?.x ?? 0) + (activityBounds?.width ?? 0)).toBeLessThanOrEqual(
      viewport.width,
    );
    await expectNoPageOverflow(page);
    await expectViewportBounded(page);
    await expectNoSeriousAccessibilityViolations(page);
    await page.screenshot({
      path: testInfo.outputPath(
        `process-${viewport.name}-${viewport.width}x${viewport.height}.png`,
      ),
      fullPage: false,
    });
    if (viewport.width < 1280) {
      await page.getByRole("button", { name: "Close endpoint details" }).click();
    }
  }
});
