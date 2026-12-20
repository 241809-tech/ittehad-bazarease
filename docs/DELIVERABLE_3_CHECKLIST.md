> Historical checkpoint. For Deliverable 4 see [the current verification record](TEST_REPORT.md).

# Deliverable 3 verification

**ITTEHAD BAZAAREASE | CS-301L | Muhammad Hassan Abbas | 241809**

The instructor asks for a database-connected backend ZIP, Jira planning for the full project, links to the board, daily GitHub activity and instructor access. This check covers the backend milestone and distinguishes later semester work.

| Deliverable | Evidence |
| --- | --- |
| Complete backend | The NestJS project, TypeScript sources, DTOs, role guards, 15 retail tables, migrations, fixtures, documentation and tests are included. |
| Database connectivity | [Server tests](https://github.com/241809-tech/ittehad-bazarease/actions/runs/50489232836/job/155787986560) use PostgreSQL 17 with TypeORM. The local Windows demo also runs on persistent embedded PostgreSQL. |
| Board planning | [Project](https://students-team-veuj1ioi.atlassian.net/jira/software/projects/KAN) and [board](https://students-team-veuj1ioi.atlassian.net/jira/software/projects/KAN/boards/2) cover the full semester. The individual student is responsible for all tasks. The board uses epics and phase labels in place of sprints. |
| Repository | [Code](https://github.com/241809-tech/ittehad-bazarease) and [commit history](https://github.com/241809-tech/ittehad-bazarease/commits/main) show genuine work. Daily activity is a continuing obligation. |
| Access | Verify the instructor's role in the Jira project and accepted repository invitation in GitHub Settings. Public access alone does not grant collaboration rights. |
| Submission | The private ZIP includes the board export and links. The public repository excludes the private export, local credentials, database and uploaded images. |

## Checks completed during the review

- Compared all 48 live routes to OpenAPI and Postman. The role tests cover nine public operations in the contract and exercise all 39 protected operations with anonymous, inactive, worker and owner sessions. For write routes the permission checks use empty requests or unused IDs to avoid side effects. Separate feature tests exercise valid changes.
- Verified that order placement does not reserve stock. An attempted acceptance with no stock leaves the order Pending. After restocking, the original customer-approved price is retained.
- Verified that a cancelled or refunded order carries no amount due. Repeating a cash record with the same key returns the same payment. Receipt information distinguishes paid, partial and refunded amounts.
- Verified that dispatch closes address changes. Customer deactivation preserves historical orders.
- Restarted the test server after editing a SKU and verified stock, the new SKU and order history. Checked automatic migration and seeding in the Compose profile.

## Scope boundaries

The shopping cart and camera screens belong to the React work. The API already supports checkout, QR lookup and manual token input. Shopkeeper trials, responsive UI checks, public hosting and the final presentation remain later milestones. The shop contact is configurable. No real provider credentials or phone numbers are included.

Live SadaPay requires approved merchant access and server-side verification. The disabled endpoint returns HTTP 503. Cash and manual payments are available for the demonstration. See [the requirement mapping](REQUIREMENTS_TRACEABILITY.md), [the test report](TEST_REPORT.md) and [the setup guide](SETUP_GUIDE.md).
