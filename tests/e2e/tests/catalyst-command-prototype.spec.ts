import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { expectNoPageOverflow } from "./helpers/assertions.js";

const prototypePath = "/mockups/catalyst-command/";

const viewports = [
  { width: 360, height: 740, name: "phone-small" },
  { width: 430, height: 932, name: "phone-large" },
  { width: 768, height: 1024, name: "tablet-portrait" },
  { width: 1024, height: 768, name: "tablet-landscape" },
  { width: 1280, height: 720, name: "desktop-short" },
  { width: 1440, height: 900, name: "desktop-standard" },
  { width: 1920, height: 1080, name: "desktop-wide" },
] as const;

function guardAgainstApplicationTraffic(page: Page): string[] {
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (["fetch", "xhr", "websocket", "eventsource"].includes(request.resourceType())) {
      unexpected.push(`${request.resourceType()}: ${request.url()}`);
    }
  });
  return unexpected;
}

async function expectZeroA11yViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

test("MOCK-01–11 provides the complete interactive Catalyst Command prototype", async ({
  page,
}) => {
  const unexpectedTraffic = guardAgainstApplicationTraffic(page);
  await page.goto(prototypePath);

  await expect(
    page.getByRole("link", { name: "HostHunter by Catalyst Group Solutions" }),
  ).toBeVisible();
  await expect(page.getByText("Relationships show reported membership only")).toBeVisible();

  const roster = page.getByLabel("Host list");
  const details = page.getByLabel("Endpoint details");
  await roster.getByRole("button", { name: /OPS-WS-01/ }).click();
  await expect(details.getByRole("heading", { name: "OPS-WS-01" })).toBeVisible();
  await expect(page.getByTestId("mock-host-node-ops-ws-01")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByTestId("mock-host-node-dev-srv-01").click();
  await expect(roster.getByRole("button", { name: /DEV-SRV-01/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(details.getByRole("heading", { name: "DEV-SRV-01" })).toBeVisible();

  const search = page.getByLabel("Search hosts");
  await search.fill("FIELD-LAPTOP");
  await expect(roster.locator(".host-list-item:visible")).toHaveCount(1);
  await expect(page.getByTestId("mock-host-node-field-laptop-07")).toBeVisible();
  await expect(details).toContainText("Unknown");

  await search.fill("");
  const filterTrigger = page.getByRole("button", { name: "Filters", exact: true });
  await filterTrigger.click();
  await expect(filterTrigger).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "Warning", exact: true }).click();
  await expect(roster.locator(".host-list-item:visible")).toHaveCount(1);
  await expect(page.getByTestId("mock-host-node-ops-ws-01")).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(roster.locator(".host-list-item:visible")).toHaveCount(10);
  await page.getByRole("button", { name: "Close filters" }).click();

  await search.fill("does-not-exist");
  await expect(page.getByText("No hosts match")).toBeVisible();
  await page.getByRole("button", { name: "View all hosts" }).first().click();
  await expect(roster.locator(".host-list-item:visible")).toHaveCount(10);

  const evidenceTab = page.getByRole("tab", { name: "Evidence" });
  await evidenceTab.click();
  await expect(page.getByRole("tabpanel", { name: "Evidence" })).toBeVisible();
  await evidenceTab.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.locator("#zoom-output")).toHaveText("110%");
  await page.getByRole("button", { name: "Zoom out" }).click();
  await expect(page.locator("#zoom-output")).toHaveText("100%");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Reset topology zoom" }).click();
  await expect(page.locator("#graph-stage")).toHaveAttribute("data-zoom", "100");

  for (const prohibited of [
    /sign in/i,
    /password/i,
    /^scan$/i,
    /^remote$/i,
    /^rdp$/i,
    /process tree/i,
    /timeline/i,
    /delete/i,
  ]) {
    await expect(page.getByRole("button", { name: prohibited })).toHaveCount(0);
  }
  expect(unexpectedTraffic).toEqual([]);
});

test("MOCK-12/13 provides focus-safe roster and detail surfaces on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(prototypePath);

  const hostsTrigger = page.getByRole("button", { name: "Hosts" });
  await hostsTrigger.click();
  const rosterDialog = page.getByRole("dialog", { name: "Host roster" });
  await expect(rosterDialog).toBeVisible();
  await expect(page.getByRole("button", { name: "Close host roster" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(hostsTrigger).toBeFocused();

  await page.getByTestId("mock-host-node-lab-ws-03").click();
  const detailDialog = page.getByRole("dialog", { name: "Endpoint details" });
  await expect(detailDialog).toBeVisible();
  await expect(detailDialog.getByRole("heading", { name: "LAB-WS-03" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close endpoint details" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("mock-host-node-lab-ws-03")).toBeFocused();

  await expectNoPageOverflow(page);
});

test("MOCK-14 remains contained, circular, accessible and reviewable at every viewport", async ({
  page,
}, testInfo) => {
  const unexpectedTraffic = guardAgainstApplicationTraffic(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(prototypePath);

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await expectNoPageOverflow(page);
    const documentSize = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      viewport: window.innerHeight,
      width: document.documentElement.scrollWidth,
    }));
    expect(documentSize.height).toBeLessThanOrEqual(documentSize.viewport + 1);

    const visibleDiscs = page.locator(".host-node:visible .node-disc");
    const discCount = await visibleDiscs.count();
    expect(discCount).toBeGreaterThan(0);
    for (let index = 0; index < discCount; index += 1) {
      const circle = await visibleDiscs.nth(index).evaluate((element) => {
        const box = element.getBoundingClientRect();
        return {
          height: Math.round(box.height),
          radius: getComputedStyle(element).borderRadius,
          width: Math.round(box.width),
        };
      });
      expect(circle.width).toBe(circle.height);
      expect(circle.radius).toBe("50%");
    }

    if (viewport.width >= 1280) {
      await expect(page.getByLabel("Host roster")).toBeVisible();
      await expect(page.getByLabel("Host topology")).toBeVisible();
      await expect(page.getByLabel("Endpoint details")).toBeVisible();
    } else {
      await expect(page.getByRole("button", { name: "Hosts" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Details" })).toBeVisible();
    }

    await page.screenshot({
      path: testInfo.outputPath(`${viewport.name}-${viewport.width}x${viewport.height}.png`),
      fullPage: false,
    });
  }

  for (const viewport of [viewports[0], viewports[4], viewports[6]]) {
    await page.setViewportSize(viewport);
    await expectZeroA11yViolations(page);
  }
  expect(unexpectedTraffic).toEqual([]);
});
