-- One-time purchases from the merchant of record (Polar). Orders mirror Polar's; an entitlement
-- is one item an order granted. Refunds revoke rather than delete, so history stays.
create table orders (
  id text primary key,                -- Polar order id
  user_id text references "user" ("id") on delete set null,
  product_id text not null,
  item text not null,
  status text not null check (status in ('paid', 'refunded')),
  amount integer not null,            -- minor units
  currency text not null,
  paid_at timestamptz not null default now(),
  refunded_at timestamptz
);
create index orders_user_id_idx on orders (user_id);

create table entitlements (
  user_id text not null references "user" ("id") on delete cascade,
  item text not null,
  order_id text not null references orders (id),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, item, order_id)
);
create index entitlements_live_idx on entitlements (user_id) where revoked_at is null;

-- Every webhook delivery we applied, so a retried delivery is applied once.
create table webhook_deliveries (
  id text primary key,                -- the `webhook-id` header
  type text not null,
  received_at timestamptz not null default now()
);
