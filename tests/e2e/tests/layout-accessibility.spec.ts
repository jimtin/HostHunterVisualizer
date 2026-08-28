import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import {
  expectNoPageOverflow,
  expectNoSeriousAccessibilityViolations,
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

test("E2E-11/12/13 remains accessible and recoverable with hostile metadata at every viewport", async ({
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
    await expect(page.getByLabel("Host list")).toBeVisible();
    await expect(page.getByLabel("Host details")).toBeVisible();
    await expectNoPageOverflow(page);
    await page.screenshot({
      path: testInfo.outputPath(`${viewport.name}-${viewport.width}x${viewport.height}.png`),
      fullPage: true,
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
