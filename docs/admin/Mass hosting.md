# Mass hosting

Notes on mass hosting, servers in excess of 500+ sites.

## Enabling data center mode

Data center mode opens up a few additional features in ApisCP intended for mass hosting and multi-server ([cp-proxy](Panel%20proxy.md)) environments:

- Remote database access (`allow_remote_db`, which sets `mysql_remote_connections` and `pgsql_remote_connections`). Firewall ports are opened, PostgreSQL binds to all interfaces, and the corresponding fail2ban jails are enabled. Each may be toggled individually.
- Postfix `mydomain` is set to the server hostname for SMTP banner identification.
- Postfix address verification and postscreen caches should be shared across servers in memcache. Set `postfix_memcache_server` (`ip:port`, `[ipv6]:port`, or a socket path); Bootstrapper emits a non-fatal notice when data center mode is enabled without it.

```bash
# Enable data center mode
cpcmd scope:set cp.bootstrapper data_center_mode true
upcp -b
```

## Raising inotify watchers

Each site may run its own crond process when *crontab*,*permit=1* via Dev > Task Scheduler. Each crond service attaches an inotify watcher to each spool file in /var/spool/cron to detect changes and reload crond accordingly.

The kernel sets a default of 128, which if hit will generate spurious "Too many open files" messages (syserr EMFILE). This can be confirmed by trying to start any service: `systemctl restart atd`.

ApisCP raises this limit to 256 in `/etc/sysctl.d/apnscp.conf`, but may need to be higher depending on needs.

`sysctl -w fs.inotify.max_user_instances=512`

Persist the change through Bootstrapper by adding `sysctl_custom_config` to `/root/apnscp-vars-runtime.yml`, then run `upcp -sb system/sysctl`:

```yaml
sysctl_custom_config:
  fs.inotify.max_user_instances: 512
```

Alternatively create a file in /etc/sysctl.d, e.g.

`echo "fs.inotify.max_user_instances=512" > /etc/sysctl.d/Zinotify.conf`

Any file lexicographically greater than "apnscp.conf" will override these settings.

## Table definition cache/prepared statements

Prepared statements may fail with errno 1615: "*Prepared statement needs to be re-prepared*". This occurs when a significant number of tables exist in the data dictionary.

From the command-line, run

```bash
mysql
SET GLOBAL table_definition_cache=16384;
```

If the error resolves, this is due to the [table definition](https://mariadb.com/kb/en/server-system-variables/#table_definition_cache) limit of 4096, set by Bootstrapper, being reached. Changes may be made permanent through Bootstrapper using `mysql_custom_config` (see [Customizing](Customizing.md#mysql)), then run `upcp -sb mysql/install`:

```yaml
mysql_custom_config:
  table_definition_cache: 16384
```

Alternatively add `table_definition_cache=16384` under the **[mysqld]** section in `/etc/my.cnf.d/server.cnf` or any file lexicographically higher than "apnscp.cnf".

## fail2ban extended startup

Hosting more sites creates more opportunity for indiscriminate attacks. [Rampart](../FIREWALL.md) continuously blocks threats, logging to fail2ban to replay its activity if the server were to reboot. "recidive" is a long-term ban list for repeat offenders that accumulates significant entries over its 10 day duration, sometimes up to 10,000 while other short-term ban lists may have a few dozen entries at a time. Whenever fail2ban starts (or restarts), this ban list is recreated from entries in `/var/log/fail2ban.log` that can create additional resource contention between CPU/disk that amplifies a thundering herd problem among other services, including per-site PHP-FPM pools that can number in the several hundreds.

fail2ban can be configured to tail `/var/log/fail2ban.log` on startup, that is to say instead of replaying the entire log just monitor for new entries. Instead of parsing 100k+ lines only new lines are parsed that can reduce the cumulative burden on startup. All other jails already tail their logs by default (`f2b_use_tail: true`); recidive is the exception (`f2b_recidive_tail: false`). Individual log sources may be overridden, e.g. `f2b_sshd_tail`, `f2b_postfix_tail`, `f2b_dovecot_tail`.

Existing bans in the database will still be applied on startup, but these bans are replayed with less rigor that may create omissions in the "recidive" ban list.

```bash
cpcmd scope:set cp.bootstrapper f2b_recidive_tail true
upcp -sb fail2ban/configure-jails
```