# Verification record · 19 December 2026

[GitHub Actions run 50489232836](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50489232836) · [PostgreSQL test job](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50489232836/job/155787986560) · [Compose job](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50489232836/job/155787986321)

| Environment | Result |
|---|---|
| Windows, Node 24.11.1, PGlite PostgreSQL 17.5 | TypeScript build, 26 tests passed, 0 failed after fixing the boolean availability filter |
| GitHub ubuntu-latest, Node 24, PostgreSQL 17 and TypeORM | 26 tests passed, 0 failed |
| Docker Compose in GitHub Actions | Healthy API and database, demo login, report and image upload/readback, pg_dump and pg_restore to another database, photo archive extraction and volume persistence across restart passed |
| REST inventory | All 48 method/path pairs matched the live NestJS routes. Health, Swagger entry and OpenAPI JSON returned HTTP 200. |

## Measurements

In the PostgreSQL job 20 concurrent clients each made ten catalogue requests and ten confirmed sales over loopback. The fixture added 1,000 variants and 10,000 sale lines to an isolated test database. The p95 times were 109 ms for catalogue and 86 ms for sale against targets of 800 ms and 1,500 ms. Results describe this CI host and workload.

A fresh seed has a counter sale of two suits at PKR 4,800 with a unit cost of PKR 3,500 and a pickup sale at PKR 2,400 with a cost of PKR 1,450. The API returned sales of PKR 12,000, cost of PKR 8,450 and estimated gross profit of PKR 3,550. The pending delivery added zero sales.

## Executed checks

- exact merchandise arithmetic and Karachi calendar periods
- health confirms PostgreSQL and 15 retail tables exist
- login failures, anonymous access and worker permissions
- inactive staff and stale sessions are blocked after reactivation
- public catalogue hides costs and supports category, search and stock filters
- opening, unique SKU, corrections, image order and archival
- printable staff QR lookup is read only and protects cost
- only one QR may be active and retired codes cannot sell
- reject invalid prices, quantities and missing cash verification
- negotiated sale retries once, snapshots cost and reverses once
- one winner for two simultaneous last-item buyers
- failure after line insertion rolls back all inventory, lines and sale
- reject missing delivery address, price mismatch and unavailable item
- pending placement replay, tracking privacy and cancellation
- duplicate acceptance creates one sale and full payment gates pickup
- delivery requires dispatch, protects address snapshot and rejects late void
- paid delivery void requires evidence and cancels delivery
- forged payment results do not enable SadaPay
- Karachi midnight uses half-open boundaries and empty dates yield zero
- all mounted API operations match both Swagger and Postman
- all 39 protected operations enforce anonymous, inactive, worker and owner access
- no debt before acceptance or after cancellation, even for a refunded deposit
- pending order stock is rechecked and a retry uses the reviewed price
- owner corrections lock after dispatch, while deactivation preserves history
- shop enquiry keeps the fallback address and rejects malformed product IDs
- inventory, SKU edits and order history survive seed and full restart

The P0001 diagnostic in the test log comes from a deliberate database exception. The test requires rollback of the first item before retrying both items. Embedded PostgreSQL serializes transactions. The full server test uses independent PostgreSQL connections.

## Limits

No live payment was initiated. WhatsApp uses configuration, and a real business number was not supplied. The SVG response was checked programmatically. A physical print-and-scan test, React screen checks and shopkeeper usability trials remain open. The backup drill validates the small CI dataset. An ongoing daily backup schedule and a production service are outside this demonstration.
