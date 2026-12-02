// Seeds a runnable local instance: admin account, roles/permissions, settings,
// and 10 "Super Agent" customer accounts. Idempotent.
import mariadb from "mariadb";
import bcrypt from "bcryptjs";

const ADMIN_EMAIL = "admin@bctlabs.com";
const ADMIN_PASSWORD = "Admin@123456";
const AGENT_PASSWORD = "Agent@123456";
const USER_MODEL_TYPE = "App\\Models\\User";
const AGENT_COUNT = 10;

const db = await mariadb.createConnection({
  host: "127.0.0.1",
  port: 3306,
  user: "bctlabs",
  password: "bctlabs_secret",
  database: "bctlabs",
  connectionLimit: 5,
});

const now = new Date();

async function idOf(table, column, value) {
  const rows = await db.query(
    `SELECT id FROM \`${table}\` WHERE \`${column}\` = ? LIMIT 1`,
    [value],
  );
  return rows.length ? rows[0].id : null;
}

async function ensureRole(name, displayName) {
  let id = await idOf("roles", "name", name);
  if (id === null) {
    const res = await db.query(
      "INSERT INTO roles (name, display_name, guard_name, is_default, created_at, updated_at) VALUES (?, ?, 'web', 0, ?, ?)",
      [name, displayName, now, now],
    );
    id = res.insertId;
  }
  return id;
}

async function ensurePermission(name) {
  let id = await idOf("permissions", "name", name);
  if (id === null) {
    const res = await db.query(
      "INSERT INTO permissions (name, display_name, guard_name, created_at, updated_at) VALUES (?, ?, 'web', ?, ?)",
      [name, name, now, now],
    );
    id = res.insertId;
  }
  return id;
}

async function ensureRolePermission(roleId, permissionId) {
  await db.query(
    "INSERT IGNORE INTO role_has_permissions (permission_id, role_id) VALUES (?, ?)",
    [permissionId, roleId],
  );
}

async function ensureUserRole(userId, roleId) {
  await db.query(
    "INSERT IGNORE INTO model_has_roles (role_id, model_type, model_id) VALUES (?, ?, ?)",
    [roleId, USER_MODEL_TYPE, userId],
  );
}

async function ensureUser({ firstName, lastName, email, phone, password, isAdmin }) {
  let id = await idOf("users", "email", email);
  if (id === null) {
    const hash = await bcrypt.hash(password, 10);
    const res = await db.query(
      `INSERT INTO users (first_name, last_name, email, phone, password, is_admin, is_enable, default_language, email_verified_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, 'en', ?, ?, ?)`,
      [firstName, lastName, email, phone, hash, isAdmin ? 1 : 0, now, now, now],
    );
    id = res.insertId;
  }
  return id;
}

async function ensureSetting(key, value, group = 1) {
  const existing = await idOf("settings", "key", key);
  if (existing === null) {
    await db.query(
      "INSERT INTO settings (`key`, `value`, `group`, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
      [key, value, group, now, now],
    );
  }
}

// Roles + permissions
const superAdminRole = await ensureRole("super_admin", "Super Admin");
const staffRole = await ensureRole("staff_member", "Staff Member");
const clientRole = await ensureRole("client", "Client");

const permissionNames = [
  "manage_staff_member",
  "manage_settings",
  "manage_edit_user",
  "manage_delete_user",
  "manage_user_status",
];
const perms = [];
for (const name of permissionNames) {
  perms.push(await ensurePermission(name));
}
for (const permissionId of perms) {
  await ensureRolePermission(superAdminRole, permissionId);
}
await ensureRolePermission(staffRole, perms[0]); // manage_staff_member

// Admin
const adminId = await ensureUser({
  firstName: "SUPER",
  lastName: "ADMIN",
  email: ADMIN_EMAIL,
  phone: "9000000000",
  password: ADMIN_PASSWORD,
  isAdmin: true,
});
await ensureUserRole(adminId, superAdminRole);

// Settings used by the storefront/admin shell
await ensureSetting("company_name", "BCT Labs");
await ensureSetting("website", "bctlabs");
await ensureSetting("current_currency", "INR");
await ensureSetting("logo", "");

// Customer group for the super agents
let groupId = await idOf("customer_groups", "name", "Super Agent");
if (groupId === null) {
  const res = await db.query(
    "INSERT INTO customer_groups (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)",
    ["Super Agent", "Super agent accounts", now, now],
  );
  groupId = res.insertId;
}

// 10 super agents
for (let i = 1; i <= AGENT_COUNT; i += 1) {
  const email = `agent${i}@bctlabs.com`;
  const phone = `90000000${String(i).padStart(2, "0")}`;
  const userId = await ensureUser({
    firstName: `SUPER AGENT`,
    lastName: `${i}`,
    email,
    phone,
    password: AGENT_PASSWORD,
    isAdmin: false,
  });
  await ensureUserRole(userId, clientRole);

  let customerId = await idOf("customers", "mobile_number", phone);
  if (customerId === null) {
    const res = await db.query(
      `INSERT INTO customers (user_id, username, mobile_number, phone, currency, default_language, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'INR', 'en', ?, ?)`,
      [userId, `SUPER AGENT ${i}`, phone, phone, now, now],
    );
    customerId = res.insertId;
  }

  const link = await db.query(
    "SELECT id FROM customer_to_customer_groups WHERE customer_id = ? AND customer_group_id = ? LIMIT 1",
    [customerId, groupId],
  );
  if (link.length === 0) {
    await db.query(
      "INSERT INTO customer_to_customer_groups (customer_id, customer_group_id, created_at, updated_at) VALUES (?, ?, ?, ?)",
      [customerId, groupId, now, now],
    );
  }
}

const counts = await db.query(
  "SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM customers) AS customers, (SELECT COUNT(*) FROM roles) AS roles",
);
console.log("Seed complete:", counts[0]);
console.log(`Admin login: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
console.log(`Agent password (all 10): ${AGENT_PASSWORD}`);

await db.end();
