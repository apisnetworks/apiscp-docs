# Discourse

::: tip
Part of the Web Apps family, Discourse supports many familiar components shared by all other apps. See [WebApps.md](../WebApps.md) for preliminary information that covers the *update process*.
:::

::: tip
Part of the Passenger subfamily, Discourse shares many components with other Passenger-based apps. See [Passenger.md](Passenger.md) for additional information.
:::

## Requirements

Discourse is checked for the following before installation:

- PostgreSQL enabled on the account
- *[ssh]* => *user_daemons* enabled in [config.ini](../Tuneables.md) (`user_daemons` in Bootstrapper)
- At least 1.5 GB memory and 2 GB free storage
- *cgroup*,*proclimit* of at least 100 when resource enforcement is enabled
- crontab service enabled, task scheduling is enabled for the app owner automatically
- Redis 6.2+ for Discourse 3.x and newer; older releases remain installable on older Redis
- Installation on the root of a domain or subdomain, not a subdirectory

Ruby and Node versions are selected automatically from the Discourse version being installed, then installed through rbenv and nvm under the app owner. A private Redis instance (`redis:create`) and PostgreSQL database with *pg_trgm*, *hstore*, and *unaccent* (3.0+) extensions are provisioned. Discourse 3.0+ also receives a dedicated SMTP user for outbound mail when email is enabled on the account. A MaxMind GeoLite2 license key is optional.

## Configuring

Configuration changes are made within `config/discourse.conf` of the application root for Discourse. After making configuration changes, a restart is necessary.

Discourse may be restarted through the *restart* transient setting, `discourse:restart`, or through the **Restart App** option in **Web** > **Web Apps**.

```bash
cpcmd -d DOMAIN discourse:reconfigure DOMAIN '' '[restart:1]'
# or
cpcmd -d DOMAIN discourse:restart DOMAIN
```

### Process management

Discourse 2.4 and newer run under Unicorn rather than Passenger. Installation creates `launch.sh` in the application root, which starts Unicorn with an embedded Sidekiq worker on a free port in the account's user daemon range (*UNICORN_PORT*), and an `@reboot` crontab entry to start it on boot. `public/.htaccess` proxies requests that do not match a static file to this port. A restart invokes `launch.sh` when present, otherwise `tmp/restart.txt` is touched for Passenger.

## Troubleshooting

### Resource unavailable errors

Threading limits can exceed `cgroup`,`proclimit` values assigned for a site (default: 100). Raise the proclimit value for a site to avoid [exhausting PIDs](../Resource%20enforcement.md#process) for a site.

```bash
EditDomain -c cgroup,proclimit=250 -D domain.com
```
