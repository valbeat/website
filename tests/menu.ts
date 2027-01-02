import { expect, type Page } from "@playwright/test";

export async function openMenu(page: Page) {
  const button = page.locator(".kj-bar > .kj-eye");
  if (!(await button.isVisible()) || (await page.locator(".kj-drawer:popover-open").count())) return;
  await button.click();
  await expect(page.locator(".kj-drawer")).toBeVisible();
}

export async function pickTheme(page: Page, value: "light" | "dark" | "system") {
  await openMenu(page);
  await page.click(`.theme-switcher [data-theme-value="${value}"]`);
}

export async function goTo(page: Page, name: string) {
  await openMenu(page);
  await page.getByRole("navigation", { name: "メニュー" }).getByRole("link", { name, exact: true }).click();
}
