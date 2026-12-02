import { execFileSync } from "node:child_process";

import { expect, test, type Page } from "playwright/test";

// Trace files are shared in `test-results/`; disabling tracing keeps this spec
// independent of other concurrent Playwright runs in the same workspace.
test.use({ trace: "off" });

// The dev server is shared; allow headroom for slow legacy asset loads.
test.describe.configure({ timeout: 180_000 });

const ADMIN_EMAIL = "admin@bctlabs.com";
const ADMIN_PASSWORD = "Admin@123456";
const AGENT_EMAIL = "agent1@bctlabs.com";
const AGENT_PASSWORD = "Agent@123456";

function mysqlScalar(sql: string): string {
  return execFileSync(
    "mysql",
    [
      "-h",
      "127.0.0.1",
      "-P",
      "3306",
      "-u",
      "bctlabs",
      "bctlabs",
      "-N",
      "-B",
      "-e",
      sql,
    ],
    {
      encoding: "utf8",
      env: { ...process.env, MYSQL_PWD: "bctlabs_secret" },
    },
  ).trim();
}

/** Wait until the legacy jQuery handler has been attached to an element. */
async function waitForJqueryEvent(
  page: Page,
  elementId: string,
  eventName: "click" | "submit",
): Promise<void> {
  await page.waitForFunction(
    ({ id, event }) => {
      const jq = (
        window as unknown as {
          jQuery?: { _data?: (...args: unknown[]) => unknown };
        }
      ).jQuery;
      const el = document.getElementById(id);
      if (!jq || !el) {
        return false;
      }
      const data = jq._data?.(el, "events") as
        | Record<string, Array<unknown>>
        | undefined;
      return Boolean(data?.[event]?.length);
    },
    { id: elementId, event: eventName },
    { timeout: 90_000 },
  );
}

async function submitLogin(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.locator('form button[type="submit"]').first().click();
}

test.describe("authentication", () => {
  test("admin logs in via the UI and invalid credentials show an error", async ({
    page,
  }) => {
    await page.goto("/login");

    // Invalid credentials: visible alert, stay on /login, no navigation.
    await submitLogin(page, ADMIN_EMAIL, "definitely-wrong-password");
    const alert = page.locator(".alert-danger");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/credentials do not match/i);
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);

    // Valid credentials: redirect to the admin dashboard.
    await submitLogin(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(page).toHaveURL(/\/admin\/dashboard(?:\?.*)?$/, {
      timeout: 90_000,
    });
    await expect(page.locator("body")).not.toContainText(
      "Application error|Internal Server Error",
    );
  });

  test("agent logs in, /logout clears the session, admin area is protected", async ({
    page,
  }) => {
    await page.goto("/login");
    await submitLogin(page, AGENT_EMAIL, AGENT_PASSWORD);
    await expect(page).toHaveURL(/\/client\/dashboard(?:\?.*)?$/, {
      timeout: 90_000,
    });

    const sessionCookie = (await page.context().cookies()).find(
      (cookie) => cookie.name === "bctlabs_session",
    );
    expect(sessionCookie?.value).toBeTruthy();

    // Laravel's POST /logout clears the session cookie and returns to /login.
    const logout = await page.request.post("/logout", {
      maxRedirects: 0,
    });
    expect([200, 302, 303, 307]).toContain(logout.status());

    const remaining = (await page.context().cookies()).find(
      (cookie) => cookie.name === "bctlabs_session",
    );
    expect(remaining?.value ?? "").toBe("");

    // Unauthenticated admin access must bounce to /login.
    await page.goto("/admin/dashboard");
    await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
    expect(new URL(page.url()).pathname).toBe("/login");
  });
});

test.describe("public auth forms", () => {
  test("register page renders a usable form", async ({ page }) => {
    await page.goto("/register");
    const form = page.locator("form").first();
    await expect(form.locator('input[name="first_name"]')).toBeVisible();
    await expect(form.locator('input[name="last_name"]')).toBeVisible();
    await expect(form.locator('input[name="email"]')).toBeVisible();
    await expect(form.locator('input[name="password"]')).toBeVisible();
    await expect(
      form.locator('input[name="password_confirmation"]'),
    ).toBeVisible();
    await expect(form.locator('button[type="submit"]')).toBeEnabled();
  });

  test("password reset page renders a usable form", async ({ page }) => {
    await page.goto("/password/reset");
    const form = page.locator("form").first();
    await expect(form.locator('input[name="email"]')).toBeVisible();
    await expect(form.locator('button[type="submit"]')).toBeEnabled();
  });
});

test.describe("public submissions", () => {
  test("contact form saves a real message row", async ({ page }) => {
    const marker = `e2e-contact-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    await page.goto("/contact_us");
    const form = page.locator("#contactForm");
    await expect(form).toBeVisible();
    await waitForJqueryEvent(page, "sendBtn", "click");

    await form.locator("#name").fill("E2E Contact Tester");
    await form.locator("#email").fill("e2e.contact@example.com");
    await form.locator("#subject").fill(`Contact E2E ${marker}`);
    await form.locator("#mobile").fill("9876543210");
    await form.locator("#message").fill(`Message marker ${marker}`);

    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/contact-mail") &&
        response.request().method() === "POST",
    );
    await page.locator("#sendBtn").click();

    const response = await responsePromise;
    expect(response.ok()).toBeTruthy();
    const payload = (await response.json()) as { success?: boolean };
    expect(payload.success).toBe(true);

    // The success toast is rendered by the theme's Toastify helper.
    const toast = page.locator(".toastify", {
      hasText: "Message submitted successfully.",
    });
    await expect(toast).toBeVisible({ timeout: 15_000 });

    const count = Number(
      mysqlScalar(
        `SELECT COUNT(*) FROM contact_messages WHERE message LIKE '%${marker}%';`,
      ),
    );
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test("career application modal saves a real application row", async ({
    page,
  }) => {
    const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const email = `e2e.career.${stamp}@example.com`;

    await page.goto("/business_development_associative");

    // Bootstrap must be loaded before the data-bs-toggle modal trigger works.
    await page.waitForFunction(
      () => Boolean((window as unknown as { bootstrap?: unknown }).bootstrap),
      undefined,
      { timeout: 90_000 },
    );
    await page.locator('a[data-bs-target="#careerModal"]').first().click();

    const modal = page.locator("#careerModal");
    await expect(modal).toBeVisible();
    await waitForJqueryEvent(page, "careerForm", "submit");

    await modal.locator('input[name="name"]').fill("E2E Career Applicant");
    await modal.locator('input[name="qualification"]').fill("B.Tech");
    await modal.locator('input[name="dob"]').fill("1995-05-15");
    // The theme's nice-select plugin hides the native <select>; set the
    // underlying value directly so the submitted form data is valid.
    await modal
      .locator('select[name="gender"]')
      .selectOption("Male", { force: true });
    await modal.locator('input[name="mobile"]').fill("9876543210");
    await modal.locator('input[name="whatsappMobile"]').fill("9876543210");
    await modal.locator('input[name="email"]').fill(email);
    await modal
      .locator('textarea[name="address"]')
      .fill("No. 1 E2E Street, Chennai, Tamil Nadu");
    await modal.locator('input[name="yearofexperience"]').fill("3");
    await modal.locator('input[name="resume"]').setInputFiles({
      name: "e2e-resume.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n% E2E test resume\n%%EOF\n"),
    });

    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/careers") &&
        response.request().method() === "POST",
    );
    await modal.locator('button[type="submit"]').click();

    const response = await responsePromise;
    expect(response.ok()).toBeTruthy();
    const payload = (await response.json()) as { success?: boolean };
    expect(payload.success).toBe(true);

    const count = Number(
      mysqlScalar(
        `SELECT COUNT(*) FROM career_applications WHERE email = '${email}';`,
      ),
    );
    expect(count).toBeGreaterThanOrEqual(1);
  });
});
