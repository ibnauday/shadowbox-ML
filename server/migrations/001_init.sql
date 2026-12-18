-- Shadowbox database, first version.

create table settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Designs, elements and backgrounds the admin adds or edits.
-- Built-in ones live in the code (shared/), and rows here override them by id.
create table catalog_items (
  kind text not null check (kind in ('design', 'element', 'background')),
  id text not null,
  data jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);

-- Uploaded pictures. kind: photo (customer), craft (finished box), asset (admin artwork), proof.
create table files (
  id text primary key,
  kind text not null check (kind in ('photo', 'craft', 'asset', 'proof')),
  mime text not null,
  bytes integer not null,
  device_id text,
  created_at timestamptz not null default now()
);

-- Unfinished designs, one per phone and design. Deleted 7 days after the last change.
create table drafts (
  device_id text not null,
  design_id text not null,
  data jsonb not null,
  photo_ids text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (device_id, design_id)
);

create sequence order_no start 1001;

create table orders (
  id text primary key,
  phone text not null,
  status text not null,
  data jsonb not null,
  photo_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  delivered_at timestamptz,
  photos_deleted_at timestamptz
);
create index orders_phone on orders (phone);
create index orders_status on orders (status);
-- Two orders can't claim the same bKash or Nagad transaction.
create unique index orders_trxid on orders ((data->'payment'->>'method'), (upper(data->'payment'->>'trxid')))
  where status <> 'cancelled';

create table messages (
  id bigserial primary key,
  order_id text not null references orders (id) on delete cascade,
  channel text not null check (channel in ('whatsapp', 'sms')),
  to_phone text not null,
  body text not null,
  mode text not null check (mode in ('manual', 'api')),
  staff text,
  at timestamptz not null default now()
);
create index messages_order on messages (order_id);

create table staff (
  id serial primary key,
  username text not null unique,
  name text not null,
  role text not null check (role in ('owner', 'designer', 'crafter', 'delivery')),
  pass_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table sessions (
  token_hash text primary key,
  staff_id integer not null references staff (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
