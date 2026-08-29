import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("E2E-23 preserves canonical evidence when process projection fails", async ({
  page,
  request,
}) => {
  const { hostIds } = await seedHosts(request, [{ hostname: "FAILED-PROJECTION-HOST" }]);
  const hostId = hostIds[0];
  if (!hostId) throw new Error("failed-projection host seed did not return an endpoint ID");
  await page.route("**/api/v1/investigation/hosts/*/processes?**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        endpoint_id: hostId,
        items: [],
        limit: 200,
        has_more: false,
        processing: {
          pending: 2,
          retrying: 1,
          failed: 1,
          failures: [
            {
              event_id: "11111111-1111-4111-8111-111111111199",
              error_code: "projection_failed",
              evidence: {
                event: { action: "process-started" },
                hosthunter: { schema: { name: "process.start", version: "1.0.0" } },
              },
            },
          ],
        },
      }),
    });
  });

  await signIn(page);
  await page
    .getByLabel("Host list")
    .getByRole("button", { name: /FAILED-PROJECTION-HOST/ })
    .click();
  await page.getByRole("tab", { name: "Processes" }).click();
  const activity = page.getByRole("region", { name: "Process activity" });
  await expect(activity).toContainText("2 events awaiting projection; 1 scheduled for retry");
  await activity.getByText(/1 process event could not be projected/).click();
  await expect(activity).toContainText("projection_failed");
  await expect(activity).toContainText('"name": "process.start"');
});
