# Running This Fork

`docker-compose.override.yml` is picked up automatically by `docker compose`. It builds the app from this checkout, binds it to `127.0.0.1:3002` and runs a daily database dump. `docker-compose.yml` stays as upstream ships it.

## First start

```bash
git clone https://github.com/<you>/tududi.git && cd tududi
mkdir -p uploads backups/db      # create these yourself, or Docker makes them root-owned
install -m 600 .env.example .env
```

Set these in `.env` (ignored by git):

| Variable | Value |
|----------|-------|
| `TUDUDI_USER_EMAIL`, `TUDUDI_USER_PASSWORD` | First admin account. Only used to create it; change the password in the app later. |
| `TUDUDI_SESSION_SECRET` | `openssl rand -hex 64` |
| `TUDUDI_ENCRYPTION_KEY` | `openssl rand -hex 32` |
| `DB_PASSWORD` | `openssl rand -hex 32` (letters and digits only, it goes into a URL) |
| `BASE_URL`, `TUDUDI_ALLOWED_ORIGINS` | `https://<host>.<tailnet>.ts.net:8445` |
| `TUDUDI_TRUST_PROXY` | `1` |
| `PUID`, `PGID` | `id -u`, `id -g` |

```bash
docker compose up -d --build
sudo tailscale serve --bg --https=8445 http://127.0.0.1:3002   # tailnet only
```

Open registration is off by default. The setting is in the app's admin area.

## Deploy a change

After it is merged to `main`:

```bash
docker compose exec backup pg-backup.sh /backups   # migrations run on start
git pull --ff-only
docker compose up -d --build
```

## Merge an upstream release

On a development machine, with `upstream` set to `https://github.com/chrisvel/tududi.git`:

```bash
git fetch upstream --tags
git switch -c upstream-<tag> origin/main
git merge <tag>
git push -u origin upstream-<tag>
gh pr create --repo <you>/tududi --base main
```

Merge the pull request with a merge commit, not a squash, so the next upstream merge stays clean. Then deploy as above.

## Backups

Dumps go to `backups/db`, one on each start and then every 24 hours, kept for `BACKUP_KEEP_DAYS` (default 14). To restore one, see [backups.md](backups.md#restoring-a-dump). Attachments in `uploads/` are not in the dump, and nothing is copied off the machine.
