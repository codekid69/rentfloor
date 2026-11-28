import {
  pgTable, pgEnum, uuid, text, integer, timestamp, date, uniqueIndex, index,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["manager", "tenant"]);
export const leaseStatusEnum = pgEnum("lease_status", ["active", "ended"]);
export const priorityEnum = pgEnum("priority", ["low", "normal", "urgent"]);
export const requestStatusEnum = pgEnum("request_status", ["open", "in_progress", "resolved"]);
export const paymentMethodEnum = pgEnum("payment_method", ["upi", "bank_transfer", "cash", "cheque", "online"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("users_email_uq").on(t.email)]);

export const properties = pgTable("properties", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("properties_owner_idx").on(t.ownerId)]);

export const units = pgTable("units", {
  id: uuid("id").primaryKey().defaultRandom(),
  propertyId: uuid("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  floor: integer("floor").notNull().default(0),
  bedrooms: integer("bedrooms").notNull().default(1),
  areaSqft: integer("area_sqft"),
  marketRent: integer("market_rent").notNull(),
}, (t) => [
  index("units_property_idx").on(t.propertyId),
  uniqueIndex("units_property_label_uq").on(t.propertyId, t.label),
]);

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("tenants_owner_idx").on(t.ownerId), index("tenants_email_idx").on(t.email)]);

export const leases = pgTable("leases", {
  id: uuid("id").primaryKey().defaultRandom(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  monthlyRent: integer("monthly_rent").notNull(),
  deposit: integer("deposit").notNull().default(0),
  dueDay: integer("due_day").notNull().default(5),
  status: leaseStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("leases_unit_idx").on(t.unitId), index("leases_tenant_idx").on(t.tenantId)]);

// One rent charge per lease per month. The unique index makes generation idempotent.
export const charges = pgTable("charges", {
  id: uuid("id").primaryKey().defaultRandom(),
  leaseId: uuid("lease_id").notNull().references(() => leases.id, { onDelete: "cascade" }),
  period: text("period").notNull(), // YYYY-MM
  amount: integer("amount").notNull(),
  dueDate: date("due_date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("charges_lease_period_uq").on(t.leaseId, t.period)]);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  chargeId: uuid("charge_id").notNull().references(() => charges.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  method: paymentMethodEnum("method").notNull(),
  reference: text("reference"),
  paidOn: date("paid_on").notNull(),
  recordedBy: uuid("recorded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("payments_charge_idx").on(t.chargeId)]);

export const requests = pgTable("maintenance_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  priority: priorityEnum("priority").notNull().default("normal"),
  status: requestStatusEnum("status").notNull().default("open"),
  assignee: text("assignee"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("requests_unit_idx").on(t.unitId)]);
