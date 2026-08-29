import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { expectHostListCount } from "./helpers/assertions.js";
import { signIn } from "./helpers/auth.js";

test("@critical E2E-05 searches, filters by explicit facets, and clears all filters", async ({
  page,
  request,
}) => {
  await seedHosts(request, [
    {
      hostname: "WIN-DOMAIN",
      membership: "domain",
      membershipName: "LAB.EXAMPLE",
      osType: "windows",
      status: "complete",
    },
    {
      hostname: "LINUX-WORKGROUP",
      membership: "workgroup",
      membershipName: "BLUE",
      osType: "linux",
      status: "partial",
    },
    { hostname: "WIN-UNKNOWN", membership: "unknown", osType: "windows", status: "unavailable" },
  ]);
  await signIn(page);
  await expectHostListCount(page, 3);
  const filterTrigger = page.getByRole("button", { name: "Filters", exact: true });
  await filterTrigger.click();
  const filterDialog = page.getByRole("dialog", { name: "Host filters" });
  await expect(filterTrigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(filterDialog).toBeHidden();
  await expect(filterTrigger).toBeFocused();
  await filterTrigger.click();

  await page.getByLabel("Search hosts").fill("LINUX");
  await expectHostListCount(page, 1);
  await expect(
    page.getByLabel("Host list").getByRole("button", { name: /LINUX-WORKGROUP/ }),
  ).toBeVisible();
  await page.getByLabel("Search hosts").fill("not-present");
  await expect(page.getByText(/no hosts match/i)).toBeVisible();
  await page.getByRole("button", { name: "View all hosts" }).click();
  await expectHostListCount(page, 3);
  await filterDialog.getByLabel("Membership", { exact: true }).selectOption({ label: "Unknown" });
  await expectHostListCount(page, 1);
  await expect(
    page.getByLabel("Host list").getByRole("button", { name: /WIN-UNKNOWN/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).click();
  await filterDialog.getByLabel("Operating system").selectOption({ label: "Linux" });
  await expect(
    page.getByLabel("Host list").getByRole("button", { name: /LINUX-WORKGROUP/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).click();
  await filterDialog.getByLabel("Status").selectOption({ label: "Unavailable" });
  await expect(
    page.getByLabel("Host list").getByRole("button", { name: /WIN-UNKNOWN/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expectHostListCount(page, 3);
});
