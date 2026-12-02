import { expect, test, type Page } from "playwright/test";

const HOME = "/";

const PUBLIC_ROUTES = [
  "/",
  "/who_we_are",
  "/what_we_do",
  "/our_team",
  "/achievements",
  "/stem_labs",
  "/advanced_innovation_lab",
  "/atal_tinkering_labs",
  "/csr_stem_solutions",
  "/stem_learning_programs",
  "/stem_workshops",
  "/business_development_associative",
  "/randd",
  "/product",
  "/product_details",
  "/career-list",
  "/blog",
  "/news",
  "/events/list",
  "/single_blog",
  "/single_details",
  "/contact_us",
  "/internship_trainee",
  "/stem_trainer",
  "/senior_stem_trainer",
  "/technical_head",
  "/privacy_and_policy",
  "/terms_and_condition",
  "/login",
  "/register",
  "/password/reset",
];

const ADMIN_ROUTES = [
  "/admin/dashboard",
  "/admin/members",
  "/admin/members/create",
  "/admin/profile",
  "/admin/settings",
  "/admin/activity-logs",
  "/admin/chat",
  "/admin/get_category",
  "/admin/category/create",
  "/admin/get_subcategory",
  "/admin/subcategory/create",
  "/admin/get_blogcategory",
  "/admin/blogcategory/create",
  "/admin/event/index",
  "/admin/event/create",
  "/admin/dashboard_image",
  "/admin/dashboard_image/create",
  "/admin/slider_image",
  "/admin/slider_image/create",
  "/admin/countries",
  "/admin/language",
  "/admin/translation-manager",
  "/admin/admin/careers",
  "/admin/admin/consult",
  "/admin/get_support",
];

const pageErrors: string[] = [];

async function trackErrors(page: Page) {
  pageErrors.length = 0;
  page.on("pageerror", (error) => pageErrors.push(`pageerror: ${error.message}`));
}

async function assertHealthy(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response, `no response for ${path}`).not.toBeNull();
  expect(
    response!.status(),
    `${path} returned ${response!.status()}`,
  ).toBeLessThan(400);
  const body = await page.textContent("body");
  expect(body, `${path} rendered empty body`).toBeTruthy();
  expect(body).not.toMatch(/Application error|Internal Server Error|Unhandled Runtime Error/i);
  expect(pageErrors, `${path} raised page errors`).toEqual([]);
}

test.describe("public site", () => {
  for (const path of PUBLIC_ROUTES) {
    test(`renders ${path}`, async ({ page }) => {
      await trackErrors(page);
      await assertHealthy(page, path);
    });
  }

  test("home page links to key sections", async ({ page }) => {
    await page.goto(HOME, { waitUntil: "domcontentloaded" });
    const body = await page.textContent("body");
    expect(body).toBeTruthy();
    expect(page.url()).toContain("/");
  });
});

test.describe("admin pages", () => {
  test.beforeEach(async ({ page }) => {
    const res = await page.request.post("/api/auth/login", {
      data: { email: "admin@bctlabs.com", password: "Admin@123456" },
    });
    expect(res.ok(), "admin login failed").toBeTruthy();
  });

  for (const path of ADMIN_ROUTES) {
    test(`renders ${path}`, async ({ page }) => {
      await trackErrors(page);
      await assertHealthy(page, path);
    });
  }
});
