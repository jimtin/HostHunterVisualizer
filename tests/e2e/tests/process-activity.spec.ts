import { expect, test } from "@playwright/test";
import { ingestProcessStart, seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("E2E-21/22/23 explores process ancestry, time, filters, and canonical evidence", async ({
  page,
  request,
}) => {
  const { runId, hostIds } = await seedHosts(request, [
    { hostname: "PROCESS-HOST", status: "complete" },
  ]);
  const hostId = hostIds[0];
  if (!hostId) throw new Error("process host seed did not return an endpoint ID");

  await ingestProcessStart(request, runId, hostId, {
    pid: 3700,
    name: "explorer.exe",
    executable: "C:\\Windows\\explorer.exe",
    parentPid: 800,
    parentName: "userinit.exe",
    occurredAt: "2026-08-29T04:12:30.000Z",
    recordId: "6001",
  });
  await ingestProcessStart(request, runId, hostId, {
    pid: 700,
    name: "rundll32.exe",
    executable: "C:\\Windows\\System32\\rundll32.exe",
    commandLine: "rundll32.exe example.dll,EntryPoint",
    parentPid: 3700,
    parentName: "explorer.exe",
    occurredAt: "2026-08-29T04:12:31.000Z",
    recordId: "6002",
  });

  await signIn(page);
  await page
    .getByLabel("Host list")
    .getByRole("button", { name: /PROCESS-HOST/ })
    .click();
  await page.getByRole("tab", { name: "Processes" }).click();
  const activity = page.getByRole("region", { name: "Process activity" });

  await expect(activity.getByRole("button", { name: /rundll32\.exe/ })).toBeVisible();
  await expect(activity.getByRole("button", { name: /explorer\.exe/ })).toBeVisible();
  await expect(
    activity.getByRole("application", { name: "Interactive process ancestry canvas" }),
  ).toBeVisible();
  await expect(activity.getByRole("img", { name: "Process start timeline" })).toBeVisible();
  await activity.getByRole("button", { name: /rundll32.exe/ }).click();
  await expect(activity).toContainText("rundll32.exe example.dll,EntryPoint");
  await expect(activity).toContainText('"event_code": "4688"');
  await expect(activity).toContainText("derived");

  await activity.getByLabel("Search processes").fill("explorer");
  await expect(activity.getByRole("button", { name: /explorer\.exe/ })).toBeVisible();
  await expect(activity.getByRole("button", { name: /rundll32\.exe/ })).toHaveCount(0);
  await activity.getByLabel("Search processes").fill("does-not-exist");
  await expect(
    activity.getByText("No process starts match this host and time window."),
  ).toBeVisible();
});
