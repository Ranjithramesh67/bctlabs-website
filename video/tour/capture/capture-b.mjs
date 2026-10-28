import { chromium } from "playwright";
import { mkdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { BASE as BASE_URL, captureDir, requireEnv } from "./env.mjs";

const OUTPUT_DIR = captureDir("b");
const ADMIN_EMAIL = requireEnv("TOUR_ADMIN_EMAIL");
const ADMIN_PASSWORD = requireEnv("TOUR_ADMIN_PASSWORD");
const MIN_BYTES = 20 * 1024;
const HIDE_CHROME_CSS = `
  nextjs-portal { display: none !important; }
  html { scrollbar-width: none !important; }
  ::-webkit-scrollbar { display: none !important; }
  * { caret-color: transparent !important; }
`;

const results = [];
const failures = [];
const skipped = [];

function pngDimensions(buffer) {
  const signature = "89504e470d0a1a0a";
  if (buffer.length < 24 || buffer.subarray(0, 8).toString("hex") !== signature) {
    throw new Error("File is not a valid PNG");
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

async function settlePage(page) {
  await page.addStyleTag({ content: HIDE_CHROME_CSS });
  await page.evaluate(async () => {
    await document.fonts?.ready;
  });
  await page.waitForTimeout(1800);

  await page.evaluate(async () => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const previousBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";

    const pageHeight = Math.max(
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
    );
    const step = Math.max(240, Math.floor(window.innerHeight * 0.8));

    for (let y = 0; y < pageHeight; y += step) {
      window.scrollTo(0, y);
      await pause(90);
    }
    window.scrollTo(0, pageHeight);
    await pause(250);
    window.scrollTo(0, 0);
    document.documentElement.style.scrollBehavior = previousBehavior;
  });

  await page.waitForTimeout(800);
}

async function assertPageRendered(page, response, label) {
  if (response && response.status() >= 400) {
    throw new Error(`${label}: HTTP ${response.status()}`);
  }

  const bodyText = await page.locator("body").innerText().catch(() => "");
  if (
    /Application error: a (server|client)-side exception/i.test(bodyText) ||
    /This page could not be found/i.test(bodyText)
  ) {
    throw new Error(`${label}: Next.js error page rendered`);
  }
}

async function saveAndVerify(page, name, { optional = false } = {}) {
  const path = join(OUTPUT_DIR, name);
  await page.screenshot({ path, fullPage: false, animations: "disabled" });

  const info = await stat(path);
  if (info.size <= MIN_BYTES) {
    throw new Error(
      `${name}: screenshot is ${info.size} bytes, expected more than ${MIN_BYTES}`,
    );
  }

  const buffer = await readFile(path);
  const dimensions = pngDimensions(buffer);
  const result = {
    name,
    path,
    bytes: info.size,
    width: dimensions.width,
    height: dimensions.height,
  };
  results.push(result);
  console.log(
    `Captured ${name} (${dimensions.width}x${dimensions.height}, ${(info.size / 1024).toFixed(1)} KB)`,
  );
  return result;
}

async function captureRoute(page, name, path, { optional = false } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await page.goto(`${BASE_URL}${path}`, {
        waitUntil: "load",
        timeout: 45000,
      });
      await assertPageRendered(page, response, name);
      await settlePage(page);
      return await saveAndVerify(page, name, { optional });
    } catch (error) {
      lastError = error;
      if (attempt === 1) {
        console.warn(`Retrying ${name}: ${error.message}`);
        await page.waitForTimeout(1000);
      }
    }
  }

  const status = /HTTP 404/.test(lastError?.message ?? "") ? "404" : null;
  if (optional && status === "404") {
    skipped.push({ name, reason: "page not found (HTTP 404)" });
    console.log(`Skipped ${name}: page not found`);
  } else {
    failures.push({ name, reason: lastError?.message ?? "unknown capture failure" });
    console.error(`FAILED ${name}: ${lastError?.message ?? "unknown capture failure"}`);
  }
  return null;
}

async function captureOrderDetail(page) {
  const name = "admin-order-detail.png";
  let lastError;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await page.goto(`${BASE_URL}/admin/orders`, {
        waitUntil: "load",
        timeout: 45000,
      });
      await assertPageRendered(page, response, `${name} (orders list)`);
      await settlePage(page);

      const viewLink = page
        .locator('table a[href^="/admin/orders/"]:visible, ul a[href^="/admin/orders/"]:visible')
        .first();
      if ((await viewLink.count()) === 0) {
        throw new Error(`${name}: no order view link found`);
      }

      const orderUrl = new URL(await viewLink.getAttribute("href"), BASE_URL);
      await Promise.all([
        page.waitForURL(orderUrl.href, { timeout: 30000, waitUntil: "load" }),
        viewLink.click(),
      ]);
      await assertPageRendered(page, null, name);
      await settlePage(page);
      return await saveAndVerify(page, name);
    } catch (error) {
      lastError = error;
      if (attempt === 1) {
        console.warn(`Retrying ${name}: ${error.message}`);
        await page.waitForTimeout(1000);
      }
    }
  }

  failures.push({ name, reason: lastError?.message ?? "unknown capture failure" });
  console.error(`FAILED ${name}: ${lastError?.message ?? "unknown capture failure"}`);
  return null;
}

async function login(page) {
  const response = await page.goto(`${BASE_URL}/admin/login`, {
    waitUntil: "load",
    timeout: 45000,
  });
  if (!response || response.status() >= 400) {
    throw new Error(`Login page failed: HTTP ${response?.status() ?? "no response"}`);
  }

  await page.addStyleTag({ content: HIDE_CHROME_CSS });
  await page.locator("#admin-email").fill(ADMIN_EMAIL);
  await page.locator("#admin-password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(
    (url) => url.origin === BASE_URL && url.pathname === "/admin",
    { timeout: 30000 },
  );
  await page.waitForLoadState("load");
  await page.waitForTimeout(1800);

  if (page.url().includes("/admin/login")) {
    throw new Error("Login was rejected and redirected back to /admin/login");
  }
  const alert = await page
    .locator('form [role="alert"]')
    .allTextContents()
    .catch(() => []);
  if (alert.some((text) => text.trim())) {
    throw new Error(`Login error: ${alert.join(" ").trim()}`);
  }
  console.log("Logged in successfully");
}

await mkdir(OUTPUT_DIR, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: "light",
  locale: "en-IN",
});

const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

try {
  await login(page);

  await captureRoute(page, "admin-dashboard.png", "/admin");
  await captureRoute(page, "admin-orders.png", "/admin/orders");
  await captureRoute(page, "admin-logistics.png", "/admin/logistics");
  await captureRoute(page, "admin-customers.png", "/admin/customers");
  await captureRoute(page, "admin-products.png", "/admin/products");
  await captureOrderDetail(page);

  await captureRoute(page, "storefront-tracking.png", "/order-tracking", { optional: true });
  await captureRoute(page, "storefront-shipping-returns.png", "/shipping-returns", {
    optional: true,
  });

  if (pageErrors.length > 0) {
    console.warn(`Page errors observed: ${pageErrors.join(" | ")}`);
  }
} catch (error) {
  failures.push({ name: "capture-run", reason: error.message });
  console.error(`FAILED capture-run: ${error.message}`);
} finally {
  await browser.close();
}

console.log("\nCAPTURE SUMMARY");
for (const result of results) {
  console.log(
    `${result.name}: ${result.width}x${result.height}, ${(result.bytes / 1024).toFixed(1)} KB`,
  );
}
for (const item of skipped) {
  console.log(`SKIPPED ${item.name}: ${item.reason}`);
}
for (const failure of failures) {
  console.log(`FAILED ${failure.name}: ${failure.reason}`);
}
if (failures.length === 0) {
  console.log("All attempted captures succeeded.");
}

process.exitCode = failures.length === 0 ? 0 : 1;
