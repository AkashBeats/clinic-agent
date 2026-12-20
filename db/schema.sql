-- Clinic Agent multi-tenant schema (PostgreSQL)
-- Every tenant-owned row carries clinic_id. API must filter by clinic_id on every query.

create table clinics (
  id uuid primary key,
  name text not null,
  area text not null default '',
  address text not null default '',
  timezone text not null default 'Asia/Kolkata',
  google_review_url text not null default '',
  config jsonb not null default '{}'::jsonb, -- hours, slots, policies, templates
  created_at timestamptz not null default now()
);

create table clinic_users (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner','receptionist','doctor','admin')),
  created_at timestamptz not null default now(),
  unique (clinic_id, email)
);

create table services (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null,
  price_label text not null,
  keywords text[] not null default '{}',
  active boolean not null default true
);

create table patients (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  source text not null default 'WhatsApp',
  treatment_interest text not null default '',
  pipeline_stage text not null default 'enquiry'
    check (pipeline_stage in ('enquiry','booked','visited','review_asked','repeat_due')),
  consent_marketing boolean not null default false,
  notes text not null default '',
  last_contact_at timestamptz,
  created_at timestamptz not null default now()
);

create table conversations (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid references patients(id) on delete set null,
  channel text not null default 'whatsapp',
  state jsonb not null default '{}'::jsonb,
  staff_takeover boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table messages (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  direction text not null check (direction in ('inbound','outbound')),
  sender text not null check (sender in ('patient','agent','staff','system')),
  body text not null,
  created_at timestamptz not null default now()
);

create table appointments (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid references patients(id) on delete set null,
  treatment text not null,
  starts_at timestamptz not null,
  status text not null default 'booked'
    check (status in ('booked','confirmed','visited','no_show','cancelled','rescheduled')),
  created_at timestamptz not null default now(),
  unique (clinic_id, starts_at) -- one booking per slot per clinic in MVP
);

create table leads (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid references patients(id) on delete set null,
  treatment text not null default '',
  slot_label text not null default '',
  source text not null default 'WhatsApp',
  status text not null check (status in ('booked','enquired','handoff')),
  created_at timestamptz not null default now()
);

create table scheduled_jobs (
  id uuid primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  kind text not null check (kind in ('reminder','followup','review_request','recall')),
  patient_id uuid references patients(id) on delete cascade,
  run_at timestamptz not null,
  payload jsonb not null default '{}'::jsonb,
  done_at timestamptz
);

create index idx_patients_clinic_stage on patients (clinic_id, pipeline_stage);
create index idx_messages_clinic_created on messages (clinic_id, created_at);
create index idx_appointments_clinic_start on appointments (clinic_id, starts_at);
create index idx_leads_clinic_created on leads (clinic_id, created_at);
create index idx_jobs_run on scheduled_jobs (run_at) where done_at is null;
