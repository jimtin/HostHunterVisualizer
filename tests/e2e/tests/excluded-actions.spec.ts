import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("@critical E2E-14 omits unsupported upload and collection-control actions", async ({
  page,
  request,
}) => {
  await seedHosts(request, [{ hostname: "PHASE-ONE-HOST" }]);
  await signIn(page);

  for (const action of [/start collection/i, /upload evidence/i, /upload evtx/i, /import event/i]) {
    await expect(page.getByRole("button", { name: action })).toHaveCount(0);
    await expect(page.getByRole("link", { name: action })).toHaveCount(0);
  }
});
