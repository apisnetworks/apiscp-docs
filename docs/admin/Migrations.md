---
title: Migrations
---

# Migrations

ApisCP provides two migration paths. Pick based on the source platform:

| Source           | Tool                                             | Documentation                                     |
| ---------------- | ------------------------------------------------ | ------------------------------------------------- |
| cPanel           | `ImportDomain --format=cpanel` on the new server | [cPanel migrations](Migrations%20-%20cPanel.md)   |
| ApisCP           | `bin/scripts/transfersite.php` on the old server | [Server transfers](Migrations%20-%20server.md)    |

## cPanel imports

`ImportDomain` restores a `pkgacct` backup (`cpmove-*.tar.gz` or an extracted directory) into a new account in two stages, account creation then data import. Either stage may be run independently, which allows for a [two-stage migration](Migrations%20-%20cPanel.md#two-stage-migrations) to preview a site before DNS changes over. Run `ImportDomain --help` for a list of options and service parameters that may be overridden with `-c`.

```bash
ImportDomain --format=cpanel /path/to/cpmove-backup.tar.gz
```

## Server-to-server transfers

`transfersite.php` copies an account from one ApisCP server to another in two stages separated by 24 hours. DNS records are updated, the source account suspended, and the account owner notified once the final stage completes. Server-to-server transfers are also the recommended path to change [MariaDB](MySQL.md) or [PostgreSQL](PostgreSQL.md) major versions.

```bash
apnscp_php /usr/local/apnscp/bin/scripts/transfersite.php -s newserver.mydomain.com mydomain.com
```

## See also

- [Backups](Backups.md)
- [CLI helpers](CLI.md)
