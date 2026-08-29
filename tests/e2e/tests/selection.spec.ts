import { expect, test } from "@playwright/test";
import { seedHosts } from "./helpers/api.js";
import { signIn } from "./helpers/auth.js";

let graphHostId: string;

test.beforeEach(async ({ page, request }) => {
  const seeded = await seedHosts(request, [
    { hostname: "GRAPH-HOST", membership: "domain", membershipName: "LAB.EXAMPLE" },
    { hostname: "LIST-HOST", membership: "workgroup", membershipName: "FORENSICS" },
    { hostname: "KEYBOARD-HOST", membership: "unknown" },
  ]);
  const firstHostId = seeded.hostIds[0];
  if (!firstHostId) throw new Error("graph selection fixture did not produce a host ID");
  graphHostId = firstHostId;
  await signIn(page);
});

test("@critical E2E-04 selects the same evidence through graph, list, and keyboard paths", async ({
  page,
}) => {
  const graphProxy = page.getByTestId(`host-map-node-${graphHostId}`);
  await graphProxy.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Host details")).toContainText("GRAPH-HOST");
  await expect(page.getByLabel("Host details")).toContainText("LAB.EXAMPLE");

  await page
    .getByLabel("Host list")
    .getByRole("button", { name: /LIST-HOST/ })
    .click();
  await expect(page.getByLabel("Host details")).toContainText("LIST-HOST");
  await expect(page.getByLabel("Host details")).toContainText("FORENSICS");

  const keyboardHost = page.getByLabel("Host list").getByRole("button", { name: /KEYBOARD-HOST/ });
  await keyboardHost.focus();
  await expect(keyboardHost).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Host details")).toContainText("KEYBOARD-HOST");
});
