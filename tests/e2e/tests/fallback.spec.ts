import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("E2E-10 keeps the semantic investigation usable when canvas rendering fails", async ({
  page,
  request,
}) => {
  await seedHosts(request, [{ hostname: "FALLBACK-HOST", membership: "domain" }]);
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: () => null,
    });
  });
  await signIn(page);

  await expect(page.getByRole("heading", { name: /host map unavailable/i })).toBeVisible();
  const host = page.getByLabel("Host list").getByRole("button", { name: /FALLBACK-HOST/ });
  await expect(host).toBeVisible();
  await host.click();
  await expect(page.getByLabel("Host details")).toContainText("FALLBACK-HOST");
});
