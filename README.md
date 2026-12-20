# ITTEHAD BAZAAREASE

**Muhammad Hassan Abbas · 241809**  
Air University Islamabad · CS-301L · Fall 2026 · Individual project · Deliverable 4

[Deliverable 4 source](https://github.com/241809-tech/ittehad-bazarease/tree/deliverable-4-web) · [Jira KAN](https://students-team-veuj1ioi.atlassian.net/jira/software/projects/KAN/boards/2) · [Builds](https://github.com/241809-tech/ittehad-bazarease/actions)

ITTEHAD FASHION is a family clothing shop in Kot Addu. Customers compare designs and request pickup or delivery without creating an account. Staff can scan a variant at the counter and enter a negotiated price. The owner can see who sold the item, what the customer paid and how many pieces remain.

## Start the demo

Open the extracted project root in PowerShell with Node 24 and Docker Desktop running Linux containers.

```powershell
node setup.cjs
docker compose up --build -d
docker compose ps
```

The optional Start-Demo.ps1 launcher runs setup and opens the store when Docker is available. If script execution is restricted, use the commands above.

Wait for all three services to become healthy. Open the [store](http://localhost:8080), [staff sign-in](http://localhost:8080/staff), [API health](http://localhost:3100/health) or [Swagger](http://localhost:3100/docs/). These addresses belong to the machine running Docker. No cloud account or payment is required.

The setup script creates private environment files. Use owner@example.test with OWNER_PASSWORD or worker@example.test with WORKER_PASSWORD from backend/.env. Keep both files for future starts. Never include them in a submission.

## Demonstration

1. Open Shop and compare a variant with a sold-out item. Add an available item to the bag. Choose pickup, review the price, place the order and save the tracking token. Pending requests reserve nothing.
2. Sign in as owner. In Orders accept the pending order. This records a sale and deducts stock once. Record payment with a unique receipt reference. Mark ready, then confirm pickup. Delivery requires dispatch before completion.
3. In Products add a variant, set cost and opening stock, enable bargaining and upload a JPEG, PNG or WebP. Download its QR label. Sign out and use a worker session to scan the label, enter the agreed price and confirm cash. Print the receipt. Record handover only once the goods are collected.
4. In Reports compare the actual selling price with the historical unit cost. For an eligible unfulfilled sale, record any refund first and void with a reason. Inventory history retains both movements.

## Implementation

| Layer | Files and responsibilities |
| --- | --- |
| React, Vite and Nginx | frontend/src contains the store, checkout, staff routes, API client, shared controls, camera, receipts and Chart.js reports |
| NestJS and TypeScript | backend/src contains DTOs, JWT role guards, controllers, SQL transactions, order transitions and Karachi reports |
| PostgreSQL 17 | backend/server defines TypeORM entities and migrations. backend/migrations contains the schema for 15 retail tables |
| Quality | backend/test, frontend/tests and .github/workflows/ci.yml exercise PostgreSQL, the extracted Docker build and browser flows |
| Integration | backend/public, backend/qr and postman contain OpenAPI, the licensed QR encoder and requests |

The demo uses synthetic records and four locally bundled, AI-generated fashion illustrations in photographic style. They represent sample garments. Upload actual merchandise before customer use. Set SHOP_WHATSAPP to the verified shop number to enable enquiries. Maps uses the shop address. Cash and manual records are enabled. Live SadaPay is disabled pending merchant approval. No AI model is needed at runtime.

[Screenshots](docs/evidence/README.md) · [Setup](docs/SETUP_GUIDE.md) · [Docker deployment](docs/DOCKER_DEPLOYMENT.md) · [API map](docs/API_DOCUMENTATION.md) · [Data and recovery](docs/DATABASE_GUIDE.md) · [Tests](docs/TEST_REPORT.md) · [Requirements matrix](docs/REQUIREMENTS_TRACEABILITY.md)
