# Server setup checklist (section 20)

Do this once per server (staging and production), Ubuntu LTS, India region.

1. Users and SSH
   - Create a sudo user, add team SSH keys, then in `/etc/ssh/sshd_config`:
     `PermitRootLogin no`, `PasswordAuthentication no`. Restart sshd.
   - `apt install fail2ban unattended-upgrades` and enable both.
2. Firewall (ufw)
   - `ufw default deny incoming`
   - `ufw allow from <team IP> to any port 22`
   - `ufw allow 80,443/tcp && ufw allow 443/udp && ufw enable`
   - Docker publishes only Caddy's 80/443; Postgres and Redis have no ports.
3. Docker
   - Install Docker Engine + compose plugin from Docker's apt repo.
4. Secrets
   - `infra/.env`, `infra/api.env`, `infra/secrets/pg_owner_password`, `infra/secrets/pg_app_password`, all `chmod 600`,
     owned by the deploy user. Values come from the password manager.
   - `api.env` uses `backend/.env.example` as the template. `DATABASE_URL` uses
     `rentnook_app` with the password from `pg_app_password` (see postgres/roles.sql).
   - Admin access: set `ADMIN_ALLOW_IPS` in `infra/.env` (space separated CIDRs, used by
     Caddy for the admin site and for `/admin/*` on the API host) and the same addresses in
     `ADMIN_IP_ALLOWLIST` in `infra/.env` (comma separated; compose passes it to the API).
     Compose and the API refuse to start without them; never use `0.0.0.0/0` or `::/0`.
     In production the API also refuses any entry wider than /16 (IPv4) or /32 (IPv6).
   - `TRUST_PROXY` is `1` in compose (Caddy is the only hop). Do not put another proxy or
     CDN in front without changing it to that proxy's hop count or address.
   - The admin panel is served only by Caddy from `/srv/admin` (built into the edge image).
     Never expose `vite preview` or `vite` dev servers; they skip the allow-list and TLS.
5. Backups
   - `apt install age rclone`, configure the `offsite` remote (separate account),
     add `infra/scripts/backup.sh` to cron at 02:30.
   - First restore drill before launch.
6. Monitoring
   - Uptime check on `https://api.<domain>/health` every minute.
   - CPU, RAM and disk alerts; certificate expiry alert.
7. Staging only
   - Copy `caddy/extra.example/*` to `caddy/extra/`, set the team IPs and the
     basic-auth hash (`docker run --rm caddy caddy hash-password`). Keep staging data fake.
   - On production create an empty `caddy/extra/` directory.
