# Database and recovery

## Persistence model

The PostgreSQL server adapter uses TypeORM DataSource, EntitySchema, QueryRunner migrations and EntityManager transactions. Synchronization is off. Both adapters run migrations/001.sql through migrations/003.sql in order. The second migration retains earlier receipts and accepts a unique payment request key when an external reference is unavailable. The third migration stores a guest payment preference and frozen item names and SKUs. Prior lines remain unchanged and display the linked product name and SKU. The fallback runs the same SQL in embedded PostgreSQL 17 through PGlite and tracks its own migration version. Keep their storage separate.

| Parent | Relationship | Child |
| --- | --- | --- |
| categories | One to many | products |
| products | One per variant | inventory |
| products | Many photos, many labels, at most one active label | product_images, qr_records |
| customers | One to many | orders |
| orders | One or more lines, optional delivery, multiple payment attempts | order_items, deliveries, payments |
| orders | Zero or one accepted sale | sales |
| staff | Performs or voids sales and records payments, corrections and snapshots | sales, payments, stock_movements, reports |
| sales | One or more immutable lines | sale_items |
| products | Multiple order and sale lines and stock changes | order_items, sale_items, stock_movements |
| sale_items | Sale movement plus at most one reversal | stock_movements |

Identity keys use bigint. PKR columns use numeric(12,2). Amounts returned by PostgreSQL may be strings. Timestamps use timestamptz. Reports convert inclusive Karachi dates to a half-open interval ending at the next local midnight. Available stock derives from product activity and quantity. The low-stock threshold is two units.

## Confirm and reverse

A transaction locks the order or request key, then locks products and inventory in ascending identifier order. The server checks quantities and costs, records sale items and writes movements before commit. Repeated keys replay the receipt only for matching input. A full void locks the order first if present, checks fulfilment, requires owner reason and refund evidence for money received, and restores stock once. Evidence records a manual refund. It does not move money. Refresh report snapshots after voids.

## Backup drill

Schedule daily encrypted off-host backups of PostgreSQL and uploads together. Pause shop writes while taking the matched set. Keep a private copy of configuration separately. The target is under 24 hours of data loss and recovery within one hour. The CI drill uses demo data.

Run these commands from the root in a test environment using a fresh restore database name. Binary backups stay inside containers until docker cp, which avoids Windows PowerShell text conversion.

```powershell
docker compose --env-file backend/.env exec db pg_dump -U retail -Fc -f /tmp/shop.dump ittehad_bazaarease
docker compose --env-file backend/.env cp db:/tmp/shop.dump ./shop.dump
docker compose --env-file backend/.env cp api:/app/uploads ./backup-uploads
docker compose --env-file backend/.env exec db createdb -U retail restored_demo
docker compose --env-file backend/.env exec db pg_restore --exit-on-error -U retail -d restored_demo /tmp/shop.dump
docker compose --env-file backend/.env exec db psql -U retail -d restored_demo -c "select count(*) from products"
```

Restore photos to the fresh test instance's upload volume. Check image retrieval, staff login, latest receipt, ledger totals and product counts before allowing new writes. Keep backups outside the repository. Use HTTPS and a private database network for deployment. The supplied profile is a local demo.
