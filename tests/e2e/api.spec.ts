import { createHash, randomBytes } from "node:crypto";

import mariadb from "mariadb";
import { request as playwrightRequest } from "playwright";
import { expect, test, type APIRequestContext } from "playwright/test";

/**
 * Mobile / API surface coverage for the Laravel -> Next.js port.
 *
 * Auth model (see src/lib/api-token.ts):
 *  - `Authorization: Bearer <id>|<plaintext>` where the DB stores only
 *    sha256(plaintext) in `personal_access_tokens.token` and the tokenable
 *    type is `App\\Models\\User`.
 *  - `/api/login` issues such a token, but it is gated by `is_verified_device`
 *    before the `is_admin` bypass, so the seeded accounts cannot mint tokens
 *    over HTTP. The spec creates disposable Sanctum-compatible rows directly
 *    (exactly what `issueToken()` writes) for the admin/agent/super-admin
 *    fixtures, then removes them in afterAll.
 */

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";

const DB = {
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "bctlabs",
  password: process.env.DB_PASSWORD ?? "bctlabs_secret",
  database: process.env.DB_DATABASE ?? "bctlabs",
};

const TOKEN_MODEL = "App\\Models\\User";
const SENTINEL = 999_999_001;

type Db = Awaited<ReturnType<typeof mariadb.createConnection>>;

let db: Db;
let adminToken = "";
let superAdminToken = "";
let agentToken = "";
let userToken = "";
let disposableUserId = 0;
const createdTokenIds: string[] = [];

const suffix = `${Date.now()}`;
const secondaryPhone = `91${suffix.slice(-10)}`;
const secondaryPhone2 = `92${suffix.slice(-10)}`;
const disposableEmail = `e2e.api.${suffix}@bctlabs.test`;
const disposableMobile = `9${suffix.slice(-11)}`;

const ids = {
  category: 1,
  subCategory: 1,
  product: 1,
  state: 1,
  city: 1,
  customer: 1,
  order: 1,
  agent: 105,
  customerNotification: 1,
  booking: 1,
};

function randomToken(): string {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(40);
  let out = "";
  for (let i = 0; i < 40; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

async function issueDbToken(userId: number, name: string): Promise<string> {
  const plain = randomToken();
  const hash = createHash("sha256").update(plain).digest("hex");
  const now = new Date();
  const result = await db.query(
    "INSERT INTO personal_access_tokens " +
      "(tokenable_type, tokenable_id, name, token, abilities, expires_at, last_used_at, created_at, updated_at) " +
      "VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?)",
    [TOKEN_MODEL, userId, name, hash, '["*"]', now, now],
  );
  const id = String(result.insertId);
  createdTokenIds.push(id);
  return `${id}|${plain}`;
}

function authHeaders(token?: string): Record<string, string> {
  return token ? { authorization: `Bearer ${token}` } : {};
}

async function call(
  request: APIRequestContext,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  token?: string,
  body?: unknown,
): Promise<{ status: number; contentType: string; text: string; json: unknown }> {
  const response = await request.fetch(path, {
    method,
    headers: authHeaders(token),
    data: body,
    timeout: 90_000,
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = text.length > 0 ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return {
    status: response.status(),
    contentType: response.headers()["content-type"] ?? "",
    text,
    json,
  };
}

async function firstId(
  query: string,
  params: unknown[] = [],
  fallback: number,
): Promise<number> {
  const rows = (await db.query(query, params)) as Array<{ id: number | bigint }>;
  return rows.length > 0 ? Number(rows[0].id) : fallback;
}

test.beforeAll(async () => {
  db = await mariadb.createConnection(DB);

  ids.category = await firstId(
    "SELECT id FROM categories WHERE is_deleted = 0 ORDER BY id LIMIT 1",
    [],
    1,
  );
  ids.subCategory = await firstId(
    "SELECT id FROM sub_categories ORDER BY id LIMIT 1",
    [],
    1,
  );
  ids.product = await firstId("SELECT id FROM products ORDER BY id LIMIT 1", [], 1);
  ids.state = await firstId("SELECT id FROM states ORDER BY id LIMIT 1", [], 1);
  ids.city = await firstId(
    "SELECT id FROM cities WHERE state_id = ? ORDER BY id LIMIT 1",
    [ids.state],
    await firstId("SELECT id FROM cities ORDER BY id LIMIT 1", [], 1),
  );
  ids.customer = await firstId("SELECT id FROM customers ORDER BY id LIMIT 1", [], 1);
  ids.order = await firstId("SELECT id FROM orders ORDER BY id LIMIT 1", [], 1);
  ids.agent = await firstId(
    "SELECT id FROM users WHERE email = ? LIMIT 1",
    ["agent1@bctlabs.com"],
    105,
  );
  ids.customerNotification = await firstId(
    "SELECT id FROM notifications ORDER BY id LIMIT 1",
    [],
    1,
  );
  ids.booking = await firstId("SELECT id FROM ticket_booking ORDER BY id LIMIT 1", [], 1);

  // User 104 (the credential in the brief) and user 1 (the only id allowed by
  // getUsers / add_user / edit_user) plus the agent account.
  adminToken = await issueDbToken(104, "e2e-api-admin");
  superAdminToken = await issueDbToken(1, "e2e-api-superadmin");
  agentToken = await issueDbToken(ids.agent, "e2e-api-agent");

  // Register a disposable account so profile/OTP/logout flows never touch the
  // seeded users.
  const setup = await playwrightRequest.newContext({ baseURL: BASE });
  try {
    const registered = await setup.post("/api/register", {
      data: {
        name: `E2E API ${suffix}`,
        email: disposableEmail,
        mobile: disposableMobile,
        password: "ApiTest@123456",
        password_confirmation: "ApiTest@123456",
        device_id: `e2e-device-${suffix}`,
        type: "personal",
      },
      timeout: 90_000,
    });
    const payload = (await registered.json()) as {
      status?: boolean;
      data?: { id?: number; token?: string };
    };
    expect(registered.status(), "register disposable user").toBe(200);
    expect(payload.status, "register disposable user status").toBe(true);
    disposableUserId = Number(payload.data?.id ?? 0);
    userToken = String(payload.data?.token ?? "");
    expect(disposableUserId, "disposable user id").toBeGreaterThan(0);
    expect(userToken.length, "disposable user token").toBeGreaterThan(0);

    const otp = await setup.post("/api/send-secondary-mobile-otp", {
      headers: authHeaders(userToken),
      data: { phone: secondaryPhone },
      timeout: 90_000,
    });
    expect(otp.status(), "prime secondary mobile OTP").toBeLessThan(500);
  } finally {
    await setup.dispose();
  }
});

test.afterAll(async () => {
  if (!db) {
    return;
  }
  try {
    await db.query("DELETE FROM support_ticket_convs WHERE support_ticket_id = ?", [
      SENTINEL,
    ]);
    await db.query("DELETE FROM ticket_booking_convs WHERE ticket_booking_id = ?", [
      SENTINEL,
    ]);
    for (const id of createdTokenIds) {
      await db.query("DELETE FROM personal_access_tokens WHERE id = ?", [id]);
    }
    if (disposableUserId > 0) {
      await db.query(
        "DELETE FROM personal_access_tokens WHERE tokenable_id = ? AND tokenable_type = ?",
        [disposableUserId, TOKEN_MODEL],
      );
      await db.query("DELETE FROM model_has_roles WHERE model_id = ? AND model_type = ?", [
        disposableUserId,
        TOKEN_MODEL,
      ]);
      await db.query("DELETE FROM media WHERE model_id = ? AND model_type = ?", [
        disposableUserId,
        TOKEN_MODEL,
      ]);
      await db.query("DELETE FROM users WHERE id = ?", [disposableUserId]);
    }
  } finally {
    await db.end();
  }
});

type RouteCase = {
  name: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  auth?: "admin" | "superadmin" | "agent" | "user" | "none";
  body?: unknown;
};

test.describe("route table", () => {
  const routes: RouteCase[] = [
    // Auth + account
    { name: "login", method: "POST", path: "/api/login", auth: "none", body: {} },
    { name: "logout", method: "POST", path: "/api/logout", auth: "none", body: {} },
    { name: "register", method: "POST", path: "/api/register", auth: "none", body: {} },
    { name: "ForgetPassword", method: "POST", path: "/api/ForgetPassword", auth: "none", body: {} },
    { name: "resetPassword", method: "POST", path: "/api/resetPassword", auth: "none", body: {} },
    { name: "sendOtp", method: "POST", path: "/api/sendOtp", auth: "none", body: {} },
    { name: "verify_otp", method: "POST", path: "/api/verify_otp", auth: "none", body: {} },
    { name: "verifyDevice", method: "POST", path: "/api/verifyDevice", auth: "none", body: {} },
    { name: "getProfile", method: "GET", path: "/api/getProfile", auth: "admin" },
    { name: "getUsers", method: "GET", path: "/api/getUsers", auth: "admin" },
    { name: "add_user", method: "POST", path: "/api/add_user", auth: "admin", body: {} },
    {
      name: "edit_user",
      method: "POST",
      path: `/api/edit_user/${ids.agent}`,
      auth: "admin",
      body: {},
    },
    { name: "updatePassword", method: "POST", path: "/api/updatePassword", auth: "admin", body: {} },
    {
      name: "update_profile_picture",
      method: "POST",
      path: "/api/update_profile_picture",
      auth: "admin",
      body: {},
    },
    {
      name: "user_update_profile",
      method: "POST",
      path: "/api/user_update_profile",
      auth: "admin",
      body: {},
    },
    {
      name: "updateLocation",
      method: "POST",
      path: "/api/updateLocation",
      auth: "admin",
      body: {},
    },
    {
      name: "generateVerificationCode",
      method: "POST",
      path: "/api/generateVerificationCode",
      auth: "admin",
      body: {},
    },
    {
      name: "send-secondary-mobile-otp",
      method: "POST",
      path: "/api/send-secondary-mobile-otp",
      auth: "user",
      body: { phone: secondaryPhone2 },
    },
    {
      name: "verify-secondary-mobile-otp",
      method: "POST",
      path: "/api/verify-secondary-mobile-otp",
      auth: "user",
      body: { phone: secondaryPhone2, otp: "0000" },
    },
    { name: "get-blocked-user", method: "POST", path: "/api/get-blocked-user", auth: "admin", body: {} },

    // Home / catalogue
    { name: "home/slider", method: "GET", path: "/api/home/slider", auth: "admin" },
    { name: "home/category", method: "GET", path: "/api/home/category", auth: "admin" },
    { name: "categories_list", method: "GET", path: "/api/categories_list", auth: "admin" },
    { name: "product_list", method: "GET", path: "/api/product_list", auth: "admin" },
    { name: "popular/category", method: "GET", path: "/api/popular/category", auth: "admin" },
    { name: "get/language-details", method: "GET", path: "/api/get/language-details", auth: "admin" },
    { name: "state-list", method: "GET", path: "/api/state-list", auth: "admin" },
    {
      name: "city-list",
      method: "GET",
      path: `/api/city-list/${ids.state}`,
      auth: "admin",
    },
    { name: "popular-location", method: "GET", path: "/api/popular-location", auth: "admin" },
    { name: "get-faq-details", method: "GET", path: "/api/get-faq-details", auth: "admin" },
    { name: "get/contact-details", method: "GET", path: "/api/get/contact-details", auth: "admin" },
    { name: "get/sport/type", method: "GET", path: "/api/get/sport/type", auth: "admin" },
    { name: "privacy_policy", method: "GET", path: "/api/privacy_policy", auth: "admin" },
    { name: "refund_policy", method: "GET", path: "/api/refund_policy", auth: "admin" },
    { name: "terms_condition", method: "GET", path: "/api/terms_condition", auth: "admin" },

    // Categories / products
    { name: "add_category", method: "POST", path: "/api/add_category", auth: "admin", body: {} },
    {
      name: "update_category",
      method: "POST",
      path: `/api/update_category/${ids.category}`,
      auth: "admin",
      body: {},
    },
    {
      name: "delete_category",
      method: "DELETE",
      path: `/api/delete_category/${SENTINEL}`,
      auth: "admin",
    },
    { name: "addSubCategory", method: "POST", path: "/api/addSubCategory", auth: "admin", body: {} },
    {
      name: "getSubCategoryList",
      method: "GET",
      path: "/api/getSubCategoryList",
      auth: "admin",
    },
    {
      name: "updateSubCategory",
      method: "POST",
      path: `/api/updateSubCategory/${ids.subCategory}`,
      auth: "admin",
      body: {},
    },
    {
      name: "deleteSubCategory",
      method: "DELETE",
      path: `/api/deleteSubCategory/${SENTINEL}`,
      auth: "admin",
    },
    { name: "addProduct", method: "POST", path: "/api/addProduct", auth: "admin", body: {} },
    {
      name: "updateProduct",
      method: "POST",
      path: `/api/updateProduct/${ids.product}`,
      auth: "admin",
      body: {},
    },
    {
      name: "deleteproduct",
      method: "DELETE",
      path: `/api/deleteproduct/${SENTINEL}`,
      auth: "admin",
    },

    // Customers / orders
    { name: "addCustomer", method: "POST", path: "/api/addCustomer", auth: "admin", body: {} },
    { name: "getCustomer_list", method: "GET", path: "/api/getCustomer_list", auth: "admin" },
    {
      name: "getCustomer",
      method: "GET",
      path: `/api/getCustomer/${ids.customer}`,
      auth: "admin",
    },
    {
      name: "updateCustomer",
      method: "POST",
      path: `/api/updateCustomer/${ids.customer}`,
      auth: "admin",
      body: {},
    },
    { name: "createOrder", method: "POST", path: "/api/createOrder", auth: "admin", body: {} },
    { name: "getOrderList", method: "GET", path: "/api/getOrderList", auth: "admin" },
    {
      name: "getOrderDetails",
      method: "GET",
      path: `/api/getOrderDetails/${ids.order}`,
      auth: "admin",
    },
    {
      name: "updateOrder",
      method: "POST",
      path: `/api/updateOrder/${ids.order}`,
      auth: "admin",
      body: {},
    },
    {
      name: "getOverallReport",
      method: "GET",
      path: `/api/getOverallReport?customer_id=${ids.customer}`,
      auth: "admin",
    },
    { name: "getStockDetails", method: "GET", path: "/api/getStockDetails", auth: "admin" },
    {
      name: "getTransactionHistory",
      method: "GET",
      path: "/api/getTransactionHistory",
      auth: "admin",
    },
    { name: "ProductReturn", method: "POST", path: "/api/ProductReturn", auth: "admin", body: {} },

    // Notifications
    { name: "notifications", method: "GET", path: "/api/notifications", auth: "admin" },
    {
      name: "notifications/[id]/read",
      method: "PATCH",
      path: `/api/notifications/${ids.customerNotification}/read`,
      auth: "admin",
    },
    {
      name: "notifications/read-all",
      method: "PATCH",
      path: "/api/notifications/read-all",
      auth: "admin",
    },

    // Support tickets
    {
      name: "support-ticket/get",
      method: "GET",
      path: "/api/support-ticket/get",
      auth: "admin",
    },
    {
      name: "support-ticket/create",
      method: "POST",
      path: "/api/support-ticket/create",
      auth: "admin",
      body: {},
    },
    {
      name: "support-ticket/conv",
      method: "GET",
      path: `/api/support-ticket/conv/${SENTINEL}`,
      auth: "admin",
    },
    {
      name: "support-ticket/reply",
      method: "POST",
      path: `/api/support-ticket/reply/${SENTINEL}`,
      auth: "admin",
      body: {},
    },
    {
      name: "support-ticket/close",
      method: "GET",
      path: `/api/support-ticket/close/${SENTINEL}`,
      auth: "admin",
    },

    // Booking tickets
    {
      name: "ticket/booking-list",
      method: "GET",
      path: "/api/ticket/booking-list",
      auth: "admin",
    },
    {
      name: "booking-ticket/conv",
      method: "GET",
      path: `/api/booking-ticket/conv/${ids.booking}`,
      auth: "admin",
    },
    {
      name: "booking-ticket/reply",
      method: "POST",
      path: `/api/booking-ticket/reply/${SENTINEL}`,
      auth: "admin",
      body: {},
    },
    {
      name: "booking-ticket/delete/conv",
      method: "GET",
      path: `/api/booking-ticket/delete/conv/${SENTINEL}`,
      auth: "admin",
    },
    {
      name: "seller/chat/request/list",
      method: "POST",
      path: "/api/seller/chat/request/list",
      auth: "admin",
      body: {},
    },

    // Ticket marketplace (legacy raw-SQL tables: movies/music/concerts/sports)
    { name: "getTickets", method: "POST", path: "/api/getTickets", auth: "agent", body: { type: "movie" } },
    {
      name: "getMyTickets",
      method: "POST",
      path: "/api/getMyTickets",
      auth: "agent",
      body: { type: "movie" },
    },
    {
      name: "search-tickets",
      method: "POST",
      path: "/api/search-tickets",
      auth: "agent",
      body: { type: "movie" },
    },
    {
      name: "getTicketDetails",
      method: "POST",
      path: "/api/getTicketDetails",
      auth: "agent",
      body: { id: 1, type: "movie" },
    },
    {
      name: "getTicketDetails_anotheruser",
      method: "POST",
      path: "/api/getTicketDetails_anotheruser",
      auth: "none",
      body: { id: 1, type: "movie" },
    },
    {
      name: "ticket/insterest",
      method: "POST",
      path: "/api/ticket/insterest",
      auth: "admin",
      body: { ticket_id: 1, seller_id: 2, type: "invalid" },
    },
    {
      name: "ticket/sold",
      method: "POST",
      path: "/api/ticket/sold",
      auth: "admin",
      body: { id: SENTINEL, type: "movie" },
    },
    {
      name: "ticket/delete",
      method: "POST",
      path: "/api/ticket/delete",
      auth: "admin",
      body: { id: SENTINEL, type: "movie" },
    },
    {
      name: "tickets/store",
      method: "POST",
      path: "/api/tickets/store",
      auth: "admin",
      body: {},
    },
    {
      name: "search-location",
      method: "POST",
      path: "/api/search-location",
      auth: "admin",
      body: {},
    },
  ];

  for (const route of routes) {
    test(`${route.method} ${route.path}`, async ({ request }) => {
      const token =
        route.auth === "admin"
          ? adminToken
          : route.auth === "superadmin"
            ? superAdminToken
            : route.auth === "agent"
              ? agentToken
              : route.auth === "user"
                ? userToken
                : undefined;
      const result = await call(request, route.method, route.path, token, route.body);

      expect
        .soft(result.status, `${route.method} ${route.path} returned ${result.status}: ${result.text.slice(0, 200)}`)
        .toBeLessThan(500);
      expect
        .soft(result.contentType, `${route.method} ${route.path} content-type`)
        .toContain("application/json");
      expect
        .soft(result.json, `${route.method} ${route.path} body is not JSON: ${result.text.slice(0, 200)}`)
        .not.toBeNull();
      if (result.json && typeof result.json === "object") {
        expect
          .soft(result.json, `${route.method} ${route.path} body shape`)
          .toHaveProperty("status");
      }
    });
  }
});

test.describe("authentication", () => {
  const protectedRoutes = [
    "/api/home/slider",
    "/api/getProfile",
    "/api/getUsers",
    "/api/notifications",
    "/api/getOrderList",
  ];

  for (const path of protectedRoutes) {
    test(`rejects missing token: ${path}`, async ({ request }) => {
      const result = await call(request, "GET", path);
      expect([401, 403]).toContain(result.status);
      expect(result.contentType).toContain("application/json");
      expect(result.json).not.toBeNull();
    });
  }

  test("rejects an invalid bearer token", async ({ request }) => {
    const result = await call(request, "GET", "/api/getProfile", "99999|not-a-real-token");
    expect([401, 403]).toContain(result.status);
    expect(result.contentType).toContain("application/json");
  });

  test("accepts the admin token", async ({ request }) => {
    const result = await call(request, "GET", "/api/home/slider", adminToken);
    expect(result.status).toBe(200);
    expect(result.json).toMatchObject({ status: true });
  });

  test("accepts the agent token", async ({ request }) => {
    const result = await call(request, "GET", "/api/home/slider", agentToken);
    expect(result.status).toBe(200);
    expect(result.json).toMatchObject({ status: true });
  });

  test("agent token reaches getUsers but is denied by legacy permission gate", async ({
    request,
  }) => {
    const result = await call(request, "GET", "/api/getUsers", agentToken);
    expect(result.status).toBe(200);
    expect(result.json).toMatchObject({ status: false });
    expect(String((result.json as { message?: string }).message)).toContain(
      "Permission denied",
    );
  });

  test("super-admin token (user id 1) can read getUsers", async ({ request }) => {
    const result = await call(request, "GET", "/api/getUsers", superAdminToken);
    expect(result.status).toBe(200);
    const body = result.json as { status?: boolean; users?: unknown[] };
    expect(body.status).toBe(true);
    expect(Array.isArray(body.users)).toBe(true);
  });
});

test.describe("required functional flows", () => {
  test("home slider shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/home/slider", adminToken);
    expect(result.status).toBe(200);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("slider_title");
      expect(body.data[0]).toHaveProperty("slider_image");
    }
  });

  test("home category shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/home/category", adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("category_name");
    }
  });

  test("categories_list shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/categories_list", adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("category_name");
      expect(body.data[0]).toHaveProperty("subtitle");
    }
  });

  test("product_list shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/product_list", adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("product_name");
      expect(body.data[0]).toHaveProperty("product_logo_url");
      expect(body.data[0]).toHaveProperty("product_photo_url");
    }
  });

  test("language details shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/get/language-details", adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("name");
    }
  });

  test("state list shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/state-list", adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("name");
      expect(body.data[0]).toHaveProperty("country_id");
    }
  });

  test("city list for a real state", async ({ request }) => {
    const result = await call(request, "GET", `/api/city-list/${ids.state}`, adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("name");
      expect(Number(body.data[0].state_id)).toBe(ids.state);
    }
  });

  test("popular location shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/popular-location", adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("location");
      expect(body.data[0]).toHaveProperty("latitude");
      expect(body.data[0]).toHaveProperty("longitude");
    }
  });

  test("getProfile shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/getProfile", adminToken);
    const body = result.json as {
      status?: boolean;
      data?: Record<string, unknown>;
    };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(body.data).toBeTruthy();
    expect(body.data).toHaveProperty("id");
    expect(body.data).toHaveProperty("email");
    expect(body.data).toHaveProperty("name");
    expect(body.data).toHaveProperty("profile_picture_url");
    expect(body.data).toHaveProperty("logo_url");
  });

  test("notifications shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/notifications", adminToken);
    const body = result.json as { status?: boolean; data?: unknown[] };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test("support ticket list shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/support-ticket/get", adminToken);
    const body = result.json as { status?: boolean; data?: unknown[] };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  test("order list shape", async ({ request }) => {
    const result = await call(request, "GET", "/api/getOrderList", adminToken);
    const body = result.json as { status?: boolean; data?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    if (body.data && body.data.length > 0) {
      expect(body.data[0]).toHaveProperty("id");
      expect(body.data[0]).toHaveProperty("order_items");
      expect(Array.isArray(body.data[0].order_items)).toBe(true);
    }
  });

  test("getUsers success shape for user id 1", async ({ request }) => {
    const result = await call(request, "GET", "/api/getUsers", superAdminToken);
    const body = result.json as { status?: boolean; users?: Array<Record<string, unknown>> };
    expect(result.status).toBe(200);
    expect(body.status).toBe(true);
    expect(Array.isArray(body.users)).toBe(true);
    if (body.users && body.users.length > 0) {
      expect(body.users[0]).toHaveProperty("id");
      expect(body.users[0]).toHaveProperty("email");
      expect(body.users[0]).toHaveProperty("full_name");
    }
  });
});

test.describe("disposable account flows", () => {
  test("secondary mobile verification succeeds with the primed OTP", async ({
    request,
  }) => {
    // Earlier route-table cases re-prime this account with a different phone,
    // so reset the alternate number + OTP directly for deterministic state.
    await db.query(
      "UPDATE users SET alternate_number = ?, otp = ? WHERE id = ?",
      [secondaryPhone, "0000", disposableUserId],
    );

    const result = await call(
      request,
      "POST",
      "/api/verify-secondary-mobile-otp",
      userToken,
      { phone: secondaryPhone, otp: "0000" },
    );
    expect(result.status).toBe(200);
    expect(result.json).toMatchObject({ status: true });
  });

  test("logout succeeds for the disposable account", async ({ request }) => {
    const result = await call(request, "POST", "/api/logout", userToken, {});
    expect(result.status).toBe(200);
    expect(result.json).toMatchObject({ status: true });
  });
});
