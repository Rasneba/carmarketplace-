import { test, expect, type Locator } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";

test("skip link, menu focus trap, searchable select, and sheet Escape restore focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();

  const menuButton = page.getByRole("button", { name: "Open navigation menu" });
  await menuButton.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", { name: "Close navigation menu", exact: true }).last()).toBeFocused();
  const firstMenuLink = dialog.getByRole("link", { name: "Ethiopia Luxury Motors home" });
  await firstMenuLink.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("link", { name: /Install mobile app/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(firstMenuLink).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(menuButton).toBeFocused();

  await page.goto(`${baseURL}/cars`, { waitUntil: "networkidle" });
  const filterButton = page.getByRole("button", { name: "Filters", exact: true });
  await filterButton.click();
  const sheet = page.getByRole("dialog", { name: "Find your vehicle" });
  await expect(sheet).toBeVisible();
  const brandTrigger = sheet.locator(".searchable-trigger").first();
  await brandTrigger.click();
  const search = page.getByLabel("Search Brand", { exact: true });
  await expect(search).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".searchable-popover [role='option']").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeVisible();
  await expect(brandTrigger).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(filterButton).toBeFocused();
});

test("inquiry and admin sheets trap focus and survive immediate Escape interruption", async ({ browser }) => {
  test.setTimeout(120_000);
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : 900 }, isMobile: width < 768, hasTouch: width < 768 });
    const page = await context.newPage();

    async function checkSheet(trigger: Locator, name: string, lastButtonName: string) {
      await trigger.click();
      const dialog = page.getByRole("dialog", { name, exact: true });
      await expect(dialog).toBeVisible();
      const close = dialog.getByRole("button", { name: `Close ${name}`, exact: true });
      const last = dialog.getByRole("button", { name: lastButtonName, exact: true });
      await expect(close).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(last).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(close).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();

      await trigger.click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await page.waitForTimeout(250);
      await expect(trigger, `${width}px ${name} allowed delayed focus to escape after interruption`).toBeFocused();
    }

    await page.goto(`${baseURL}/cars/mercedes-g63-2023`, { waitUntil: "networkidle" });
    const inquiryTrigger = width < 1024
      ? page.locator(".mobile-contact-bar").getByRole("button", { name: /Send inquiry/ })
      : page.locator(".detail-sidebar").getByRole("button", { name: /Send inquiry/ });
    await checkSheet(inquiryTrigger, "Ask the seller", "Send demo inquiry");

    await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "admin" } });
    await page.goto(`${baseURL}/admin`, { waitUntil: "networkidle" });
    await page.locator(".dashboard-mobile-tabs:visible, .dashboard-sidebar:visible").getByRole("button", { name: "Listings", exact: true }).click();
    await checkSheet(page.getByRole("button", { name: "Review listing" }).first(), "Review listing", "Approve");
    await context.close();
    console.log(`✓ dialog focus and interruption ${width}px`);
  }
});

test("fixed mobile navigation and contact bars never cover final page content", async ({ browser }) => {
  for (const width of [320, 390, 768]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    const page = await context.newPage();
    for (const route of ["/", "/cars", "/cars/mercedes-g63-2023", "/search", "/sell", "/favorites", "/account", "/login", "/offline"]) {
      await page.goto(baseURL + route, { waitUntil: "networkidle" });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(80);
      const clearance = await page.evaluate(() => {
        const bars = [...document.querySelectorAll<HTMLElement>(".bottom-nav,.mobile-contact-bar")].filter((element) => getComputedStyle(element).display !== "none").map((element) => element.getBoundingClientRect().top);
        const fixedTop = Math.min(...bars);
        const footer = document.querySelector<HTMLElement>(".footer, .offline-page > section");
        const lastLink = document.querySelector<HTMLElement>(".footer-bottom a:last-child");
        return { fixedTop, footerBottom: footer?.getBoundingClientRect().bottom, lastLinkBottom: lastLink?.getBoundingClientRect().bottom };
      });
      expect(Number.isFinite(clearance.fixedTop), `${width}px ${route} has no fixed bar`).toBe(true);
      expect(clearance.footerBottom!, `${width}px ${route} footer is covered`).toBeLessThanOrEqual(clearance.fixedTop + 1);
      if (clearance.lastLinkBottom !== undefined) expect(clearance.lastLinkBottom, `${width}px ${route} final link is covered`).toBeLessThanOrEqual(clearance.fixedTop + 1);
    }
    for (const [role, route] of [["dealer", "/dealer"], ["admin", "/admin"]] as const) {
      await context.request.post(`${baseURL}/api/auth/demo`, { data: { role } });
      await page.goto(baseURL + route, { waitUntil: "networkidle" });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(80);
      const clearance = await page.evaluate(() => ({ fixedTop: document.querySelector<HTMLElement>(".bottom-nav")!.getBoundingClientRect().top, contentBottom: document.querySelector<HTMLElement>(".dashboard-demo-footer")!.getBoundingClientRect().bottom }));
      expect(clearance.contentBottom, `${width}px ${route} final content is covered`).toBeLessThanOrEqual(clearance.fixedTop + 1);
    }
    await context.close();
    console.log(`✓ fixed-bar clearance ${width}px`);
  }
});
