alter table payments
  alter column reference drop not null,
  add column request_key text unique,
  add constraint payment_identity check (
    nullif(btrim(reference),'') is not null or
    nullif(btrim(request_key),'') is not null
  );
