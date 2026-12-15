-- Coins: bought in bundles from the merchant of record, spent on items. The balance is the sum
-- of a user's ledger. A bundle's order credits it; a refund of that order debits it back (the
-- balance may go below zero, and then nothing can be bought until it is topped up). Spending
-- records an order of its own (currency 'coins', id 'coins_…') so the entitlement it grants
-- points at an order like any other.
create table coin_ledger (
  id bigserial primary key,
  user_id text not null references "user" ("id") on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('bundle', 'refund', 'spend')),
  order_id text not null references orders (id),
  created_at timestamptz not null default now(),
  unique (order_id, reason)
);
create index coin_ledger_user_idx on coin_ledger (user_id);
