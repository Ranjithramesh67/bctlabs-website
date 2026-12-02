import { expect, test, type Page } from "playwright/test";
import mariadb, { type Connection } from "mariadb";

const ADMIN_EMAIL = "admin@bctlabs.com";
const ADMIN_PASSWORD = "Admin@123456";
const USER_MODEL_TYPE = "App\\Models\\User";

// The shared dev server can be busy compiling other routes; allow slow loads.
test.setTimeout(120_000);

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "mysql://bctlabs:bctlabs_secret@127.0.0.1:3306/bctlabs";

function dbConfig() {
  const url = new URL(DATABASE_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    bigIntAsNumber: true,
    decimalAsNumber: true,
  };
}

let connection: Connection;

async function rows<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return (await connection.query(sql, params)) as T[];
}

async function scalar(sql: string, params: unknown[] = []): Promise<unknown> {
  const result = await rows<Record<string, unknown>>(sql, params);
  if (result.length === 0) {
    return undefined;
  }
  return Object.values(result[0])[0];
}

function uniqueSuffix(): string {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

async function loginAsAdmin(page: Page): Promise<void> {
  const response = await page.request.post("/api/auth/login", {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(response.ok(), "admin login failed").toBeTruthy();
}

/**
 * Captures the `admin_flash` cookie emitted by the next POST (server action).
 * The shared admin layout re-renders and the client `Flash` component consumes
 * the cookie, so the visible alert is not reliable; the response header is.
 */
function nextFlashCookie(page: Page): Promise<string> {
  return new Promise((resolve) => {
    const handler = async (response: import("playwright/test").Response) => {
      if (response.request().method() !== "POST") {
        return;
      }
      const headers = await response.allHeaders();
      const cookie = headers["set-cookie"];
      if (cookie?.includes("admin_flash=")) {
        page.off("response", handler);
        resolve(decodeURIComponent(cookie));
      }
    };
    page.on("response", handler);
  });
}

async function expectHealthy(page: Page, path: string): Promise<void> {
  const errors: string[] = [];
  const onError = (error: Error) => errors.push(error.message);
  page.on("pageerror", onError);
  try {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response, `no response for ${path}`).not.toBeNull();
    expect(
      response!.status(),
      `${path} returned ${response!.status()}`,
    ).toBeLessThan(400);
    const body = await page.textContent("body");
    expect(body, `${path} rendered empty body`).toBeTruthy();
    expect(body).not.toMatch(
      /Application error|Internal Server Error|Unhandled Runtime Error/i,
    );
    expect(errors, `${path} raised page errors`).toEqual([]);
  } finally {
    page.off("pageerror", onError);
  }
}

test.beforeAll(async () => {
  connection = await mariadb.createConnection(dbConfig());
});

test.afterAll(async () => {
  await connection.end();
});

test.beforeEach(async ({ page }) => {
  await loginAsAdmin(page);
});

test.describe.serial("admin people / members", () => {
  const suffix = uniqueSuffix();
  const newEmail = `e2e.member.${suffix}@example.com`;
  const newPhone = `9${suffix.slice(-9).padStart(9, "0")}`;
  const newPassword = `E2ePass!${suffix.slice(-4)}`;
  let memberId = 0;

  test("members list and create form render", async ({ page }) => {
    await expectHealthy(page, "/admin/members");
    await expect(page.locator("table")).toBeVisible();

    await expectHealthy(page, "/admin/members/create");
    await expect(page.locator("#createMember")).toBeVisible();
    await expect(page.locator("#first_name")).toBeVisible();
    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#phoneNumber")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.locator("#cPassword")).toBeVisible();
  });

  test("creates a staff member and assigns the staff_member role", async ({
    page,
  }) => {
    await page.goto("/admin/members/create", {
      waitUntil: "networkidle",
    });

    await page.locator("#first_name").fill("E2e");
    await page.locator("#last_name").fill("Person");
    await page.locator("#email").fill(newEmail);
    await page.locator("#phoneNumber").fill(newPhone);
    await page.locator("#password").fill(newPassword);
    await page.locator("#cPassword").fill(newPassword);

    const flashPromise = nextFlashCookie(page);
    await page.locator("#btnSave").click();
    const flash = await flashPromise;
    await page.waitForURL(/\/admin\/members$/, { timeout: 30_000 });
    expect(flash).toContain("Member saved successfully.");

    const user = (
      await rows<{ id: number; first_name: string; staff_member: number }>(
        "SELECT id, first_name, staff_member FROM users WHERE email = ?",
        [newEmail],
      )
    )[0];
    expect(user, "created member row missing from users").toBeTruthy();
    expect(user.first_name).toBe("E2E");
    memberId = Number(user.id);

    const staffRoleId = Number(
      await scalar("SELECT id FROM roles WHERE name = ?", ["staff_member"]),
    );
    expect(staffRoleId).toBeGreaterThan(0);

    const pivot = await rows(
      "SELECT role_id FROM model_has_roles WHERE model_id = ? AND model_type = ?",
      [memberId, USER_MODEL_TYPE],
    );
    expect(pivot.length, "staff_member pivot missing").toBe(1);
    expect(Number(pivot[0].role_id)).toBe(staffRoleId);
  });

  test("new member can authenticate via /api/auth/login", async ({
    page,
  }) => {
    const response = await page.request.post("/api/auth/login", {
      data: { email: newEmail, password: newPassword },
    });
    expect(
      response.status(),
      "new member could not log in with the password entered in the UI",
    ).toBe(200);
    const body = await response.json();
    expect(body.user?.email).toBe(newEmail);
  });

  test("edits the member", async ({ page }) => {
    await page.goto(`/admin/members/${memberId}/edit`, {
      waitUntil: "networkidle",
    });
    await expect(page.locator("#editMember")).toBeVisible();

    await page.locator("#first_name").fill("E2eEdited");
    const flashPromise = nextFlashCookie(page);
    await page.locator("#btnSave").click();
    const flash = await flashPromise;
    await page.waitForURL(/\/admin\/members$/, { timeout: 30_000 });
    expect(flash).toContain("Member updated successfully.");

    const firstName = await scalar(
      "SELECT first_name FROM users WHERE id = ?",
      [memberId],
    );
    expect(firstName).toBe("E2EEDITED");
  });

  test("toggles the member status on and back off", async ({ page }) => {
    await page.goto(`/admin/members?search=${encodeURIComponent(newEmail)}`, {
      waitUntil: "networkidle",
    });

    const row = page.locator("tr", { hasText: newEmail });
    await expect(row).toBeVisible();
    const toggle = row.locator(".custom-switch-indicator");
    await expect(toggle).toBeVisible();

    await Promise.all([
      page.waitForLoadState("networkidle"),
      toggle.click(),
    ]);
    await expect.poll(
      async () => Number(await scalar("SELECT is_enable FROM users WHERE id = ?", [memberId])),
      { timeout: 15_000 },
    ).toBe(0);

    const rowAfter = page.locator("tr", { hasText: newEmail });
    await expect(rowAfter).toBeVisible();
    await Promise.all([
      page.waitForLoadState("networkidle"),
      rowAfter.locator(".custom-switch-indicator").click(),
    ]);
    await expect.poll(
      async () => Number(await scalar("SELECT is_enable FROM users WHERE id = ?", [memberId])),
      { timeout: 15_000 },
    ).toBe(1);
  });

  test("rejects a duplicate email without creating a row", async ({
    page,
  }) => {
    const duplicatePhone = `8${uniqueSuffix().slice(-9).padStart(9, "0")}`;
    await page.goto("/admin/members/create", {
      waitUntil: "networkidle",
    });

    await page.locator("#first_name").fill("Duplicate");
    await page.locator("#email").fill(ADMIN_EMAIL);
    await page.locator("#phoneNumber").fill(duplicatePhone);
    await page.locator("#password").fill("Duplicate1!");
    await page.locator("#cPassword").fill("Duplicate1!");

    const flashPromise = nextFlashCookie(page);
    await page.locator("#btnSave").click();
    const flash = await flashPromise;
    await page.waitForURL(/\/admin\/members$/, { timeout: 30_000 });
    expect(flash).toContain("The email has already been taken.");

    const count = Number(
      await scalar("SELECT COUNT(*) FROM users WHERE phone = ?", [
        duplicatePhone,
      ]),
    );
    expect(count, "duplicate submission created a user row").toBe(0);
  });

  test.afterAll(async () => {
    if (!memberId) {
      return;
    }
    await rows("DELETE FROM model_has_permissions WHERE model_id = ? AND model_type = ?", [
      memberId,
      USER_MODEL_TYPE,
    ]);
    await rows("DELETE FROM model_has_roles WHERE model_id = ? AND model_type = ?", [
      memberId,
      USER_MODEL_TYPE,
    ]);
    await rows("DELETE FROM users WHERE id = ?", [memberId]);
  });
});

test.describe("admin careers", () => {
  test("list renders and a real application opens", async ({ page }) => {
    await expectHealthy(page, "/admin/admin/careers");
    await expect(page.getByText("Career Applications")).toBeVisible();

    const careerId = await scalar(
      "SELECT id FROM career_applications ORDER BY id DESC LIMIT 1",
    );
    test.skip(!careerId, "no career_applications rows to open");
    await expectHealthy(page, `/admin/admin/careers/${String(careerId)}`);
    await expect(page.getByText("Application Details")).toBeVisible();
  });

  test("CSV export returns a downloadable file", async ({ page }) => {
    const response = await page.request.get("/admin/admin/careers/export");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(response.headers()["content-disposition"]).toContain("attachment");
    const body = await response.text();
    expect(body.startsWith('"ID","Name"')).toBeTruthy();
    expect(body.split("\r\n").length).toBeGreaterThan(1);
  });
});

test.describe("admin consultations", () => {
  test("list renders and a real consultation opens", async ({ page }) => {
    await expectHealthy(page, "/admin/admin/consult");
    await expect(page.getByRole("heading", { name: "Consultations" })).toBeVisible();

    const consultId = await scalar(
      "SELECT id FROM consultations ORDER BY id DESC LIMIT 1",
    );
    test.skip(!consultId, "no consultations rows to open");
    await expectHealthy(page, `/admin/admin/consult/${String(consultId)}`);
    await expect(page.getByText("Application Details")).toBeVisible();
  });
});

test.describe("admin chat and support", () => {
  test("chat list endpoint and chat page render without data errors", async ({
    page,
  }) => {
    const response = await page.request.get("/admin/get-chat-list");
    expect(response.status()).toBe(200);
    const payload = await response.json();
    expect(payload.status).toBe(true);
    expect(Array.isArray(payload.chat_list)).toBe(true);

    await expectHealthy(page, "/admin/chat");
    await expect(page.getByText("Support Chat")).toBeVisible();

    const seeded = Number(
      await scalar("SELECT COUNT(*) FROM admin_chat_messages"),
    );
    test.info().annotations.push({
      type: "chat-data",
      description: seeded
        ? `${seeded} admin_chat_messages rows`
        : "no admin_chat_messages rows: conversation list is empty",
    });
  });

  test("sends an admin message through the chat UI and stores it", async ({
    page,
  }) => {
    const chatUser = (
      await rows<{ id: number }>(
        "SELECT id FROM users WHERE is_admin = 0 ORDER BY id ASC LIMIT 1",
      )
    )[0];
    test.skip(!chatUser, "no non-admin user to open a chat with");

    const adminId = Number(
      await scalar("SELECT id FROM users WHERE email = ?", [ADMIN_EMAIL]),
    );
    const marker = `e2e chat ${uniqueSuffix()}`;

    await expectHealthy(page, `/admin/chat?user_id=${chatUser.id}`);
    await page.waitForLoadState("networkidle");
    await page.locator("#messageInput").fill(marker);
    await page.locator("#sendMessageBtn").click();

    await expect.poll(
      async () =>
        Number(
          await scalar(
            "SELECT COUNT(*) FROM support_ticket_convs WHERE admin_id = ? AND admin_message = ?",
            [adminId, marker],
          ),
        ),
      { timeout: 15_000 },
    ).toBeGreaterThan(0);

    await rows("DELETE FROM support_ticket_convs WHERE admin_id = ? AND admin_message = ?", [
      adminId,
      marker,
    ]);
  });

  test("support list renders and reports whether tickets exist", async ({
    page,
  }) => {
    await expectHealthy(page, "/admin/get_support");
    await expect(page.getByText("Support Ticket")).toBeVisible();

    const ticketCount = Number(
      await scalar("SELECT COUNT(*) FROM support_tickets"),
    );
    const convCount = Number(
      await scalar("SELECT COUNT(*) FROM support_ticket_convs"),
    );
    test.info().annotations.push({
      type: "support-data",
      description:
        ticketCount || convCount
          ? `${ticketCount} support_tickets / ${convCount} conversations`
          : "no support_tickets rows: support conversation not opened",
    });

    if (ticketCount && convCount) {
      const convId = await scalar(
        "SELECT id FROM support_ticket_convs ORDER BY id ASC LIMIT 1",
      );
      await expectHealthy(page, `/admin/support_chat/${String(convId)}`);
    }
  });
});
