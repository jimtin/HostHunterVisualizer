import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("@critical E2E-17/18/19 operates as a stable infinite canvas with collision-safe semantic labels", async ({
  page,
  request,
}) => {
  const seeded = await seedHosts(request, [
    { hostname: "FINANCE-WORKSTATION-WITH-A-LONG-NAME", membership: "domain" },
    { hostname: "FORENSICS-ANALYST-ENDPOINT", membership: "domain" },
    { hostname: "ISOLATED-LINUX-COLLECTOR", membership: "unknown", osType: "linux" },
  ]);
  await signIn(page);

  const canvas = page.getByRole("application", { name: /Interactive infinite host topology/ });
  await expect(canvas).toBeVisible();
  const initialZoom = Number(await canvas.getAttribute("data-zoom"));

  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-zoom")))
    .toBeGreaterThan(initialZoom);

  await canvas.hover();
  const initialPanX = Number(await canvas.getAttribute("data-pan-x"));
  const box = await canvas.boundingBox();
  if (!box) throw new Error("topology canvas has no bounding box");
  await page.mouse.move(box.x + 18, box.y + box.height - 18);
  await page.mouse.down();
  await page.mouse.move(box.x + 108, box.y + box.height - 63, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-pan-x")))
    .not.toBe(initialPanX);

  await page.getByRole("button", { name: "Fit all" }).click();
  const firstGraphProxy = page.getByTestId(`host-map-node-${seeded.hostIds[0]}`);
  await firstGraphProxy.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Center selected" }).click();
  await expect(page.locator(".selected-host-summary strong")).toHaveText(
    "FINANCE-WORKSTATION-WITH-A-LONG-NAME",
  );

  const zoomOut = page.getByRole("button", { name: "Zoom out" });
  for (let index = 0; index < 12; index += 1) {
    if (await zoomOut.isDisabled()) break;
    await zoomOut.click();
  }
  await expect(zoomOut).toBeDisabled();
  await expect(canvas).toHaveAttribute("data-label-tier", "hidden");
  await expect(canvas).toHaveAttribute("data-collision-count", /^\d+$/);
});
