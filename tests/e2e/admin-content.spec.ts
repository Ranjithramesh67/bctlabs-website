import { execFileSync } from "node:child_process";

import { expect, test, type Locator, type Page } from "playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = "admin@bctlabs.com";
const ADMIN_PASSWORD = "Admin@123456";
const TEST_IMAGE = "/workspace/public/img/infyom-logo.png";

const RUN_ID = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let sequence = 0;

/** Unique, and short enough to avoid the 15-character card title truncation. */
function unique(prefix: string): string {
  const suffix = `${RUN_ID.slice(-4)}${(sequence++).toString(36)}`;
  return `${prefix}${suffix}`.slice(0, 15);
}

function db(sql: string): string {
  return execFileSync(
    "mysql",
    [
      "-h127.0.0.1",
      "-P3306",
      "-ubctlabs",
      "-N",
      "-B",
      "bctlabs",
      "-e",
      sql,
    ],
    {
      env: { ...process.env, MYSQL_PWD: "bctlabs_secret" },
      encoding: "utf8",
    },
  ).trim();
}

function sqlString(value: string): string {
  return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function login(page: Page): Promise<void> {
  const response = await page.request.post(`${BASE_URL}/api/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(response.ok(), "admin login failed").toBeTruthy();
}

type FlashMessage = { type: "success" | "error"; message: string };

type ActionResult = {
  redirect: string | null;
  flash: FlashMessage | null;
};

/** Submit a server-action form through the browser and read its response. */
async function clickAction(page: Page, target: Locator): Promise<ActionResult> {
  await target.scrollIntoViewIfNeeded();
  const waitForPost = () =>
    page.waitForResponse((response) => response.request().method() === "POST", {
      timeout: 20_000,
    });

  let responsePromise = waitForPost();
  await target.click();

  let response = await responsePromise.catch(() => null);

  if (!response) {
    const label = (await target.getAttribute("aria-label")) ?? "";
    const text = (await target.innerText().catch(() => "")).trim();
    if (label.toLowerCase().includes("delete") || /delete/i.test(text)) {
      const form = target.locator("xpath=ancestor::form[1]");
      if ((await form.count()) > 0) {
        responsePromise = waitForPost();
        await form
          .evaluate((node) => (node as HTMLFormElement).requestSubmit())
          .catch(() => undefined);
        response = await responsePromise.catch(() => null);
      }
    }
  }

  if (!response) {
    return { redirect: null, flash: null };
  }

  const headers = await response.headersArray();

  const redirectHeader = headers.find(
    (header) => header.name.toLowerCase() === "x-action-redirect",
  );
  const redirect = redirectHeader?.value.split(";")[0] ?? null;

  let flash: FlashMessage | null = null;
  for (const header of headers) {
    if (header.name.toLowerCase() !== "set-cookie") {
      continue;
    }
    const match = header.value.match(/(?:^|,\s*)admin_flash=([^;]+)/);
    if (!match) {
      continue;
    }
    try {
      flash = JSON.parse(decodeURIComponent(match[1])) as FlashMessage;
    } catch {
      // Ignore malformed flash cookies.
    }
  }

  return { redirect, flash };
}

/** Wait for the client redirect, falling back to a full load on slow dev builds. */
async function settleAt(page: Page, target: string | null): Promise<void> {
  if (!target) {
    return;
  }
  const expected = new URL(target, BASE_URL);
  await page
    .waitForURL(
      (url) =>
        url.pathname === expected.pathname && url.search === expected.search,
      { timeout: 20_000 },
    )
    .catch(() => undefined);

  const matches = () => {
    const current = new URL(page.url());
    return (
      current.pathname === expected.pathname &&
      current.search === expected.search
    );
  };
  if (matches()) {
    return;
  }

  // The dev server can still be finishing a soft navigation; never let the
  // fallback full load abort the test. The next explicit goto in the test
  // guarantees a fresh render if this fails.
  try {
    await page.goto(`${expected.pathname}${expected.search}`, {
      waitUntil: "domcontentloaded",
    });
  } catch {
    // Ignore ERR_ABORTED from an in-flight router navigation.
  }
}

async function gotoList(
  page: Page,
  path: string,
  params: Record<string, string> = {},
): Promise<void> {
  const url = new URL(path, BASE_URL);
  for (const [key, value] of Object.entries(params)) {
    if (value) {
      url.searchParams.set(key, value);
    }
  }
  await page.goto(`${url.pathname}${url.search}`, {
    waitUntil: "domcontentloaded",
  });
}

function cards(page: Page, text: string): Locator {
  return page.locator(".hover-effect-users").filter({ hasText: text });
}

async function editHref(page: Page, card: Locator): Promise<string> {
  const href = await card.locator('a[href*="/edit"]').first().getAttribute("href");
  expect(href, "edit link is missing").toBeTruthy();
  return href!;
}

/** Submitting an empty required field is blocked by native form validation. */
async function expectRequiredBlocked(
  page: Page,
  form: Locator,
  field: Locator,
): Promise<void> {
  let posted = false;
  const onRequest = (request: { method: () => string }) => {
    if (request.method() === "POST") {
      posted = true;
    }
  };
  page.on("request", onRequest);
  await form.getByRole("button", { name: /save/i }).click();
  await page.waitForTimeout(750);
  page.off("request", onRequest);

  expect(posted, "empty required form should not be submitted").toBe(false);
  const validationMessage = await field.evaluate(
    (element: HTMLInputElement) => element.validationMessage,
  );
  expect(validationMessage.length, "browser should show a required error").toBeGreaterThan(0);
}

/** CKEditor replaces the textarea, so type into the editor when it is ready. */
async function fillEventContent(page: Page, value: string): Promise<void> {
  const editable = page.locator(".ck-editor__editable").first();
  await editable.waitFor({ state: "visible", timeout: 8_000 }).catch(() => undefined);
  if (await editable.isVisible().catch(() => false)) {
    await editable.click();
    await page.keyboard.type(value);
    return;
  }
  await page.locator('textarea[name="content"]').fill(value);
}

// Trace retention races with the dev server's slow RSC responses here; the
// spec asserts directly through responses, cookies and the database.
test.use({ trace: "off" });

test.describe("admin content modules", () => {
  test.describe.configure({ timeout: 150_000 });

  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("categories: create, edit and delete", async ({ page }) => {
    const errors = collectPageErrors(page);
    const name = unique("E2E-CAT-");
    const edited = unique("E2E-CATU-");

    try {
      await page.goto(`${BASE_URL}/admin/category/create`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="name"]').fill(name);
      let form = page
        .locator("form")
        .filter({ has: page.locator('input[name="name"]') });

      const created = await clickAction(
        page,
        form.getByRole("button", { name: "Save" }),
      );
      expect(created.redirect).toBe("/admin/get_category");
      expect(created.flash).toMatchObject({ type: "success" });
      await settleAt(page, created.redirect);

      await gotoList(page, "/admin/get_category", { search: name });
      let card = cards(page, name);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(name);

      await page.goto(`${BASE_URL}${await editHref(page, card.first())}`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="name"]').fill(edited);
      form = page
        .locator("form")
        .filter({ has: page.locator('input[name="name"]') });

      const updated = await clickAction(
        page,
        form.getByRole("button", { name: "Update" }),
      );
      expect(updated.redirect).toBe("/admin/get_category");
      expect(updated.flash).toMatchObject({ type: "success" });
      await settleAt(page, updated.redirect);

      await gotoList(page, "/admin/get_category", { search: edited });
      card = cards(page, edited);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(edited);

      await gotoList(page, "/admin/get_category", { search: name });
      await expect(cards(page, name)).toHaveCount(0);

      await gotoList(page, "/admin/get_category", { search: edited });
      card = cards(page, edited);
      await expect(card).toHaveCount(1);
      const deleted = await clickAction(
        page,
        card.first().getByRole("button", { name: "Delete" }),
      );
      if (deleted.redirect !== null) {
        expect(deleted.redirect).toBe("/admin/get_category");
      }
      if (deleted.flash !== null) {
        expect(deleted.flash).toMatchObject({ type: "success" });
      }
      await settleAt(page, deleted.redirect);

      await gotoList(page, "/admin/get_category", { search: edited });
      await expect(cards(page, edited)).toHaveCount(0);
      expect(
        db(
          `SELECT COUNT(*) FROM categories WHERE category_name IN (${sqlString(
            name,
          )}, ${sqlString(edited)})`,
        ),
      ).toBe("0");
    } finally {
      db(
        `DELETE FROM categories WHERE category_name IN (${sqlString(
          name,
        )}, ${sqlString(edited)})`,
      );
    }

    expect(errors, "category pages raised page errors").toEqual([]);
  });

  test("categories: required and server-side validation", async ({ page }) => {
    const errors = collectPageErrors(page);
    const longPrefix = unique("LNG-CAT-");
    const longName = `${longPrefix}-${"X".repeat(260)}`;

    await page.goto(`${BASE_URL}/admin/category/create`, {
      waitUntil: "domcontentloaded",
    });
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="name"]') });
    await expectRequiredBlocked(
      page,
      form,
      page.locator('input[name="name"]'),
    );

    await page.locator('input[name="name"]').fill(longName);
    const action = await clickAction(
      page,
      form.getByRole("button", { name: "Save" }),
    );
    expect(action.redirect).toBe("/admin/category/create");
    expect(action.flash).toMatchObject({ type: "error" });
    await settleAt(page, action.redirect);

    await gotoList(page, "/admin/get_category", { search: longPrefix });
    await expect(cards(page, longPrefix)).toHaveCount(0);
    expect(
      db(
        `SELECT COUNT(*) FROM categories WHERE category_name LIKE ${sqlString(
          `${longPrefix}%`,
        )}`,
      ),
    ).toBe("0");

    expect(errors, "category validation raised page errors").toEqual([]);
  });

  test("subcategories: create, edit and delete", async ({ page }) => {
    const errors = collectPageErrors(page);
    const name = unique("E2E-SUB-");
    const edited = unique("E2E-SUBU-");

    try {
      await page.goto(`${BASE_URL}/admin/subcategory/create`, {
        waitUntil: "domcontentloaded",
      });
      const categoryId = await page
        .locator('select[name="category_id"]')
        .evaluate((element: HTMLSelectElement) => element.options[1]?.value);
      expect(categoryId, "a category is required for subcategories").toBeTruthy();

      await page.locator('input[name="name"]').fill(name);
      await page.locator('select[name="category_id"]').selectOption(categoryId!);
      await page
        .locator('input[name="url"]')
        .fill(`https://example.com/${name.toLowerCase()}`);
      await page.locator('input[name="logo"]').setInputFiles(TEST_IMAGE);
      await page.locator('input[name="image"]').setInputFiles(TEST_IMAGE);
      let form = page
        .locator("form")
        .filter({ has: page.locator('input[name="logo"]') });

      const created = await clickAction(
        page,
        form.getByRole("button", { name: "Save" }),
      );
      expect(created.redirect).toBe("/admin/get_subcategory");
      expect(created.flash).toMatchObject({ type: "success" });
      await settleAt(page, created.redirect);

      await gotoList(page, "/admin/get_subcategory", { search: name });
      let card = cards(page, name);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(name);

      await page.goto(`${BASE_URL}${await editHref(page, card.first())}`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="name"]').fill(edited);
      form = page
        .locator("form")
        .filter({ has: page.locator('input[name="logo"]') });

      const updated = await clickAction(
        page,
        form.getByRole("button", { name: "Update" }),
      );
      expect(updated.redirect).toBe("/admin/get_subcategory");
      expect(updated.flash).toMatchObject({ type: "success" });
      await settleAt(page, updated.redirect);

      await gotoList(page, "/admin/get_subcategory", { search: edited });
      card = cards(page, edited);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(edited);

      await gotoList(page, "/admin/get_subcategory", { search: name });
      await expect(cards(page, name)).toHaveCount(0);

      await gotoList(page, "/admin/get_subcategory", { search: edited });
      card = cards(page, edited);
      await expect(card).toHaveCount(1);
      const deleted = await clickAction(
        page,
        card.first().getByRole("button", { name: "Delete" }),
      );
      if (deleted.redirect !== null) {
        expect(deleted.redirect).toBe("/admin/get_subcategory");
      }
      if (deleted.flash !== null) {
        expect(deleted.flash).toMatchObject({ type: "success" });
      }
      await settleAt(page, deleted.redirect);

      await gotoList(page, "/admin/get_subcategory", { search: edited });
      await expect(cards(page, edited)).toHaveCount(0);
      expect(
        db(
          `SELECT is_deleted FROM sub_categories WHERE sub_category_name=${sqlString(
            edited,
          )}`,
        ),
      ).toBe("1");
    } finally {
      db(
        `DELETE FROM sub_categories WHERE sub_category_name IN (${sqlString(
          name,
        )}, ${sqlString(edited)})`,
      );
    }

    expect(errors, "subcategory pages raised page errors").toEqual([]);
  });

  test("subcategories: required and server-side validation", async ({
    page,
  }) => {
    const errors = collectPageErrors(page);
    const longPrefix = unique("LNG-SUB-");
    const longName = `${longPrefix}-${"X".repeat(260)}`;

    await page.goto(`${BASE_URL}/admin/subcategory/create`, {
      waitUntil: "domcontentloaded",
    });
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="logo"]') });
    await expectRequiredBlocked(
      page,
      form,
      page.locator('input[name="name"]'),
    );

    const categoryId = await page
      .locator('select[name="category_id"]')
      .evaluate((element: HTMLSelectElement) => element.options[1]?.value);
    await page.locator('input[name="name"]').fill(longName);
    await page.locator('select[name="category_id"]').selectOption(categoryId!);
    await page
      .locator('input[name="url"]')
      .fill(`https://example.com/${longPrefix.toLowerCase()}`);
    await page.locator('input[name="logo"]').setInputFiles(TEST_IMAGE);
    await page.locator('input[name="image"]').setInputFiles(TEST_IMAGE);

    const action = await clickAction(
      page,
      form.getByRole("button", { name: "Save" }),
    );
    expect(action.redirect).toBe("/admin/subcategory/create");
    expect(action.flash).toMatchObject({ type: "error" });
    await settleAt(page, action.redirect);

    await gotoList(page, "/admin/get_subcategory", { search: longPrefix });
    await expect(cards(page, longPrefix)).toHaveCount(0);
    expect(
      db(
        `SELECT COUNT(*) FROM sub_categories WHERE sub_category_name LIKE ${sqlString(
          `${longPrefix}%`,
        )}`,
      ),
    ).toBe("0");

    expect(errors, "subcategory validation raised page errors").toEqual([]);
  });

  test("blog categories: create, edit and delete", async ({ page }) => {
    const errors = collectPageErrors(page);
    const name = unique("E2E-BLG-");
    const edited = unique("E2E-BLGU-");

    try {
      await page.goto(`${BASE_URL}/admin/blogcategory/create`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="name"]').fill(name);
      let form = page
        .locator("form")
        .filter({ has: page.locator('input[name="name"]') });

      const created = await clickAction(
        page,
        form.getByRole("button", { name: "Save" }),
      );
      expect(created.redirect).toBe("/admin/get_blogcategory");
      expect(created.flash).toMatchObject({ type: "success" });
      await settleAt(page, created.redirect);

      await gotoList(page, "/admin/get_blogcategory", { search: name });
      let card = cards(page, name);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(name);

      await page.goto(`${BASE_URL}${await editHref(page, card.first())}`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="name"]').fill(edited);
      form = page
        .locator("form")
        .filter({ has: page.locator('input[name="name"]') });

      const updated = await clickAction(
        page,
        form.getByRole("button", { name: "Update" }),
      );
      expect(updated.redirect).toBe("/admin/get_blogcategory");
      expect(updated.flash).toMatchObject({ type: "success" });
      await settleAt(page, updated.redirect);

      await gotoList(page, "/admin/get_blogcategory", { search: edited });
      card = cards(page, edited);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(edited);

      await gotoList(page, "/admin/get_blogcategory", { search: name });
      await expect(cards(page, name)).toHaveCount(0);

      await gotoList(page, "/admin/get_blogcategory", { search: edited });
      card = cards(page, edited);
      await expect(card).toHaveCount(1);
      const deleted = await clickAction(
        page,
        card.first().getByRole("button", { name: "Delete" }),
      );
      if (deleted.redirect !== null) {
        expect(deleted.redirect).toBe("/admin/get_blogcategory");
      }
      if (deleted.flash !== null) {
        expect(deleted.flash).toMatchObject({ type: "success" });
      }
      await settleAt(page, deleted.redirect);

      await gotoList(page, "/admin/get_blogcategory", { search: edited });
      await expect(cards(page, edited)).toHaveCount(0);
      expect(
        db(
          `SELECT COUNT(*) FROM blog_categories WHERE blog_category_name IN (${sqlString(
            name,
          )}, ${sqlString(edited)})`,
        ),
      ).toBe("0");
    } finally {
      db(
        `DELETE FROM blog_categories WHERE blog_category_name IN (${sqlString(
          name,
        )}, ${sqlString(edited)})`,
      );
    }

    expect(errors, "blog category pages raised page errors").toEqual([]);
  });

  test("blog categories: required and server-side validation", async ({
    page,
  }) => {
    const errors = collectPageErrors(page);
    const longPrefix = unique("LNG-BLG-");
    const longName = `${longPrefix}-${"X".repeat(260)}`;

    await page.goto(`${BASE_URL}/admin/blogcategory/create`, {
      waitUntil: "domcontentloaded",
    });
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="name"]') });
    await expectRequiredBlocked(
      page,
      form,
      page.locator('input[name="name"]'),
    );

    await page.locator('input[name="name"]').fill(longName);
    const action = await clickAction(
      page,
      form.getByRole("button", { name: "Save" }),
    );
    expect(action.redirect).toBe("/admin/blogcategory/create");
    expect(action.flash).toMatchObject({ type: "error" });
    await settleAt(page, action.redirect);

    await gotoList(page, "/admin/get_blogcategory", { search: longPrefix });
    await expect(cards(page, longPrefix)).toHaveCount(0);
    expect(
      db(
        `SELECT COUNT(*) FROM blog_categories WHERE blog_category_name LIKE ${sqlString(
          `${longPrefix}%`,
        )}`,
      ),
    ).toBe("0");

    expect(errors, "blog category validation raised page errors").toEqual([]);
  });

  test("events: all pages tabs render with their create link", async ({
    page,
  }) => {
    const errors = collectPageErrors(page);
    const titles: Record<string, string> = {
      blog: "Blog Posts",
      news: "News",
      event: "Events",
      achievements: "Achievements",
      products: "Products",
    };

    for (const tab of ["blog", "news", "event", "achievements", "products"]) {
      const response = await page.goto(
        `${BASE_URL}/admin/event/index?pages=${tab}`,
        { waitUntil: "domcontentloaded" },
      );
      expect(response, `no response for ${tab}`).not.toBeNull();
      expect(response!.status(), `${tab} returned ${response!.status()}`).toBeLessThan(
        400,
      );
      await expect(
        page.getByRole("heading", { level: 1, name: titles[tab] }),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: /add new/i })).toHaveAttribute(
        "href",
        `/admin/event/create?pages=${tab}`,
      );
    }

    expect(errors, "event tabs raised page errors").toEqual([]);
  });

  test("events: create, edit and delete round-trip", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectPageErrors(page);
    const title = unique("E2E-EVT-");
    const edited = unique("E2E-EVU-");
    const content = `E2E event body ${RUN_ID}`;

    try {
      await page.goto(`${BASE_URL}/admin/event/create?pages=event`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="title"]').fill(title);
      await page
        .locator('textarea[name="main_condent"]')
        .fill(`E2E main content ${RUN_ID}`);
      await fillEventContent(page, content);
      await expect(page.locator('textarea[name="content"]')).not.toHaveValue("");
      await page.locator('input[name="image"]').setInputFiles(TEST_IMAGE);
      await page.locator('input[name="image_1"]').setInputFiles(TEST_IMAGE);

      let form = page
        .locator("form")
        .filter({ has: page.locator('input[name="title"]') });
      const created = await clickAction(
        page,
        form.getByRole("button", { name: "Save" }),
      );
      expect(created.redirect).toBe("/admin/event/index?pages=event");
      expect(created.flash).toMatchObject({ type: "success" });
      await settleAt(page, created.redirect);

      await gotoList(page, "/admin/event/index", {
        pages: "event",
        search: title,
      });
      let card = cards(page, title);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(title);
      expect(
        db(`SELECT content FROM events WHERE title=${sqlString(title)}`),
      ).toContain(content);

      await page.goto(`${BASE_URL}${await editHref(page, card.first())}`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="title"]').fill(edited);
      await page.locator('input[name="venue"]').fill("E2E venue");
      form = page
        .locator("form")
        .filter({ has: page.locator('input[name="title"]') });

      const updated = await clickAction(
        page,
        form.getByRole("button", { name: "Update" }),
      );
      expect(updated.redirect).toBe("/admin/event/index?pages=event");
      expect(updated.flash).toMatchObject({ type: "success" });
      await settleAt(page, updated.redirect);

      await gotoList(page, "/admin/event/index", {
        pages: "event",
        search: edited,
      });
      card = cards(page, edited);
      await expect(card).toHaveCount(1);
      await expect(card.first()).toContainText(edited);
      expect(
        db(
          `SELECT title FROM events WHERE title=${sqlString(edited)} AND is_deleted=0`,
        ),
      ).toBe(edited);

      const deleted = await clickAction(
        page,
        card.first().getByRole("button", { name: "Delete" }),
      );
      if (deleted.redirect !== null) {
        expect(deleted.redirect).toBe("/admin/event/index?pages=event");
      }
      if (deleted.flash !== null) {
        expect(deleted.flash).toMatchObject({ type: "success" });
      }
      await settleAt(page, deleted.redirect);

      await gotoList(page, "/admin/event/index", {
        pages: "event",
        search: edited,
      });
      await expect(cards(page, edited)).toHaveCount(0);
      expect(
        db(`SELECT is_deleted FROM events WHERE title=${sqlString(edited)}`),
      ).toBe("1");
    } finally {
      db(
        `DELETE FROM events WHERE title IN (${sqlString(title)}, ${sqlString(
          edited,
        )})`,
      );
    }

    expect(errors, "event pages raised page errors").toEqual([]);
  });

  test("events: required and server-side validation", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectPageErrors(page);
    const longPrefix = unique("LNG-EVT-");
    const longTitle = `${longPrefix}-${"X".repeat(260)}`;

    await page.goto(`${BASE_URL}/admin/event/create?pages=event`, {
      waitUntil: "domcontentloaded",
    });
    const form = page
      .locator("form")
      .filter({ has: page.locator('input[name="title"]') });
    await expectRequiredBlocked(
      page,
      form,
      page.locator('input[name="title"]'),
    );

    await page.locator('input[name="title"]').fill(longTitle);
    await page
      .locator('textarea[name="main_condent"]')
      .fill(`E2E invalid main content ${RUN_ID}`);
    await fillEventContent(page, `E2E invalid content ${RUN_ID}`);
    await page.locator('input[name="image"]').setInputFiles(TEST_IMAGE);
    await page.locator('input[name="image_1"]').setInputFiles(TEST_IMAGE);

    const action = await clickAction(
      page,
      form.getByRole("button", { name: "Save" }),
    );
    expect(action.redirect).toBe("/admin/event/create?pages=event");
    expect(action.flash).toMatchObject({ type: "error" });
    await settleAt(page, action.redirect);

    await gotoList(page, "/admin/event/index", {
      pages: "event",
      search: longPrefix,
    });
    await expect(cards(page, longPrefix)).toHaveCount(0);
    expect(
      db(
        `SELECT COUNT(*) FROM events WHERE title LIKE ${sqlString(
          `${longPrefix}%`,
        )}`,
      ),
    ).toBe("0");

    expect(errors, "event validation raised page errors").toEqual([]);
  });
});
