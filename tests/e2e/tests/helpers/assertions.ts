import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export async function expectNoSeriousAccessibilityViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

export async function expectViewportBounded(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    clientHeight: document.documentElement.clientHeight,
    scrollHeight: document.documentElement.scrollHeight,
  }));
  expect(dimensions.scrollHeight).toBeLessThanOrEqual(dimensions.clientHeight + 1);
}

export async function expectNoPageOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const offenders = Array.from(document.querySelectorAll("*"))
      .map((element) => ({
        name: `${element.tagName.toLocaleLowerCase()}.${element.className}`,
        right: Math.round(element.getBoundingClientRect().right),
        width: Math.round(element.getBoundingClientRect().width),
      }))
      .filter(({ right }) => right > viewport + 1)
      .slice(0, 8);
    return { viewport, page: document.documentElement.scrollWidth, offenders };
  });
  expect(overflow.page, JSON.stringify(overflow.offenders, null, 2)).toBeLessThanOrEqual(
    overflow.viewport + 1,
  );
}

export async function expectHostListCount(page: Page, count: number): Promise<void> {
  await expect(page.getByLabel("Host list").getByRole("button")).toHaveCount(count);
}
