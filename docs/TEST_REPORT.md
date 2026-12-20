# Verification record · Deliverable 4

Muhammad Hassan Abbas · 241809 · 20 December 2026

[Integration run](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50596063140) · [Database job](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50596063140/job/156120253348) · [Docker and Chrome job](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50596063140/job/156120253213) · [Container output](evidence/docker.txt)

| Check | Observed result |
| --- | --- |
| TypeScript, formatting and unused identifiers | Passed on Node 24 in the backend job |
| Jest and Supertest | 27/27 passed on PostgreSQL 17. Includes the original 26 scenarios and the staff lookup and payment preference case |
| Contracts | 49 operations matched the running routes, OpenAPI and Postman. Four session states checked across 40 protected operations |
| React and Vite | Production build passed. 5/5 Node tests passed for quantities, changed prices, money, filters and order transitions |
| Load | On the hosted Linux runner the 95th percentile was 70 ms for catalogue and 57 ms for sale confirmation. 20 clients, 200 requests per operation, 1,000 extra products and 10,000 historical lines. Targets were 800 ms and 1,500 ms |
| Docker | Git archive extracted into an empty folder. Web, API and db became healthy. API, Swagger, React refresh, migration, owner login and image retrieval passed |
| Recovery | pg_dump restored to a new database with four original products. Upload archive extracted. Volume data survived down and up. The fifth product retained five units and its uploaded image after restart |
| Browser | Chrome via Playwright checked 17 views at 360, 768 and 1366 CSS pixels and recorded screenshots. The browser flow asserted no unexpected page or console errors |
| Windows | Local PowerShell invoked Node setup twice in an isolated folder. The second invocation preserved existing settings. The Windows launcher was syntax checked. Docker CLI was unavailable on Windows, so Docker ran on GitHub Actions |

## Visual and keyboard checks

[Follow-up run](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50596398951) tested keyboard navigation to an unavailable item, keyboard checkout, token resubmission, manual QR lookup, SKU search and the camera flow. The first run used a one-pixel image to verify upload persistence. The follow-up removes that disposable fixture before capturing the store. The Actions artifact named browser-evidence has all three widths. See [captured views](evidence/README.md) for selected images.

## Integrated transaction checks

The browser rejected invalid credentials, then signed in as owner, added FEST-5 with six units at PKR 4,000 and cost PKR 2,300 and uploaded a photo. The guest saw it in Shop. A pickup and delivery request left all six units available. Cancelling the pending delivery kept stock intact. Accepting the pickup reduced stock to five. The owner recorded cash, prepared the order and completed handover.

Worker access to Reports redirected to Counter sale. The camera test used a browser video stream created from the API's actual QR image. jsQR decoded the video. Denial left manual entry available. The scan retained five units. Confirming a PKR 3,700 cash sale left four. The report rose from PKR 12,000 to PKR 19,700 revenue and from PKR 3,550 to PKR 6,650 estimated gross profit. A full void with a demonstration cash return restored the fifth unit. Separate API tests exercise rollback, simultaneous last-item buyers, repeated requests, delivery dispatch, refund evidence and inactive staff.

## Boundaries

The CI runner is temporary. There is no always-on host or paid infrastructure. No Docker Desktop screenshot, physical camera trial, shopkeeper interview, instructor invitation or live provider receipt is claimed. Test records are synthetic. The browser uses a controlled QR video input. WhatsApp needs a confirmed business number and online SadaPay needs approved credentials. The map uses the address search fallback. Customer data and payment secrets are excluded from the source archive.

To reproduce, start the GitHub Actions workflow on a clean checkout. It runs the integration tests in isolated databases. The browser script refuses a normal local database because it deliberately records and reverses sales. Unit tests can be run in frontend with `npm.cmd ci` and `npm.cmd test`. See [setup](SETUP_GUIDE.md) for backend tests.
