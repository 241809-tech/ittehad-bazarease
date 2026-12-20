# REST API · 49 operations

Open [Swagger UI](http://localhost:3100/docs/) or import backend/public/openapi.json. In Postman import both files from postman, select Ittehad development, set the password locally and send Sign in. The response script sets jwt. Review stock sets qr from the first row. Submit guest order sets tracking and id. Verify id before each write because products, images, customers, staff, orders and sales use different IDs. Run requests individually. The collection contains write and archive operations.

## Rules

- Pass the access token as a Bearer token. Tokens expire in two hours. A staff edit invalidates earlier sessions. Successful reads and edits return 200 and POST uses 201. A missing token gives 401. A restricted operation gives 403. A missing resource gives 404. Invalid payloads give 400 and conflicting business rules give 409. Disabled SadaPay returns 503.
- Use positive integer identifiers and quantities. Send prices as JSON numbers with at most two decimals. Orders need the current reviewed price. Cash sales require cash_received true and the active QR value on each line. Use a unique 16–100 character key of letters, digits, hyphens or underscores and keep it for retries. Combine identical products and send up to 50 unique variants per request.
- Use a Pakistani mobile number starting with 03 or +923. Include at least five characters of address for Delivery. Customer contact details can be changed before dispatch or completion. Deactivation retains order history. A Pending order can be Cancelled or accepted through confirm. Confirmed advances to Ready, then Dispatched for Delivery. Complete with handover true only when paid. Accepted cancellations go through sale void.
- Record Cash or Manual with a positive amount and Successful or Failed status. Supply a unique reference when available or a unique request_key of 16 to 100 letters, digits, hyphens or underscores. Retry with the same identifier and values. A pending or cancelled order has no outstanding balance. A receipt shows payment_status, paid, refunded and outstanding amounts. A paid sale needs refund_evidence for a void. A cash counter sale is paid at creation.
- Product filters include category, q, available, page, limit and sort (new, name, price, price-desc). The default page size is 20 and maximum is 100. Upload a single file with multipart field file. PNG, WebP and JPEG signatures and MIME types must match. Limit 5 MiB.
- Reports default to the current Karachi date. Pass from and to in YYYY-MM-DD or set period to weekly or monthly with an optional anchor date in from. For a custom range omit period. Weeks start on Monday. Saved snapshots stay historical.

| Method | Path | Access | Use |
|---|---|---|---|
| GET | `/health` | Public | Check database |
| POST | `/auth/login` | Public | Sign in |
| GET | `/auth/me` | Owner or worker | Inspect active session |
| GET | `/staff` | Owner | List staff |
| POST | `/staff` | Owner | Create worker |
| PATCH | `/staff/{id}` | Owner | Edit or deactivate worker |
| GET | `/categories` | Public | List categories |
| POST | `/categories` | Owner | Create category |
| PUT | `/categories/{id}` | Owner | Rename category |
| DELETE | `/categories/{id}` | Owner | Delete unused category |
| GET | `/products` | Public | Browse the catalogue |
| GET | `/products/{id}` | Public | Read a variant |
| POST | `/products` | Owner | Create a variant with stock and QR |
| PATCH | `/products/{id}` | Owner | Edit or reactivate variant |
| DELETE | `/products/{id}` | Owner | Archive variant |
| GET | `/inventory` | Owner | Review stock, costs and QR values |
| GET | `/inventory/{id}` | Owner | Read product movements |
| POST | `/inventory/{id}` | Owner | Correct stock |
| POST | `/products/{id}/images` | Owner | Upload product image |
| PUT | `/images/{id}` | Owner | Replace image |
| PATCH | `/images/{id}` | Owner | Reorder image |
| DELETE | `/images/{id}` | Owner | Remove image |
| POST | `/products/{id}/qr` | Owner | Issue a new QR after retirement |
| DELETE | `/products/{id}/qr` | Owner | Retire current QR |
| GET | `/counter/products` | Owner or worker | Search active labels by required q, for example ?q=IF-1024 |
| GET | `/qr/{token}` | Owner or worker | Resolve a label without selling |
| GET | `/products/{id}/label` | Owner | Download printable SVG |
| GET | `/shop` | Public | Get shop directions and enquiry link |
| POST | `/sales` | Owner or worker | Confirm a cash sale |
| GET | `/sales` | Owner | Review sale history |
| GET | `/sales/{id}` | Owner | View receipt |
| POST | `/sales/{id}/void` | Owner | Void before fulfilment |
| POST | `/sales/{id}/handover` | Owner or worker | Record counter handover |
| POST | `/orders` | Public | Submit guest order with optional payment_preference of Cash or Manual |
| GET | `/orders/track/{token}` | Public | Read reference, limited lines, payment state, total, units, method and status |
| GET | `/orders` | Owner | List orders |
| GET | `/orders/{id}` | Owner | Review order and balance |
| POST | `/orders/{id}/confirm` | Owner | Accept order and commit sale |
| POST | `/orders/{id}/status` | Owner | Advance fulfilment or cancel Pending |
| PATCH | `/orders/{id}/delivery` | Owner | Correct delivery information |
| GET | `/customers` | Owner | List guest contacts |
| GET | `/customers/{id}` | Owner | Review order history |
| PATCH | `/customers/{id}` | Owner | Correct or deactivate contact |
| POST | `/orders/{id}/payments` | Owner | Record a manual attempt |
| GET | `/orders/{id}/payments` | Owner | Reconcile balance and payment history |
| POST | `/payments/sadapay` | Public | Check disabled provider |
| GET | `/reports` | Owner | Review Karachi sales and stock |
| POST | `/reports/snapshots` | Owner | Save a period snapshot |
| GET | `/reports/snapshots` | Owner | List historical snapshots |


## React to API map

| Client module | Resources and purpose |
| --- | --- |
| api.js, main.jsx | Vite /api prefix, session JWT, /auth/me, /shop, paginated /products and same-key retry on unchanged requests |
| Store.jsx | /products/{id}, /shop?product=id, catalogue category, price, stock and variant filters over API pages. Popularity uses confirmed sale lines. |
| Checkout.jsx | /orders and /orders/track/{token}. The token stays outside the visible URL. A preference cannot mark payment successful. |
| Staff.jsx, Orders.jsx | /auth/login, /staff, /customers including history, /orders including confirm, delivery, status, payments, /sales and void |
| Products.jsx | /categories, /inventory and movement history, /products, image multipart operations, QR issue, deactivate and SVG label download |
| Counter.jsx | /counter/products?q=, /qr/{token}, /sales, /sales/{id}/handover. The camera decodes the label locally with jsQR. |
| Reports.jsx | /reports and /reports/snapshots, /inventory, /orders, /staff and /sales for names, open orders and overall totals |
| Infrastructure | /health for Compose and /docs/ for Swagger. /payments/sadapay deliberately returns 503. No client payment success callback. |
