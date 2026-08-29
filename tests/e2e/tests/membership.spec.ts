import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

test("@critical E2E-07 displays missing membership as Unknown and never guesses it", async ({
  page,
  request,
}) => {
  await seedHosts(request, [
    { hostname: "DOMAIN-HOST", membership: "domain", membershipName: "LAB.EXAMPLE" },
    { hostname: "WORKGROUP-HOST", membership: "workgroup", membershipName: "FORENSICS" },
    { hostname: "MYSTERY.lab.example", membership: "unknown" },
  ]);
  await signIn(page);

  const mystery = page
    .getByLabel("Host list")
    .getByRole("button", { name: /MYSTERY\.lab\.example/ });
  await expect(mystery).toContainText(/unknown/i);
  await mystery.click();
  const details = page.getByLabel("Host details");
  await expect(details).toContainText("Unknown");
  await expect(details).not.toContainText(/LAB\.EXAMPLE/);

  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Host filters" })
    .getByLabel("Membership", { exact: true })
    .selectOption({ label: "Unknown" });
  await expect(page.getByLabel("Host list").getByRole("button")).toHaveCount(1);
});
