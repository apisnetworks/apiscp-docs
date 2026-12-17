---
title: Backups
---

ApisCP ships [Bacula](./backups/Bacula.md) as a supported backup add-in (`apnscp-bacula` RPM). Any other backup software may be used provided it preserves extended attributes and ACLs (see [Custom methods](#custom-methods)). ApisCP does not package or integrate any other backup client.

Bacula supports full, differential, and incremental backups. Relying solely on incremental and full backups requires replaying *all* preceding backups before a file may be restored. Differential allows skipping of incremental backups that exist in previous intervals prior to the *most recent* differential. On small servers this difference is negligible. On large servers consisting of millions of inodes, the effects are far more pronounced.

![Incremental vs Differential](./backups/images/backup-type-chart.svg)

## Built-in protections

The following safeguards are configured by [Bootstrapper](Bootstrapper.md) on every server. None replace an off-server backup.

| Protection            | Location                                         | Schedule                                  |
| --------------------- | ------------------------------------------------ | ----------------------------------------- |
| Database exports      | `~/mysql_backups`, `~/pgsql_backups` per account | Nightly check, per-database interval      |
| MySQL grants          | `/var/lib/mysql/mysql-grants*`                   | Daily, 5 rotations                        |
| Platform lookup tables | `/var/log/mailer_table*`                        | Daily, 5 rotations                        |
| /etc version control  | `/etc/.git` (etckeeper)                          | Daily and on package changes              |
| Web App snapshots     | Git repository in the Web App root               | On demand and before each Web App update  |

![Backup layers](./images/backup-layers.svg)

### Database exports

Database exports are per-database tasks. `/etc/cron.daily/10backup_dbs` runs `bin/scripts/backup_dbs.php` nightly, which exports each database whose interval has elapsed. Exports are written to `mysql_backups/` or `pgsql_backups/` in the account admin's home directory and count against the account's storage quota. An export is skipped if free quota is under 2% of the database size. Exports beyond the preservation count are removed. Failures are emailed to *[crm]* => *copy_admin*.

Tasks are managed by the user in **Databases** > **MySQL Backups** or **PostgreSQL Backups**, or by the admin with [cpcmd](CLI.md#cpcmd). Web Apps installed by ApisCP add a task automatically, as do [cPanel imports](Migrations%20-%20cPanel.md).

```bash
# Export mydb every 7 days as gzip, keeping 3 copies
cpcmd -d domain.com mysql:add-backup mydb gz 7 3
cpcmd -d domain.com mysql:list-backups
cpcmd -d domain.com mysql:edit-backup mydb zip 1 7
cpcmd -d domain.com mysql:delete-backup mydb
```

The same commands exist for PostgreSQL in the `pgsql` module. Valid compression types are `gz`, `bz`, `zip`, and `none`. Defaults for new tasks are set in *[database]*:

| Setting          | Default | Purpose                      |
| ---------------- | ------- | ---------------------------- |
| backup_span      | 5       | Days between exports         |
| backup_preserve  | 2       | Number of exports to keep    |
| backup_extension | zip     | Compression type             |

```bash
cpcmd scope:set cp.config database backup_preserve 5
```

### Platform metadata

logrotate dumps the `mysql` system schema to `/var/lib/mysql/mysql-grants` and the platform's site, user, group, domain, and email lookup tables to `/var/log/mailer_table` daily. Both are compressed and kept for 5 days. Paths are controlled by *grants_backup* and *mailer_backup* [Bootstrapper](Bootstrapper.md) variables.

### /etc version control

Bootstrapper installs [etckeeper](https://etckeeper.branchable.com/), which tracks `/etc` in a git repository. Changes are committed nightly by `/etc/cron.daily/etckeeper` and before/after each dnf transaction by the etckeeper-dnf plugin.

```bash
# Review recent changes
cd /etc && git log --stat -5
# Uncommitted changes since last commit
etckeeper vcs diff
# Restore a file from the previous commit
cd /etc && git checkout HEAD~1 -- postfix/main.cf
```

### Web App snapshots

Snapshots backed by [git](https://git-scm.com/) are available under **Web** > **Web Apps** > **Enable Snapshots**. A snapshot commits the Web App's files along with a dump of its database. Rolling back restores both and reapplies the [Fortification](Fortification.md) profile. When snapshots are enabled for a detected Web App, [Update Assurance](WebApps.md#update-assurance) is automatically enabled. Update Assurance serves as a pre-update backup and post-update confirmation hook that rolls back a failed update.

```bash
# Enable snapshots
cpcmd -d domain.com webapp:reconfigure domain.com '' git true
# Take a snapshot
cpcmd -d domain.com webapp:snapshot domain.com '' 'before plugin update'
# Roll back to the most recent snapshot
cpcmd -d domain.com webapp:rollback domain.com
```

## Client-level backups

Users may manually request a filesystem backup in **Files** > **File Manager**. Navigate to the account root, "/", then select **Download Directory**.

## Custom methods

Any backup software that supports storing files with extended attributes will work. Extended attributes encode ACL data that forms the backbone of [Fortification](Fortification.md).

When backing up a system the following locations are required:

| Location                   | Purpose                                   |
| -------------------------- | ----------------------------------------- |
| /home/virtual/site*/shadow | [Account data](Filesystem.md#shadow)   |
| /home/virtual/site*/info   | [Account metadata](Filesystem.md#info) |

Additional locations are recommended to quickly ameliorate crises:

| Location                     | Purpose                                  |
| ---------------------------- | ---------------------------------------- |
| /var/log/mailer_table*       | Site, user, and email lookup tables      |
| /var/lib/mysql/mysql-grants* | MySQL grants                             |
| /etc                         | System configuration (etckeeper history) |

PostgreSQL roles are not exported automatically. Dump them before backup with `pg_dumpall --globals-only` (run as `postgres`) if PostgreSQL is in use.

### Triggering database backups

Database exports run automatically every night as part of anacron tasks in `/etc/cron.daily`. anacron may export a database after a nightly backup has run, which would result in desynchronous database backups. To disable exports in anacron, use the *backups.automatic-database-exports* [Scope](Scopes.md). It would be the responsibility of the backup script to call `bin/scripts/backup_dbs.php` within `/usr/local/apnscp` to perform database exports.

```bash
# Disable nightly exports
cpcmd scope:set backups.automatic-database-exports false
# Run exports whose interval has elapsed
/usr/local/apnscp/bin/scripts/backup_dbs.php
# Export all scheduled databases regardless of interval
/usr/local/apnscp/bin/scripts/backup_dbs.php --force
```

`-k`/`--keep` skips removal of exports beyond the preservation count.

::: warning Direct file-level backups are dangerous!
You may be tempted to backup /var/lib/mysql and /var/lib/pgsql directly. These operations cannot guarantee atomicity, thus doing so runs the risk of corruption by backing up half-written records. Logical exports are the most comprehensive way to backup this data.

*A [topical question](https://stackoverflow.com/questions/56823591/mysql-innodb-differences-between-wal-double-write-buffer-log-buffer-redo-log) results in a deep dive of MySQL internals that does an excellent job diagramming its complex architecture, for the intrepid reader.*
:::
