# Deliverable 4 verification matrix

The proposal defines the product scope. The 47-page design refines it into the identifiers below. UC numbers follow pages 19–27. All 15 retail tables, their foreign keys and transaction rules are listed in [Database and recovery](DATABASE_GUIDE.md). The [keyboard and scanner rerun](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50596398951) includes SKU search and manual token entry. The earlier API had 48 operations and 26 tests. This release adds one staff lookup, a third migration and a regression test. [All 49 REST mappings](API_DOCUMENTATION.md) are checked against Swagger and Postman.

[PostgreSQL, Compose and Chrome results](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50596063140). “Passed” covers the check named in that row. Field acceptance is separate.

| ID | Feature and use case | React | NestJS | PostgreSQL | Test evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| FR-01 | UC-03 Catalogue CRUD | Products, Categories | CatalogueController | categories, products | Duplicate SKU, edit, archive, reference protection and browser create | Passed |
| FR-02 | UC-03 Photos | Images | Multipart upload and order | product_images + volume | Upload, replace, position, delete, read after restart | Passed |
| FR-03 | UC-01 Browse | Home, Shop, Detail | Public products, categories | Active variants and stock | Filter, sort, refresh and catalogue view | Passed |
| FR-04 | UC-01 Price | Reference and bargaining label, review checkbox | Checkout price recheck, fixed price enforcement | products and order_items | Changed price, negotiated and invalid amounts | Passed |
| FR-05 | UC-03 Label | SVG download and retirement | Label and issue endpoints | qr_records partial unique index | Active conflict, retire, rotate, old code denied | Passed |
| FR-06 | UC-04 Identify item | jsQR video, manual token, search | QR and staff product lookup | qr_records, inventory | Video decode, denied permission, no stock change | Passed in Chrome |
| FR-07 | UC-04 Counter sale | Cash confirmation, receipt | SalesService transaction | sales, sale_items, inventory | Agreed price, replay, insufficient units, contention | Passed |
| FR-08 | UC-03 Corrections | Inventory, alerts, CSV | Reasoned adjustment | stock_movements, inventory | Opening, adjustment, negative result and worker denial | Passed |
| FR-09 | UC-05 Guest order | Bag, contact, pickup or delivery | OrderService.place | customers, orders, order_items | Two guest orders, address validation, retry | Passed |
| FR-10 | UC-06 Fulfilment | Order actions, payment gate | confirm and advance | orders, deliveries, sales | Cancel pending, pickup, dispatch and handover gates | Passed |
| FR-11 | UC-05 Tracking | Private token and progress | Limited projection | orders, order_items, payments | Invalid token and field allowlist | Passed |
| FR-12 | UC-05/06 Contacts | Customers, delivery edit | Contact and address locks | customers, deliveries | Snapshot independence, late edits blocked | Passed |
| FR-13 | UC-07 Reports | Overview, chart, dates, snapshot and CSV | Karachi aggregates | sale_items, sales, reports | Snapshot cost, period boundaries, totals after bargaining | Passed |
| FR-14 | UC-02 Staff | Login, workers and guarded routes | JWT and revision check | staff | All 40 protected operations, inactive sessions, worker routing | Passed |
| FR-15 | UC-08 Full void | Reason and evidence | SalesService.voidSale | sales, payments, movements | Single reversal, paid and dispatched safeguards | Passed |
| FR-16 | UC-01 Assistance | Contact and visit links | Shop config, optional SKU | Public product identity | Address fallback, map URL, invalid ID, no-number state | Configure shop number |
| FR-17 | UC-09 Cash/manual | Method, receipt, balance | PaymentService | payments and orders | Partial, duplicate, failed and refund handling | Passed |
| FR-18 | UC-09 Conditional online payment | Disabled disclosure | SadaPayAdapter returns 503 | No unverified writes | Forged success denied | Live access pending |
| NFR-01 | Authorization | Staff navigation | Guard and DTOs | Staff revision | Anonymous, worker, inactive and owner matrix | Passed |
| NFR-02 | Privacy | Private token and staff session | Limited fields, no-store, bcrypt | Hashed passwords, random tokens | Tracking allowlist, no public cost. Remote TLS outstanding | Partial |
| NFR-03 | Atomicity | Stable retry keys | Transactions, row locks | Unique keys, constraints and triggers | Last-item race, rollback and replay | Passed |
| NFR-04 | Performance | Catalogue paging | HTTP load suite | 1,000 added variants, 10,000 historical lines | 20 clients, 200 reads and 200 writes under targets | Passed on CI |
| NFR-05 | Usability | Review then cash confirmation | Explicit cash flag | No sale on scan | Automated controls passed. Four-of-five shop trial needs participants | Field trial pending |
| NFR-06 | Responsive | Responsive CSS and labels | Shared API | Same seeded rows | Chrome 360, 768, 1366 px, 17 views | Passed for tested views |
| NFR-07 | Maintainability | Pages, API, context | NestJS modules, DTOs and tests | TypeORM migration chain | Build, lint, contract parity | Passed |
| NFR-08 | Recovery | Photo display | Upload volume | Dump and restore | Fresh restore database, photo archive and restart readback. Daily external backups require a host | Drill passed |
| NFR-09 | Docker | Nginx and Vite | Health check and migrations | Private PostgreSQL volume | ZIP extraction, Compose build, restart, persistence and shutdown | Passed on CI |

## Proposal reconciliation

| Original requirement | Design and result |
| --- | --- |
| FR-01 and FR-02 | FR-01/02/08 cover publishing, images, corrections and availability. |
| FR-03 to FR-05 | FR-05 to FR-08 cover unique labels, scans and confirmed deductions. |
| FR-06 and FR-07 | FR-13 uses confirmed line revenue and estimated merchandise profit. Expenses are outside scope. |
| FR-08 to FR-10 | FR-03/04/09/11/16 cover discovery, bargaining, assistance, tracking and both fulfilment options. |
| FR-11 | FR-17/18 separate recorded payment from merchant authorization. |
| FR-12 and FR-13 | FR-10/12/14/15 implement role boundaries and order states. |
| FR-14 | KAN-15 and KAN-32 still require actual interviews and trial feedback. |

The twelve proposed data areas use the lifecycle allowed by the design. Products archive, linked customers and workers deactivate, inventory changes are journalled, labels rotate and sale mistakes use full voids. The owner corrects contact data before fulfilment. Guest checkout creates customers and delivery records. Failed attempts remain auditable. Reports can be regenerated and saved as historical snapshots. Destructive edits to immutable sale lines, payments and saved snapshots are intentionally unavailable. No AI service was proposed.
