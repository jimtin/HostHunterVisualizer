import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("E2E-06 renders complete, partial, stale, unavailable, and failed evidence truthfully", async ({
  page,
  request,
}) => {
  await seedHosts(request, [
    { hostname: "COMPLETE-HOST", status: "complete" },
    { hostname: "PARTIAL-HOST", status: "partial", osType: "linux", membership: "none" },
    { hostname: "STALE-HOST", status: "complete", collectedAt: "2025-01-02T03:04:05.000Z" },
    { hostname: "UNAVAILABLE-HOST", status: "unavailable", membership: "unknown" },
    { hostname: "FAILED-HOST", status: "failed", membership: "unknown" },
  ]);
  await signIn(page);
  const list = page.getByLabel("Host list");
  const details = page.getByLabel("Host details");

  await list.getByRole("button", { name: /COMPLETE-HOST/ }).click();
  await expect(details).toContainText(/complete/i);
  await expect(details).toContainText(/Professional/);
  await expect(details).toContainText(/16(?:\.0)? GiB|17179869184/);
  const overviewTab = page.getByRole("tab", { name: "Overview" });
  const evidenceTab = page.getByRole("tab", { name: "Evidence" });
  await evidenceTab.click();
  await expect(page.getByRole("tabpanel", { name: "Evidence" })).toBeVisible();
  await evidenceTab.press("ArrowLeft");
  await expect(overviewTab).toBeFocused();
  await expect(overviewTab).toHaveAttribute("aria-selected", "true");

  await list.getByRole("button", { name: /PARTIAL-HOST/ }).click();
  await expect(details).toContainText(/partial/i);
  await expect(details).toContainText(/No explicit FQDN was reported/i);

  await list.getByRole("button", { name: /STALE-HOST/ }).click();
  await expect(details).toContainText(/stale/i);
  await expect(details).toContainText(/2025/);

  await list.getByRole("button", { name: /UNAVAILABLE-HOST/ }).click();
  await expect(details).toContainText(/unavailable/i);
  await expect(details).toContainText(/Remote query was unavailable/i);

  await list.getByRole("button", { name: /FAILED-HOST/ }).click();
  await expect(details).toContainText(/failed/i);
  await expect(details).not.toContainText(/Professional.*assumed|guessed/i);
});
