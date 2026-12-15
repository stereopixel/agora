// Kysely table types, hand-written. Update whenever a migration in server/sql changes the schema.
// better-auth owns "user", "session", "account", "verification", "passkey" and "rateLimit"; only
// the columns our own queries touch are typed here.
import type { ColumnType, Generated } from "kysely";

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;

export interface UserTable {
  id: string;
  name: string;
  email: string;
  createdAt: Timestamp;
}

export interface OrderTable {
  id: string;
  user_id: string | null;
  product_id: string;
  item: string;
  status: "paid" | "refunded";
  amount: number;
  currency: string;
  paid_at: Generated<Date>;
  refunded_at: Date | null;
}

export interface EntitlementTable {
  user_id: string;
  item: string;
  order_id: string;
  granted_at: Generated<Date>;
  revoked_at: Date | null;
}

export interface CoinLedgerTable {
  id: Generated<string>;
  user_id: string;
  delta: number;
  reason: "bundle" | "refund" | "spend";
  order_id: string;
  created_at: Generated<Date>;
}

export interface WebhookDeliveryTable {
  id: string;
  type: string;
  received_at: Generated<Date>;
}

export interface Database {
  user: UserTable;
  orders: OrderTable;
  entitlements: EntitlementTable;
  coin_ledger: CoinLedgerTable;
  webhook_deliveries: WebhookDeliveryTable;
}
