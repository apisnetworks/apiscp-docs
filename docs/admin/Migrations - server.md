---
title: Server transfers
---

ApisCP provides an automated migration system to assist you in moving accounts from system to system and platform to platform. There are a few prerequisites to confirm before migrating:

- ✅ You have root (administrative) access on both servers
- ✅ Public key authentication is configured from the source server to `root` on the destination server
- ✅ Both source + destination run ApisCP
- ✅ Source can reach the destination panel over HTTPS (2083/tcp)
- ✅ Source + destination server have DNS configured (*optional*)

As long as the account fits this checklist, you're golden! To initiate migration, issue the following command:

```bash
apnscp_php /usr/local/apnscp/bin/scripts/transfersite.php -s <newserver> <domain>
```

Where `<newserver>` is the destination server, a fully-qualified domain isn't necessary, and `<domain>` is the domain name, site identifier (siteXX), or invoice grouping to migrate. Multiple targets may be listed. `--all` migrates all active (non-suspended) sites. For example, if a server has 3 accounts run by Ted with the billing grouping "tedsite" via `billing`,`invoice`/`billing`,`parent_invoice` in its service definition, then the following will kickoff 3 migrations in serial for Ted's sites to the server with the hostname `newsvr.mydomain.com`:

```bash
apnscp_php /usr/local/apnscp/bin/scripts/transfersite.php -s newsvr.mydomain.com tedsite
```

The destination server is recorded in `/home/virtual/siteXX/info/.server.migration`, thus `-s` is only necessary on the first run. Remaining examples are run from `/usr/local/apnscp`.

::: tip Source and destination access
Commands, including site creation, run on the destination over SSH as root. Files are copied with rsync over SSH. API calls use a per-site API key created on the destination, which is deleted once migration completes. When `-s` is a hostname, the destination's panel SSL certificate must validate for that hostname.
:::

## Migration stages

As long as DNS is configured for the site and the target server has the same DNS provider configured, then migration will be fully automated with an initial stage to prep files and give a 24 hour window to [preview the domain](https://kb.apiscp.com/dns/previewing-your-domain/). Migration stage is tracked in DNS (see [Migration internals](#migration-internals)).

| Stage | Name           | Actions                                                                                                                                                        |
| ----- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | Initial sync   | Create account on destination; copy users, databases, domains, files, mail, DNS, SSL; lower TTL; schedule stage 1 via `atd` in 24 hours. Crons are not copied. |
| 1     | Final sync     | Resync all components including crons; change A/AAAA and SPF records to the new IP; remove migration key; suspend source; notify                                |
| 2     | Completed      | No-op; the site is considered migrated                                                                                                                         |

![Server transfer lifecycle](./images/server-transfer-lifecycle.svg)

If DNS isn't configured for a site (`dns`,`provider`=`null`), then stage cannot be inferred and must be provided with `--stage`.

```bash
apnscp_php bin/scripts/transfersite.php --stage=0 -s newsvr.mydomain.com tedsite
# 24 hours later...
apnscp_php bin/scripts/transfersite.php --stage=1 tedsite
```

To skip creation as a site, for example if an intermediate stage fails, then `--no-create` can be specified to skip creation on when stage is 0.

## Migration components

ApisCP migrates sites by component. Available components may be enumerated using, `--components`. Components run in the following order:

- users
- passwords
- sql_databases
- sql_users
- sql_schema
- addon_domains
- subdomains
- multiphp
- email_domains
- mailing_lists
- files
- mailboxes
- crons
- vmount
- http_custom_config
- dns
- ssl
- letsencrypt_ssl

*sql_databases*, *sql_users*, and *sql_schema* accept the database type (`mysql` or `pgsql`) and dispatch to *mysql_users*, *pgsql_users*, *mysql_schema*, and *pgsql_schema*. *update_stage* updates stage records in DNS and is run at the end of each stage.

*files* synchronizes `/home`, `/var/www`, `/usr/local`, `/etc/localtime`, `/etc/usertemplate`, `/etc/logrotate.d`, `/etc/maildroprc` and, if enabled, `/var/lib/majordomo`, `/etc/mail/spamassassin/local.cf`, and `/etc/vsftpd` within the account. Files are copied with `rsync --delete`, preserving ACLs, hardlinks, and numeric ownership remapped to the destination's user IDs.

Some components accept arguments, such as *files* in which case typical ApisCP syntax applies. Component arguments are delimited by a comma:

```bash
apnscp_php bin/scripts/transfersite.php --do=files,'[/var/www]' mydomain.com
```

Reruns file migration on /var/www for mydomain.com. Upon completion the stage won't be updated.

Multiple stages can be run by specifying `--do` multiple times.

```bash
apnscp_php bin/scripts/transfersite.php --do=addon_domains --do=subdomains mydomain.com
```

## Overriding configuration

Site configuration can be overridden during stage 0 (account creation). This is useful for example if you are changing VPS providers, while retaining the respective provider's DNS service. `-c` is used to specify site parameters as is commonly repeated in [cPanel imports](Migrations%20-%20cPanel.md) or [site creation](Plans.md#adddomain). `-o`/`--override` is a deprecated alias of `-c`.

```bash
apnscp_php bin/scripts/transfersite.php -c='dns,provider=linode' -c='dns,key=abcdef1234567890' mydomain.com
```

On the source server, mydomain.com may continue to use [DigitalOcean](dns/Digitalocean.md) as its DNS provider while the on the target server mydomain.com will use [Linode](dns/Linode.md). Once mydomain.com completes its initial stage (stage 0), be sure to update the nameservers for mydomain.com.

Sites with a dedicated IP address (`ipinfo`,`namebased`=0) are assigned a new dedicated IP on creation. The source IP is released at the end of stage 1.

## Keyring values

[Keyring values](Authentication.md#keyring) are sensitive parameters on a server that are decoded internally when necessary. Keyring values (*dns*,*key* service parameter or any value prefixed with "keyring:") are transferred as-is. These values may not be decoded without the correct secret set on target server. To proceed with migration, one of three options exists:

1. Set the [same secret](Authentication.md#transferring-keyrings) on destination server.
2. Omit the value by overriding, e.g. `-c dns,key=None`
3. Reset it to the destination server default by specifying `DEFAULT` as the service value, e.g. `-c dns,key=DEFAULT`. This only works for default-nullable values. `AddDomain --help` annotates these values with an asterisk (\*).

## Notifications

Upon completion of stage 1, the account's contact address (`siteinfo`,`email`) receives a "Migration Completed" email with the migration log attached. The message is rendered from `resources/views/email/migration/completed.blade.php` and may be overridden following [view override](Customizing.md#view-overrides) rules.

Failures and unhandled exceptions are emailed to *[migration]* => *status_email* (default: `apnscp@${HOSTNAME}`), which is also BCC'd on completion notices.

```bash
cpcmd scope:set cp.config migration status_email migrations@mydomain.com
```

`-t`/`--template=FILE` opens a ticket with the contents of *FILE* once stage 0 completes when a CRM is configured. `%{DESTINATION_SERVER}`, `%{DESTINATION_SERVER_SHORT}`, `%{SOURCE_SERVER}`, `%{SOURCE_SERVER_SHORT}`, and `%{DESTINATION_IP}` are substituted in the template.

## Skipping suspension

An account after migration completes is automatically suspended on the source side. In normal operation, this poses no significant complications as DNS TTL is reduced to the provider's minimum during stage one migration.

`--no-suspend` disables suspension following a successful migration.

## Migration internals

ApisCP uses DNS + atd to manage migration stages. A TXT record named `__acct_migration` with the timestamp of the last stage in *YYYYMMDDHH* format is created on the **source** server. This is used internally by ApisCP to track migration. ApisCP creates an API client on both the **target** and **source** servers. A 24 hour delay is in place between migration stages to allow DNS to [propagate](https://kb.apiscp.com/dns/dns-work/) and sufficiently prep, including [preview](https://kb.apiscp.com/dns/previewing-your-domain/), for a final migration. This delay can be bypassed by specifying `-f`/`--force`. All resolvers obey TTL, so don't force a migration until the minimum TTL time has elapsed! `--force` also permits migrating a suspended account.

Migration TTLs are adjusted on the **target** server to the DNS provider's minimum TTL (`cpcmd dns:min-ttl`). If you are changing DNS providers during migration, this will allow you to make nameserver changes without affecting your site. On its initial migration (stage 0), ApisCP copies all DNS records verbatim to the **target** (records are cloned wholesale when the zone's DNS UUID differs). At the end of the second migration stage (stage 1), all A/AAAA records and SPF entries that match your old hosting IP address are updated to your new IP address. All other records *are not* altered. Additionally, `__acct_migration` is removed from the **source** DNS server and account put into a suspended state. When both **source** and **target** share the same nameserver, only TTL is reflected at the end of stage 0 and IP address changed at the end of stage 1. At the end of stage 1, TTL is reset to the default TTL setting.

::: tip
Setting records, TTL adjustments on the target machine allows you to proactively update nameservers before a migration finalizes if you are unable to modify DNS records on the source machine. The initial records during stage 1 will reflect the *source* server while stage 2 records reflect the *target* server.
:::

### Further reading

- [Migrating to another server](https://kb.apiscp.com/platform/migrating-another-server/) (kb.apiscp.com)
- [CLI helpers](CLI.md)
