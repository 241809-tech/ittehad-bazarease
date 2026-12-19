# Deliverable 2 traceability

Use the identifiers from the 47-page requirements and design document. The main verification suite is backend/test/retail.spec.js.

| Requirement | Use case | API implementation and verification | Jira |
|---|---|---|---|
| FR-01 | UC-03 | Categories, variants, unique SKU, edit, archive and referenced category rejection | KAN-18 |
| FR-02 | UC-03 | Multipart signature, size limit, image readback, replace, reorder, removal | KAN-19 |
| FR-03, FR-04 | UC-01 | Public filtering, sort, reference price and bargaining visibility. React review pending | KAN-18, KAN-27 |
| FR-05, FR-06 | UC-03, UC-04 | Partial uniqueness, rotation, SVG, restricted QR scan, no decrement | KAN-20, KAN-22 |
| FR-07 | UC-04 | Cash check, negotiated multi-item confirmation, key replay and rollback | KAN-23 |
| FR-08 | UC-03 | Opening, reasoned movements and negative quantity rejection | KAN-21 |
| FR-09, FR-11 | UC-05 | Pending checkout, price check, reference key, private tracking | KAN-24 |
| FR-10, FR-12 | UC-05, UC-06 | Stock recheck, customer edit, address, pickup and delivery gates | KAN-25 |
| FR-13 | UC-07 | Cost snapshots, Karachi midnight, period totals and void exclusion | KAN-31 |
| FR-14 | UC-02 | JWT, password hashing, guards and worker revocation | KAN-17 |
| FR-15 | UC-08 | Owner void, refund evidence, reversal once, handover rejection | KAN-26 |
| FR-16 | UC-01 | Configurable WhatsApp and Maps with plain address fallback | KAN-30 |
| FR-17, FR-18 | UC-09 | Payment references or request keys, partial and refunded balances, disabled live adapter | KAN-28, KAN-29 |
| NFR-01, NFR-02 | Staff and guests | Four session types across all 39 protected operations, denied worker reads and contact privacy. HTTPS required on deployment | KAN-33, KAN-38 |
| NFR-03 | UC-04 | Concurrent last item and injected failure tests | KAN-33 |
| NFR-04 | Performance | 20 clients in test/load.cjs | KAN-34 |
| NFR-05, NFR-06 | React | Usability, keyboard and viewport trials pending | KAN-5, KAN-32 |
| NFR-07 | Maintainability | NestJS modules and parity between mounted API, OpenAPI and Postman | KAN-6 |
| NFR-08 | Recovery | Database restore and upload archive drill | KAN-4 |
| NFR-09 | Deployment | Compose startup and restart tested. Public React deployment pending | KAN-35, KAN-38 |
