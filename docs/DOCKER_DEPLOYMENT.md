# Three-service Docker deployment

## Local demonstration

Use Docker Desktop in Linux container mode, Compose v2 and Node.js 24. Start in the extracted folder containing docker-compose.yml. Internet access is needed for the first image build.

```powershell
node setup.cjs
docker compose config --quiet
docker compose up --build -d
docker compose up --wait --wait-timeout 180
docker compose ps
docker compose logs --tail 10
Invoke-RestMethod http://localhost:8080/api/health
Start-Process http://localhost:8080
```

The root .env supplies the generated database password to Compose. The private backend/.env supplies service configuration, including JWT_SECRET and initial staff passwords. Keep either copy of the database password consistent with the existing volume. A fresh installation has four variants, a pending delivery, a paid pickup and a counter sale. Repeated starts respect the seed completion check.

| Service | Route | Storage and checks |
| --- | --- | --- |
| web | http://localhost:8080 | Nginx serves the Vite build. React Router refreshes fall back to index.html. The health check opens the store and /api/health. |
| api | http://localhost:3100/health and http://localhost:3100/docs/ | NestJS runs migrations before startup and checks a database query. Named volume photos holds uploads. |
| db | db port 5432 on the internal network | PostgreSQL uses the database volume. pg_isready gates the API start. No host database port. |

The API is bound to loopback for Swagger. Browsers use /api through Nginx, including /api/uploads. The Nginx upload limit leaves room for the 5 MiB file and form metadata. A camera needs localhost or HTTPS and browser permission. Manual entry and staff search are alternatives.

## Restart and recovery

```powershell
docker compose restart
docker compose up --wait --wait-timeout 180
docker compose ps
docker compose exec -T db psql -U retail -d ittehad_bazaarease -c "select sku,quantity from products join inventory on product_id=products.id order by products.id"
docker compose down
```

Down retains volumes. Do not add a volume removal flag. Keep the same project directory name when reusing demo data. Back up both volumes and configuration before upgrades. Follow [the recovery guide](DATABASE_GUIDE.md). If Docker is missing, install Docker Desktop and start its Linux engine. If startup fails, inspect service logs and verify that 8080 and 3100 are free and the original environment files are present.

## Remote Docker host

No permanent host or domain was provided. For a private instructor demo on an authorized Linux server, install Docker Engine with Compose and Node 24, copy the source without environment files, run setup there and start as above. Restrict SSH access. Forward local ports with `ssh -L 8080:127.0.0.1:8080 -L 3100:127.0.0.1:3100 user@host`. Use localhost in the browser.

Before a public release, provision a clean database and a real owner with a bcrypt password hash through a trusted administrator. Set NODE_ENV=production in backend/.env to skip sample data, remove demo credentials, rotate secrets and set CORS_ORIGIN to the HTTPS domain. Use a TLS reverse proxy on the host that forwards only to 127.0.0.1:8080, redirects HTTP to HTTPS, disables sensitive URL logging and limits login attempts. Keep 3100 and 5432 private. Configure validated shop contact details, test camera permissions and verify backups before inviting customers. This release is configured for a local academic demonstration.
