import { expect, test } from "@playwright/test";
import { activateRun, ingestHost } from "./helpers/api.js";
import { expectHostListCount } from "./helpers/assertions.js";
import { signIn } from "./helpers/auth.js";

test("@critical E2E-03 shows an empty run then progressively renders 25 unique hosts", async ({
  page,
  request,
}) => {
  const runId = await activateRun(request);
  await signIn(page);

  await expect(page.getByRole("heading", { name: /waiting for host observations/i })).toBeVisible();
  await expectHostListCount(page, 0);

  for (let index = 0; index < 25; index += 1) {
    await ingestHost(
      request,
      runId,
      {
        hostname: `HOST-${String(index + 1).padStart(2, "0")}`,
        membership: index % 5 === 0 ? "unknown" : index % 2 === 0 ? "domain" : "workgroup",
        membershipName: index % 2 === 0 ? "LAB.EXAMPLE" : "WORKGROUP",
        osType: index % 3 === 0 ? "linux" : "windows",
      },
      index,
    );
  }

  await expectHostListCount(page, 25);
  await expect(
    page.getByRole("region", { name: "Host map" }).locator('[data-testid^="host-map-node-"]'),
  ).toHaveCount(25);
  const hostList = page.getByLabel("Host list");
  await expect(hostList.getByRole("button", { name: /HOST-01/ })).toHaveCount(1);
  await expect(hostList.getByRole("button", { name: /HOST-25/ })).toHaveCount(1);
});
