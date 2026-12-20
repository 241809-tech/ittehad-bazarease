alter table orders add column payment_preference text not null default 'Cash' check(payment_preference in ('Cash','Manual'));
alter table order_items add column item_name text, add column item_sku text;
create index sale_product on sale_items(product_id,sale_id);
