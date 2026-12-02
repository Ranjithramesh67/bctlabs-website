import { execFileSync } from "node:child_process";

import { expect, test, type Page } from "playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const ADMIN_EMAIL = "admin@bctlabs.com";
const ADMIN_PASSWORD = "Admin@123456";
const TEST_IMAGE = "/workspace/public/img/infyom-logo.png";

const RUN_ID =
  Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Unique but short enough not to be truncated by the language cards. */
const shortId = (prefix: string) => `${prefix}${RUN_ID.slice(-5)}`;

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

async function gotoHealthy(page: Page, path: string): Promise<void> {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response, `no response for ${path}`).not.toBeNull();
  expect(response!.status(), `${path} returned ${response!.status()}`).toBeLessThan(
    400,
  );
  const body = await page.textContent("body");
  expect(body, `${path} rendered an empty body`).toBeTruthy();
  expect(body).not.toMatch(
    /Application error|Internal Server Error|Unhandled Runtime Error/i,
  );
}

async function submitAndWaitForPost(
  page: Page,
  pathPart: string,
  click: () => Promise<void>,
): Promise<void> {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().includes(pathPart),
  );
  await click();
  const response = await responsePromise;
  expect(response.status(), `${pathPart} POST failed`).toBeLessThan(400);
}

test.describe.configure({ timeout: 120_000 });

test.use({ trace: "off" });

test.describe("admin system modules", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("slider images: list, create, edit and delete", async ({ page }) => {
    const errors = collectPageErrors(page);
    const title = `E2E Slider ${RUN_ID}`;
    const editedTitle = `${title} edited`;
    const description = `Slider description ${RUN_ID}`;
    const stateId = db(
      "SELECT id FROM states WHERE country_id = 101 ORDER BY id ASC LIMIT 1",
    );

    try {
      await gotoHealthy(page, "/admin/slider_image");
      await expect(
        page.getByRole("heading", { level: 1, name: "Slider image" }),
      ).toBeVisible();
      await expect(page.locator("table thead")).toContainText("Title");
      await expect(page.locator("table thead")).toContainText("Actions");

      await page.goto(`${BASE_URL}/admin/slider_image/create`, {
        waitUntil: "domcontentloaded",
      });
      await expect(
        page.getByRole("heading", { level: 1, name: "Add Slider image" }),
      ).toBeVisible();

      await page.locator('input[name="title"]').fill(title);
      await page.locator('textarea[name="description"]').fill(description);
      await page.locator('select[name="state_id"]').selectOption(stateId);
      await page.locator('input[name="start_date"]').fill("2026-01-01");
      await page.locator('input[name="end_date"]').fill("2026-12-31");
      await page.locator('input[name="image"]').setInputFiles(TEST_IMAGE);

      await Promise.all([
        page.waitForURL(/\/admin\/slider_image$/),
        page.getByRole("button", { name: "Save" }).click(),
      ]);

      let row = page.locator("tbody tr").filter({ hasText: title });
      await expect(row).toHaveCount(1);
      expect(
        db(`SELECT COUNT(*) FROM sliders WHERE slider_title=${sqlString(title)}`),
      ).toBe("1");

      await row.locator('a[href*="/edit"]').click();
      await page.waitForURL(/\/admin\/slider_image\/\d+\/edit$/);
      await page.waitForLoadState("load");
      await expect(
        page.getByRole("heading", { level: 1, name: "Edit Slider Image" }),
      ).toBeVisible();
      await page.locator('input[name="title"]').fill(editedTitle);
      await Promise.all([
        page.waitForURL(/\/admin\/slider_image$/),
        page.getByRole("button", { name: "Update" }).click(),
      ]);

      row = page.locator("tbody tr").filter({ hasText: editedTitle });
      await expect(row).toHaveCount(1);
      expect(
        db(
          `SELECT slider_title FROM sliders WHERE slider_title=${sqlString(
            editedTitle,
          )}`,
        ),
      ).toBe(editedTitle);

      await row.locator('button[type="submit"]').click();
      await expect(
        page.locator("tbody tr").filter({ hasText: editedTitle }),
      ).toHaveCount(0);
      expect(
        db(
          `SELECT COUNT(*) FROM sliders WHERE slider_title IN (${sqlString(
            title,
          )}, ${sqlString(editedTitle)})`,
        ),
      ).toBe("0");
    } finally {
      db(
        `DELETE FROM sliders WHERE slider_title IN (${sqlString(
          title,
        )}, ${sqlString(editedTitle)})`,
      );
    }

    expect(errors, "slider pages raised page errors").toEqual([]);
  });

  test("dashboard images: list, create, edit and delete", async ({ page }) => {
    const errors = collectPageErrors(page);
    const title = `E2E Dashboard ${RUN_ID}`;
    const editedTitle = `${title} edited`;
    const description = `Dashboard description ${RUN_ID}`;

    try {
      await gotoHealthy(page, "/admin/dashboard_image");
      await expect(
        page.getByRole("heading", { level: 1, name: "Dashboard image" }),
      ).toBeVisible();
      await expect(page.locator("table thead")).toContainText("Title");
      await expect(page.locator("table thead")).toContainText("Actions");

      await page.goto(`${BASE_URL}/admin/dashboard_image/create`, {
        waitUntil: "domcontentloaded",
      });
      await expect(
        page.getByRole("heading", { level: 1, name: "Add Dashboard image" }),
      ).toBeVisible();

      await page.locator('input[name="title"]').fill(title);
      await page.locator('textarea[name="description"]').fill(description);
      await page.locator('input[name="image"]').setInputFiles(TEST_IMAGE);

      await Promise.all([
        page.waitForURL(/\/admin\/dashboard_image$/),
        page.getByRole("button", { name: "Save" }).click(),
      ]);

      let row = page.locator("tbody tr").filter({ hasText: title });
      await expect(row).toHaveCount(1);
      expect(
        db(
          `SELECT COUNT(*) FROM dashboard_slider WHERE title=${sqlString(
            title,
          )}`,
        ),
      ).toBe("1");

      await row.locator('a[href*="/edit"]').click();
      await page.waitForURL(/\/admin\/dashboard_image\/\d+\/edit$/);
      await page.waitForLoadState("load");
      await expect(
        page.getByRole("heading", { level: 1, name: "Edit Dashboard Image" }),
      ).toBeVisible();
      await page.locator('input[name="title"]').fill(editedTitle);
      await Promise.all([
        page.waitForURL(/\/admin\/dashboard_image$/),
        page.getByRole("button", { name: "Update" }).click(),
      ]);

      row = page.locator("tbody tr").filter({ hasText: editedTitle });
      await expect(row).toHaveCount(1);
      expect(
        db(
          `SELECT title FROM dashboard_slider WHERE title=${sqlString(
            editedTitle,
          )}`,
        ),
      ).toBe(editedTitle);

      await row.locator('button[type="submit"]').click();
      await expect(
        page.locator("tbody tr").filter({ hasText: editedTitle }),
      ).toHaveCount(0);
      expect(
        db(
          `SELECT COUNT(*) FROM dashboard_slider WHERE title IN (${sqlString(
            title,
          )}, ${sqlString(editedTitle)})`,
        ),
      ).toBe("0");
    } finally {
      db(
        `DELETE FROM dashboard_slider WHERE title IN (${sqlString(
          title,
        )}, ${sqlString(editedTitle)})`,
      );
    }

    expect(errors, "dashboard image pages raised page errors").toEqual([]);
  });

  test("geo: countries -> states -> cities render real data", async ({
    page,
  }) => {
    const errors = collectPageErrors(page);
    const countryId = db(
      "SELECT c.id FROM countries c JOIN states s ON s.country_id = c.id JOIN cities ci ON ci.state_id = s.id GROUP BY c.id ORDER BY c.id ASC LIMIT 1",
    );
    const stateId = db(
      `SELECT s.id FROM states s JOIN cities ci ON ci.state_id = s.id WHERE s.country_id = ${Number(
        countryId,
      )} ORDER BY s.id ASC LIMIT 1`,
    );
    expect(Number(countryId)).toBeGreaterThan(0);
    expect(Number(stateId)).toBeGreaterThan(0);

    await gotoHealthy(page, "/admin/countries");
    await expect(
      page.getByRole("heading", { level: 1, name: "Countries" }),
    ).toBeVisible();
    const countryCards = page.locator(".hover-effect-country");
    expect(await countryCards.count()).toBeGreaterThan(0);

    const countryLink = page.locator(`a[href="/admin/states/${countryId}"]`);
    await expect(countryLink).toBeVisible();
    await countryLink.click();
    await page.waitForURL(new RegExp(`/admin/states/${countryId}$`));

    await expect(
      page.getByRole("heading", { level: 1, name: "States" }),
    ).toBeVisible();
    const stateCards = page.locator(".hover-effect-country");
    expect(await stateCards.count()).toBeGreaterThan(0);

    const stateLink = page.locator(`a[href="/admin/cities/${stateId}"]`);
    await expect(stateLink).toBeVisible();
    await stateLink.click();
    await page.waitForURL(new RegExp(`/admin/cities/${stateId}$`));

    await expect(
      page.getByRole("heading", { level: 1, name: "Cities" }),
    ).toBeVisible();
    expect(await page.locator(".hover-effect-country").count()).toBeGreaterThan(
      0,
    );

    expect(
      Number(
        db(
          `SELECT COUNT(*) FROM states WHERE country_id = ${Number(countryId)}`,
        ),
      ),
    ).toBeGreaterThan(0);
    expect(
      Number(
        db(`SELECT COUNT(*) FROM cities WHERE state_id = ${Number(stateId)}`),
      ),
    ).toBeGreaterThan(0);

    expect(errors, "geo pages raised page errors").toEqual([]);
  });

  test("languages: add, edit and delete a language", async ({ page }) => {
    const errors = collectPageErrors(page);
    const code = `zz${RUN_ID.slice(-4)}`;
    const description = shortId("Z");
    const editedDescription = shortId("Y");
    const searchUrl = `${BASE_URL}/admin/language?search=${encodeURIComponent(
      code,
    )}`;

    try {
      await gotoHealthy(page, "/admin/language");
      await expect(
        page.getByRole("heading", { level: 1, name: "Languages" }),
      ).toBeVisible();
      expect(await page.locator(".hover-effect-country").count()).toBeGreaterThan(
        0,
      );

      await page.getByRole("button", { name: /Add New/i }).click();
      const modal = page.locator(".modal.show");
      await expect(modal).toBeVisible();
      await modal.locator('input[name="name"]').fill(code);
      await modal.locator('input[name="description"]').fill(description);
      await submitAndWaitForPost(page, "/admin/language", () =>
        modal.getByRole("button", { name: "Save" }).click(),
      );
      await expect
        .poll(
          () =>
            db(`SELECT COUNT(*) FROM languages WHERE name=${sqlString(code)}`),
          { timeout: 15_000 },
        )
        .toBe("1");
      await page.goto(searchUrl, { waitUntil: "domcontentloaded" });
      let card = page
        .locator(".hover-effect-country")
        .filter({ hasText: description });
      await expect(card).toHaveCount(1);

      await page.waitForLoadState("networkidle");
      const editButton = card.locator('button.btn-warning');
      await expect(editButton).toBeVisible();
      const editModal = page.locator(".modal.show");
      for (let attempt = 0; attempt < 5; attempt += 1) {
        await editButton.click();
        if ((await editModal.count()) > 0) break;
        await page.waitForTimeout(1000);
      }
      await expect(editModal).toBeVisible();
      await editModal
        .locator('input[name="description"]')
        .fill(editedDescription);
      await submitAndWaitForPost(page, "/admin/language", () =>
        editModal.getByRole("button", { name: "Update" }).click(),
      );
      await expect
        .poll(
          () =>
            db(
              `SELECT description FROM languages WHERE name=${sqlString(code)}`,
            ),
          { timeout: 15_000 },
        )
        .toBe(editedDescription);
      await page.goto(searchUrl, { waitUntil: "domcontentloaded" });
      card = page
        .locator(".hover-effect-country")
        .filter({ hasText: editedDescription });
      await expect(card).toHaveCount(1);

      await submitAndWaitForPost(page, "/admin/language", () =>
        card.locator('button[type="submit"]').click(),
      );
      await expect
        .poll(
          () =>
            db(`SELECT COUNT(*) FROM languages WHERE name=${sqlString(code)}`),
          { timeout: 15_000 },
        )
        .toBe("0");
      await page.goto(searchUrl, { waitUntil: "domcontentloaded" });
      await expect(
        page
          .locator(".hover-effect-country")
          .filter({ hasText: editedDescription }),
      ).toHaveCount(0);
    } finally {
      db(`DELETE FROM languages WHERE name=${sqlString(code)}`);
    }

    expect(errors, "language pages raised page errors").toEqual([]);
  });

  test("translation manager and translation editor render", async ({
    page,
  }) => {
    const errors = collectPageErrors(page);

    await gotoHealthy(page, "/admin/translation-manager");
    await expect(
      page.getByRole("heading", { level: 1, name: "Translation Manager" }),
    ).toBeVisible();
    const rows = page.locator("#translatorManagerTbl tbody tr");
    expect(await rows.count()).toBeGreaterThan(0);
    await expect(page.locator("#translatorManagerTbl")).toContainText(
      "Edit Translation",
    );

    const englishId = db("SELECT id FROM languages WHERE name='en' LIMIT 1");
    await gotoHealthy(page, `/admin/language/translation/${englishId}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Translation Manager" }),
    ).toBeVisible();
    expect(await page.locator("form input[type='text']").count()).toBeGreaterThan(
      0,
    );

    expect(errors, "translation pages raised page errors").toEqual([]);
  });

  test("settings: company_name persists after reload and restores", async ({
    page,
  }) => {
    const errors = collectPageErrors(page);
    const original = db(
      "SELECT value FROM settings WHERE `key`='company_name' LIMIT 1",
    );
    const unique = `E2E Company ${RUN_ID}`;

    try {
      await gotoHealthy(page, "/admin/settings?group=general");
      await expect(
        page.getByRole("heading", { level: 1, name: "Settings" }),
      ).toBeVisible();
      const input = page.locator('input[name="company_name"]');
      await expect(input).toHaveValue(original);

      await input.fill(unique);
      await submitAndWaitForPost(page, "/admin/settings", () =>
        page.locator('input[type="submit"]').click(),
      );
      await expect
        .poll(
          () =>
            db("SELECT value FROM settings WHERE `key`='company_name' LIMIT 1"),
          { timeout: 15_000 },
        )
        .toBe(unique);

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator('input[name="company_name"]')).toHaveValue(
        unique,
      );
    } finally {
      await page.goto(`${BASE_URL}/admin/settings?group=general`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="company_name"]').fill(original);
      await submitAndWaitForPost(page, "/admin/settings", () =>
        page.locator('input[type="submit"]').click(),
      ).catch(() => undefined);
      db(
        `UPDATE settings SET value=${sqlString(
          original,
        )} WHERE \`key\`='company_name'`,
      );
    }

    expect(
      db("SELECT value FROM settings WHERE `key`='company_name' LIMIT 1"),
    ).toBe(original);
    expect(errors, "settings page raised page errors").toEqual([]);
  });

  test("profile: first/last name persist and restore", async ({ page }) => {
    const errors = collectPageErrors(page);
    const userId = db(
      "SELECT id FROM users WHERE email='admin@bctlabs.com' LIMIT 1",
    );
    const originalFirst = db(
      `SELECT first_name FROM users WHERE id=${Number(userId)}`,
    );
    const originalLast = db(
      `SELECT last_name FROM users WHERE id=${Number(userId)}`,
    );
    const uniqueFirst = `E2E${RUN_ID.slice(-5)}`;
    const uniqueLast = `User${RUN_ID.slice(-5)}`;

    try {
      await gotoHealthy(page, "/admin/profile");
      await expect(
        page.getByRole("heading", { level: 1, name: "Edit Profile" }),
      ).toBeVisible();
      await expect(page.locator('input[name="first_name"]')).toHaveValue(
        originalFirst,
      );
      await expect(page.locator('input[name="last_name"]')).toHaveValue(
        originalLast,
      );

      await page.locator('input[name="first_name"]').fill(uniqueFirst);
      await page.locator('input[name="last_name"]').fill(uniqueLast);
      await Promise.all([
        page.waitForURL(/\/admin\/dashboard$/),
        page.locator("#btnSave").click(),
      ]);

      await page.goto(`${BASE_URL}/admin/profile`, {
        waitUntil: "domcontentloaded",
      });
      await expect(page.locator('input[name="first_name"]')).toHaveValue(
        uniqueFirst,
      );
      await expect(page.locator('input[name="last_name"]')).toHaveValue(
        uniqueLast,
      );
      expect(
        db(
          `SELECT CONCAT(first_name, '|', last_name) FROM users WHERE id=${Number(
            userId,
          )}`,
        ),
      ).toBe(`${uniqueFirst}|${uniqueLast}`);
    } finally {
      await page.goto(`${BASE_URL}/admin/profile`, {
        waitUntil: "domcontentloaded",
      });
      await page.locator('input[name="first_name"]').fill(originalFirst);
      await page.locator('input[name="last_name"]').fill(originalLast);
      await Promise.all([
        page.waitForURL(/\/admin\/dashboard$/),
        page.locator("#btnSave").click(),
      ]);
      db(
        `UPDATE users SET first_name=${sqlString(
          originalFirst,
        )}, last_name=${sqlString(originalLast)} WHERE id=${Number(userId)}`,
      );
    }

    expect(
      db(
        `SELECT CONCAT(first_name, '|', last_name) FROM users WHERE id=${Number(
          userId,
        )}`,
      ),
    ).toBe(`${originalFirst}|${originalLast}`);
    expect(errors, "profile page raised page errors").toEqual([]);
  });

  test("activity logs render populated rows", async ({ page }) => {
    const errors = collectPageErrors(page);
    const total = Number(db("SELECT COUNT(*) FROM activity_log"));

    await gotoHealthy(page, "/admin/activity-logs");
    await expect(
      page.getByRole("heading", { level: 1, name: "Activity Logs" }),
    ).toBeVisible();
    expect(total).toBeGreaterThan(0);
    const rows = page.locator(".activity");
    expect(await rows.count()).toBeGreaterThan(0);
    const firstDescription = await page
      .locator(".activity .post-id")
      .first()
      .textContent();
    expect(firstDescription?.trim().length).toBeGreaterThan(0);

    expect(errors, "activity logs page raised page errors").toEqual([]);
  });
});
