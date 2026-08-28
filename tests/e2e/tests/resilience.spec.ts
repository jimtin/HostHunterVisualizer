import { expect, test } from "@playwright/test";
import { activateRun, ingestHost, seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("@critical E2E-08 reconnects after an event-stream interruption without duplicate hosts", async ({
  page,
  request,
}) => {
  const runId = await activateRun(request);
  await page.route("**/api/v1/investigation/events", (route) => route.abort("connectionfailed"), {
    times: 1,
  });
  await signIn(page);

  await ingestHost(request, runId, { hostname: "AFTER-RECONNECT", membership: "unknown" }, 1);
  const list = page.getByLabel("Host list");
  await expect(list.getByRole("button", { name: /AFTER-RECONNECT/ })).toHaveCount(1, {
    timeout: 20_000,
  });
  await expect(list.getByRole("button")).toHaveCount(1);
});

test("E2E-08 clears protected evidence when the operator session expires", async ({
  page,
  request,
}) => {
  await seedHosts(request, [{ hostname: "SECRET-HOST", membership: "domain" }]);
  await signIn(page);
  await expect(
    page.getByLabel("Host list").getByRole("button", { name: /SECRET-HOST/ }),
  ).toBeVisible();

  const response = await page.request.delete("/api/v1/operator/session");
  expect(response.status()).toBe(204);
  await page.reload();

  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("SECRET-HOST")).not.toBeVisible();
});

test("E2E-09 exposes a truthful read error and recovers through Retry", async ({
  page,
  request,
}) => {
  await seedHosts(request, [{ hostname: "RECOVERED-HOST" }]);
  await page.route("**/api/v1/investigation", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/problem+json",
      body: JSON.stringify({
        type: "about:blank",
        title: "Investigation temporarily unavailable",
        status: 503,
        code: "persistence_unavailable",
        correlation_id: "99999999-9999-4999-8999-999999999999",
      }),
    });
  });
  await signIn(page);

  await expect(page.getByRole("alert")).toContainText(/unavailable/i);
  await expect(page.getByText("RECOVERED-HOST")).not.toBeVisible();
  await page.unroute("**/api/v1/investigation");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(
    page.getByLabel("Host list").getByRole("button", { name: /RECOVERED-HOST/ }),
  ).toBeVisible();
});
