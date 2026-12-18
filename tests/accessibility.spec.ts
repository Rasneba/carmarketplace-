import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const publicRoutes = ["/", "/cars", "/cars/mercedes-g63-2023", "/search", "/sell", "/favorites", "/account", "/login", "/offline"];

type ViolationReport = { page: string; id: string; impact?: string | null; nodes: Array<{ target: string; summary: string }> };

async function audit(page: Page, label: string, reports: ViolationReport[]) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  for (const violation of result.violations) {
    reports.push({ page: label, id: violation.id, impact: violation.impact, nodes: violation.nodes.map((node) => ({ target: node.target.join(", "), summary: node.failureSummary || "" })) });
  }
  console.log(`${result.violations.length ? "✗" : "✓"} axe ${label}: ${result.violations.map((item) => `${item.id} (${item.nodes.length})`).join(", ") || "pass"}`);
}

async function smallTargets(page: Page, rootSelector?: string) {
  return page.evaluate((selector) => {
    const root = selector ? document.querySelector(selector) : document;
    if (!root) throw new Error(`Target-audit root not found: ${selector}`);
    return [...root.querySelectorAll<HTMLElement>("a,button,input,select,textarea,[role='button'],[role='tab']")].flatMap((element) => {
      if (element.classList.contains("sr-only") || element.getAttribute("type") === "file" && element.getBoundingClientRect().width <= 1) return [];
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || element.hasAttribute("disabled")) return [];
      let rect = element.getBoundingClientRect();
      if (["checkbox", "radio"].includes(element.getAttribute("type") || "") && element.closest("label")) rect = element.closest("label")!.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0 || rect.right <= 0 || rect.left >= innerWidth || rect.width >= 43.5 && rect.height >= 43.5) return [];
      return [{ tag: element.tagName, className: typeof element.className === "string" ? element.className : "", label: (element.getAttribute("aria-label") || element.textContent || "").trim().replace(/\s+/g, " ").slice(0, 80), width: rect.width, height: rect.height }];
    });
  }, rootSelector);
}

test("WCAG A/AA audit including private workspaces and open mobile dialogs", async ({ browser }) => {
  test.setTimeout(240_000);
  const reports: ViolationReport[] = [];
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: "reduce" });
    const page = await context.newPage();
    for (const route of publicRoutes) {
      await page.goto(baseURL + route, { waitUntil: "networkidle" });
      await audit(page, `${width}px ${route}`, reports);
    }
    if (width === 390) {
      await page.goto(baseURL, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Open navigation menu" }).click();
      await audit(page, "390px open navigation menu", reports);
      await page.keyboard.press("Escape");
      await page.goto(`${baseURL}/cars`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Filters", exact: true }).click();
      await audit(page, "390px open filter sheet", reports);
      await page.keyboard.press("Escape");
      await page.goto(`${baseURL}/cars/mercedes-g63-2023`, { waitUntil: "networkidle" });
      await page.locator(".mobile-contact-bar").getByRole("button", { name: /Send inquiry/ }).click();
      await audit(page, "390px open inquiry sheet", reports);
      await page.keyboard.press("Escape");
    }
    await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "dealer" } });
    await page.goto(`${baseURL}/dealer`, { waitUntil: "networkidle" });
    await audit(page, `${width}px dealer overview`, reports);
    await page.locator(".dashboard-mobile-tabs:visible, .dashboard-sidebar:visible").getByRole("button", { name: "Inventory", exact: true }).click();
    await audit(page, `${width}px dealer inventory`, reports);
    await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "admin" } });
    await page.goto(`${baseURL}/admin`, { waitUntil: "networkidle" });
    await audit(page, `${width}px admin overview`, reports);
    await page.locator(".dashboard-mobile-tabs:visible, .dashboard-sidebar:visible").getByRole("button", { name: "Listings", exact: true }).click();
    await page.getByRole("button", { name: "Review listing" }).first().click();
    await audit(page, `${width}px admin listing review dialog`, reports);
    await context.close();
  }
  await mkdir("artifacts", { recursive: true });
  await writeFile("artifacts/accessibility-report.json", JSON.stringify(reports, null, 2));
  expect(reports, JSON.stringify(reports, null, 2)).toEqual([]);
});

test("visible interactive targets are at least 44 by 44 CSS pixels at every required width", async ({ browser }) => {
  test.setTimeout(240_000);
  const failures: Array<{ viewport: string; targets: unknown }> = [];
  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: "reduce" });
    const page = await context.newPage();
    for (const route of publicRoutes) {
      await page.goto(baseURL + route, { waitUntil: "networkidle" });
      const targets = await smallTargets(page);
      if (targets.length) failures.push({ viewport: `${width}px ${route}`, targets });
    }
    await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "dealer" } });
    await page.goto(`${baseURL}/dealer`, { waitUntil: "networkidle" });
    let targets = await smallTargets(page);
    if (targets.length) failures.push({ viewport: `${width}px /dealer`, targets });
    await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "admin" } });
    await page.goto(`${baseURL}/admin`, { waitUntil: "networkidle" });
    targets = await smallTargets(page);
    if (targets.length) failures.push({ viewport: `${width}px /admin`, targets });
    await context.close();
    console.log(`✓ target audit ${width}px complete`);
  }
  await mkdir("artifacts", { recursive: true });
  await writeFile("artifacts/touch-target-report.json", JSON.stringify(failures, null, 2));
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});

test("open dialog controls meet target size and remain inside the viewport", async ({ browser }) => {
  test.setTimeout(300_000);
  const failures: Array<{ viewport: string; targets: unknown }> = [];
  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : width < 1024 ? 1024 : 900 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: "reduce" });
    const page = await context.newPage();

    async function checkDialog(label: string, trigger: Locator, name: string) {
      await trigger.click();
      const dialog = page.getByRole("dialog", { name, exact: true });
      await expect(dialog).toBeVisible();
      const targets = await smallTargets(page, "[role='dialog']");
      if (targets.length) failures.push({ viewport: `${width}px ${label}`, targets });
      const bounds = await dialog.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right, viewport: innerWidth, documentWidth: document.documentElement.scrollWidth };
      });
      expect(bounds.left, `${width}px ${label} extends beyond the left edge`).toBeGreaterThanOrEqual(-1);
      expect(bounds.right, `${width}px ${label} extends beyond the right edge`).toBeLessThanOrEqual(bounds.viewport + 1);
      expect(bounds.documentWidth, `${width}px ${label} causes page overflow`).toBe(bounds.viewport);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(trigger, `${width}px ${label} did not restore trigger focus`).toBeFocused();
    }

    if (width < 1024) {
      await page.goto(baseURL, { waitUntil: "networkidle" });
      await checkDialog("navigation", page.getByRole("button", { name: "Open navigation menu" }), "Navigation menu");
    }
    await page.goto(`${baseURL}/cars`, { waitUntil: "networkidle" });
    await checkDialog("filters", page.getByRole("button", { name: "Filters", exact: true }), "Find your vehicle");

    await page.goto(`${baseURL}/cars/mercedes-g63-2023`, { waitUntil: "networkidle" });
    const inquiryTrigger = width < 1024
      ? page.locator(".mobile-contact-bar").getByRole("button", { name: /Send inquiry/ })
      : page.locator(".detail-sidebar").getByRole("button", { name: /Send inquiry/ });
    await checkDialog("inquiry", inquiryTrigger, "Ask the seller");

    await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "admin" } });
    await page.goto(`${baseURL}/admin`, { waitUntil: "networkidle" });
    await page.locator(".dashboard-mobile-tabs:visible, .dashboard-sidebar:visible").getByRole("button", { name: "Listings", exact: true }).click();
    await checkDialog("admin review", page.getByRole("button", { name: "Review listing" }).first(), "Review listing");
    await context.close();
    console.log(`✓ open-dialog target audit ${width}px complete`);
  }
  await mkdir("artifacts", { recursive: true });
  await writeFile("artifacts/open-dialog-target-report.json", JSON.stringify(failures, null, 2));
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});
