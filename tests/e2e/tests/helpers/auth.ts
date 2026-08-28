import { expect, type Page } from "@playwright/test";

export async function signIn(page: Page): Promise<void> {
  const password = process.env.E2E_OPERATOR_PASSWORD;
  if (!password) {
    throw new Error("E2E_OPERATOR_PASSWORD is required");
  }

  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}

export async function signOut(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
}
