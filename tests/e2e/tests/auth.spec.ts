import { expect, test } from "@playwright/test";
import { signIn, signOut } from "./helpers/auth.js";

test.describe("operator session", () => {
  test("@critical E2E-01 rejects invalid credentials and accepts the operator password", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

    await page.getByLabel("Password").fill("definitely-not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toContainText(/unable to sign in|invalid/i);
    await expect(page.getByRole("button", { name: "Sign out" })).not.toBeVisible();

    await signIn(page);
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  test("@critical E2E-02 signs out and removes access to investigation data", async ({ page }) => {
    await signIn(page);
    await signOut(page);
    await page.reload();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Host list")).not.toBeVisible();
  });
});
