# Five-minute backend demonstration

1. Start the project using the README. Show /health and /products. On a fresh seed IF-1024-M has 10 pieces, IF-1024-L has one, and IF-1120-M is unavailable.
2. Open /docs/ and run POST /auth/login as owner. Paste the returned access_token in Authorize. In GET /inventory copy the first product's qr_value. GET /products/1/label returns a printable SVG containing the same value.
3. Sign in as the worker. Use GET /qr/{token}. Stock stays at 10. GET /reports returns 403. POST /sales with the example, the copied QR and a new request key. The receipt shows PKR 4,800 and nine remaining. Repeat unchanged to show a single deduction.
4. Sign in as owner. The same-day report on a fresh seed starts at PKR 12,000 revenue and PKR 3,550 estimated gross profit. After the example sale those figures are PKR 16,800 and PKR 4,850. Before handover, void the example sale using its actual ID with a reason and evidence of a demonstration cash reversal. Check the initial totals again.
5. Place a guest order using POST /orders. Copy the returned tracking token. GET /orders/track/{token} hides the customer’s contact. Confirm the order as owner and repeat. Both confirmations return the same sale. Record payment for the order total, set Ready, then Dispatched for delivery, then Completed with handover true. Pickup skips dispatch.

The cart belongs to the React client. Always show the customer the reference price before sending it. Reset the request key only when starting a new sale or order. Never use a real customer's information in the demo.
