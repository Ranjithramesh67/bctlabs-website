import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { BASE, captureDir, requireEnv } from "./env.mjs";

const OUT = captureDir("a");
const QA_EMAIL = requireEnv("TOUR_EMAIL");
const QA_PASSWORD = requireEnv("TOUR_PASSWORD");
const HIDE_CSS =
  "nextjs-portal{display:none!important} html{scrollbar-width:none!important} ::-webkit-scrollbar{display:none!important} *{caret-color:transparent!important}";
const DESKTOP = { width: 1440, height: 900 };

fs.mkdirSync(OUT, { recursive: true });

const results = [];
const failures = [];

function noteFailure(name, reason) {
  failures.push({ name, reason });
  console.error(`[FAIL] ${name}: ${reason}`);
}

function pngSize(file) {
  const buffer = fs.readFileSync(file);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bytes: buffer.length,
  };
}

async function prepare(page) {
  await page.waitForLoadState("load", { timeout: 60000 }).catch(() => {});
  await page.addStyleTag({ content: HIDE_CSS }).catch(() => {});
  await page.waitForTimeout(1800);

  // Dismiss common consent or promotional overlays when the app exposes one.
  const dismiss = page
    .locator(
      'button:has-text("Accept all"), button:has-text("Accept"), button:has-text("Got it"), button:has-text("OK"), [aria-label*="cookie" i] button, [id*="cookie" i] button, [class*="cookie" i] button',
    )
    .first();
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(300);
  }

  // Scroll through the page so lazy-loaded media has a chance to decode.
  await page
    .evaluate(async () => {
      const doc = document.documentElement;
      const total = Math.max(doc.scrollHeight, document.body.scrollHeight);
      const step = Math.max(300, Math.floor(window.innerHeight * 0.8));
      for (let y = 0; y < total; y += step) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      window.scrollTo(0, total);
      await new Promise((resolve) => setTimeout(resolve, 400));
      window.scrollTo(0, 0);
    })
    .catch(() => {});
  await page.waitForTimeout(800);
}

async function goto(page, route) {
  await page.goto(`${BASE}${route}`, { waitUntil: "load", timeout: 60000 });
}

async function hasErrorPage(page) {
  const text = await page.locator("body").innerText().catch(() => "");
  return /Application error|Internal Server Error|Unhandled Runtime Error|This page could not be found/i.test(
    text,
  );
}

async function saveShot(page, name, options = {}) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({
    path: file,
    fullPage: Boolean(options.fullPage),
    timeout: 60000,
  });
  let size = pngSize(file);
  if (size.bytes <= 20 * 1024) {
    await page.waitForTimeout(1200);
    await page.screenshot({
      path: file,
      fullPage: Boolean(options.fullPage),
      timeout: 60000,
    });
    size = pngSize(file);
  }
  results.push({ name, ...size });
  console.log(`[shot] ${name} ${size.width}x${size.height} ${(size.bytes / 1024).toFixed(1)}KB`);
  if (size.bytes <= 20 * 1024) {
    noteFailure(name, `file is only ${(size.bytes / 1024).toFixed(1)}KB after retry`);
  }
}

async function saveElementShot(locator, name) {
  const file = path.join(OUT, `${name}.png`);
  await locator.screenshot({ path: file, timeout: 60000 });
  let size = pngSize(file);
  if (size.bytes <= 20 * 1024) {
    await locator.page().waitForTimeout(1200);
    await locator.screenshot({ path: file, timeout: 60000 });
    size = pngSize(file);
  }
  results.push({ name, ...size });
  console.log(`[shot] ${name} ${size.width}x${size.height} ${(size.bytes / 1024).toFixed(1)}KB`);
  if (size.bytes <= 20 * 1024) {
    noteFailure(name, `file is only ${(size.bytes / 1024).toFixed(1)}KB after retry`);
  }
}

async function navigateAndCapture(page, route, name, options = {}) {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await goto(page, route);
      await prepare(page);
      if (await hasErrorPage(page)) throw new Error("application error page");
      await saveShot(page, name, options);
      return;
    } catch (error) {
      if (attempt === 2) {
        noteFailure(name, error instanceof Error ? error.message : String(error));
        await saveShot(page, name, options).catch(() => {});
      } else {
        console.warn(`[retry] ${name}: ${error instanceof Error ? error.message : String(error)}`);
        await page.waitForTimeout(1000);
      }
    }
  }
}

async function addTwoProducts(page) {
  await goto(page, "/shop");
  await page.waitForTimeout(1200);
  for (let index = 0; index < 2; index += 1) {
    const button = page.getByRole("button", { name: "Add to cart" }).first();
    await button.waitFor({ state: "visible", timeout: 20000 });
    const [response] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/cart") && res.request().method() === "POST",
        { timeout: 20000 },
      ),
      button.click(),
    ]);
    if (!response.ok()) throw new Error(`add to cart returned ${response.status()}`);
    await page.waitForTimeout(700);
  }
}

async function fillCheckout(page) {
  const values = {
    "billing.firstName": "Aarav",
    "billing.lastName": "Mehta",
    "billing.company": "BCT Labs QA",
    "billing.address1": "221 Residency Road",
    "billing.address2": "Apartment 4B",
    "billing.city": "Bengaluru",
    "billing.state": "Karnataka",
    "billing.postcode": "560001",
    "billing.email": QA_EMAIL,
    "billing.phone": "9876543210",
  };

  for (const [name, value] of Object.entries(values)) {
    const field = page.locator(`input[name="${name}"]`);
    await field.waitFor({ state: "visible", timeout: 20000 });
    await field.fill(value);
  }

  const country = page.locator('select[name="billing.country"]');
  if (await country.count()) await country.selectOption("IN");

  // Give the optional serviceability lookup time to settle.
  await page.waitForTimeout(1600);
}

async function waitForPlaceOrder(page) {
  const button = page.getByRole("button", { name: /^Place order$/ });
  await button.waitFor({ state: "visible", timeout: 20000 });
  await page
    .waitForFunction(
      () => {
        const match = [...document.querySelectorAll("button")].find(
          (node) => /^Place order$/.test((node.textContent || "").trim()),
        );
        return Boolean(match && !match.disabled);
      },
      null,
      { timeout: 20000 },
    )
    .catch(() => {});
  return button;
}

async function captureDesktop(browser) {
  const context = await browser.newContext({
    viewport: DESKTOP,
    deviceScaleFactor: 2,
    locale: "en-IN",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  await navigateAndCapture(page, "/", "home");
  await navigateAndCapture(page, "/", "home-full", { fullPage: true });
  await navigateAndCapture(page, "/shop", "shop");

  // Product detail: open the first real product card on /shop.
  try {
    await goto(page, "/shop");
    await prepare(page);
    const firstCard = page.locator('a[href^="/product/"]').first();
    await firstCard.waitFor({ state: "visible", timeout: 20000 });
    await Promise.all([
      page.waitForURL(/\/product\//, { timeout: 30000 }),
      firstCard.click(),
    ]);
    await prepare(page);
    if (await hasErrorPage(page)) throw new Error("application error page");
    await saveShot(page, "product");
  } catch (error) {
    noteFailure("product", error instanceof Error ? error.message : String(error));
    await saveShot(page, "product").catch(() => {});
  }

  // Cart with two different products.
  try {
    await addTwoProducts(page);
    await navigateAndCapture(page, "/cart", "cart");
  } catch (error) {
    noteFailure("cart", error instanceof Error ? error.message : String(error));
    await saveShot(page, "cart").catch(() => {});
  }

  // Checkout top and payment section.
  try {
    await navigateAndCapture(page, "/checkout", "checkout");
    await fillCheckout(page);

    const paymentHeading = page.getByRole("heading", { name: "Payment method" });
    await paymentHeading.waitFor({ state: "visible", timeout: 20000 });
    await paymentHeading.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(900);
    await saveShot(page, "checkout-lower");

    const paymentCard = page
      .locator("div.rounded-2xl")
      .filter({ has: page.getByRole("heading", { name: "Payment method" }) })
      .first();

    const payOnline = page.getByRole("radio", { name: /Pay online/ });
    if (!(await payOnline.count())) {
      throw new Error("Pay online payment option is not available");
    }
    await payOnline.check();
    const placeOrder = await waitForPlaceOrder(page);
    await placeOrder.click();

    const paymentState = await Promise.race([
      page
        .waitForFunction(
          () => {
            const status = document.querySelector('[data-testid="cashfree-dropin-status"]');
            const text = document.body.innerText;
            return (
              (status && /Payment form ready/i.test(status.textContent || "")) ||
              /Cashfree test mode/i.test(text) ||
              /Could not load the payment form|We could not start the online payment|Online payment is not available/i.test(
                text,
              )
            );
          },
          null,
          { timeout: 60000 },
        )
        .then(() => "settled")
        .catch(() => "timeout"),
      page.waitForTimeout(60000).then(() => "timeout"),
    ]);

    await page.waitForTimeout(1800);
    const pageText = await page.locator("body").innerText().catch(() => "");
    const ready = /Payment form ready/i.test(pageText);
    const mock = /Cashfree test mode/i.test(pageText);
    if (paymentState === "timeout") {
      noteFailure("payment", "payment form did not report ready within 60s; saved page state");
    } else if (!ready && !mock) {
      noteFailure("payment", "payment form failed to load; saved page state");
    }
    if (!ready && !mock) {
      // Capture the full failed state, including the checkout alert and payment card.
      await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
      await page.waitForTimeout(500);
      await saveShot(page, "payment", { fullPage: true });
    } else {
      await paymentCard.evaluate((node) => node.scrollIntoView({ block: "center" })).catch(() => {});
      await page.waitForTimeout(700);
      await saveElementShot(paymentCard, "payment");
    }
  } catch (error) {
    noteFailure("checkout", error instanceof Error ? error.message : String(error));
    await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
    await saveShot(page, "payment", { fullPage: true }).catch(() => {});
  }

  // Cash on delivery order and confirmation.
  try {
    await goto(page, "/checkout");
    await prepare(page);
    await fillCheckout(page);
    await page.getByRole("radio", { name: /Cash on delivery/ }).check();
    const placeOrder = await waitForPlaceOrder(page);
    await placeOrder.click();
    await page.waitForURL(/\/checkout\/success/, { timeout: 40000 });
    await prepare(page);
    if (await hasErrorPage(page)) throw new Error("application error page");
    await saveShot(page, "success");
  } catch (error) {
    noteFailure("success", error instanceof Error ? error.message : String(error));
    await saveShot(page, "success").catch(() => {});
  }

  await navigateAndCapture(page, "/order-tracking", "tracking");

  // Customer account, including the saved address book.
  try {
    await goto(page, "/account/login");
    await prepare(page);
    await page.locator("#login-email").fill(QA_EMAIL);
    await page.locator("#login-password").fill(QA_PASSWORD);
    await Promise.all([
      page.waitForURL(/\/account(?:\/)?$/, { timeout: 30000 }),
      page.getByRole("button", { name: /^Sign in$/ }).click(),
    ]);
    await prepare(page);
    const savedHeading = page.getByRole("heading", { name: "Saved addresses" });
    await savedHeading.waitFor({ state: "visible", timeout: 20000 });
    const box = await savedHeading.boundingBox();
    if (box && box.y + 260 > DESKTOP.height) {
      await savedHeading.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        window.scrollBy(0, rect.top - window.innerHeight * 0.42);
      });
      await page.waitForTimeout(900);
    }
    if (await hasErrorPage(page)) throw new Error("application error page");
    await saveShot(page, "account");
  } catch (error) {
    noteFailure("account", error instanceof Error ? error.message : String(error));
    await saveShot(page, "account").catch(() => {});
  }

  await navigateAndCapture(page, "/search?q=sensor", "search");

  await context.close();
}

async function captureMobile(browser) {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    locale: "en-IN",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);

  await navigateAndCapture(page, "/", "mobile-home");
  await navigateAndCapture(page, "/shop", "mobile-shop");

  try {
    await addTwoProducts(page);
    await goto(page, "/checkout");
    await prepare(page);
    await fillCheckout(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1200);
    if (await hasErrorPage(page)) throw new Error("application error page");
    await saveShot(page, "mobile-checkout");
  } catch (error) {
    noteFailure("mobile-checkout", error instanceof Error ? error.message : String(error));
    await saveShot(page, "mobile-checkout").catch(() => {});
  }

  await context.close();
}

const browser = await chromium.launch({ headless: true });
try {
  await captureDesktop(browser);
  await captureMobile(browser);
} finally {
  await browser.close();
}

console.log("\n=== CAPTURE SUMMARY ===");
for (const result of results) {
  console.log(`${result.name}.png  ${result.width}x${result.height}  ${(result.bytes / 1024).toFixed(1)}KB`);
}

if (failures.length) {
  console.log("\n=== FAILURES ===");
  for (const failure of failures) console.log(`${failure.name}: ${failure.reason}`);
} else {
  console.log("\nAll captures completed without failures.");
}

const underSize = results.filter((result) => result.bytes <= 20 * 1024);
if (underSize.length) {
  console.log(`\nUndersized files: ${underSize.map((item) => item.name).join(", ")}`);
}
