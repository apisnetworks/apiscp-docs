# Nextcloud

::: tip
Part of the Web Apps family, Nextcloud supports many familiar components shared by all other apps. See [WebApps.md](../WebApps.md) for preliminary information that covers the *update process*.
:::

## Requirements

- MySQL enabled on the account
- PHP 7.2+ served by [PHP-FPM](../PHP-FPM.md)
- At least 512 MB memory

Nextcloud is downloaded from download.nextcloud.com then configured with `occ maintenance:install`. An admin password is generated unless supplied via the *password* install option. Data may be stored outside the document root with the *datadir* install option. The directory is created if missing, otherwise it must be empty.

```bash
cpcmd -d domain.com nextcloud:install cloud.domain.com '' '[ssl:1,datadir:/home/myadmin/nextcloud-data]'
```

## Configuration

### trusted_domains

Index 1 of `trusted_domains` in `config/config.php` is managed by ApisCP and set to the hostname under which Nextcloud is installed. Global subdomains are written with a `.*` suffix. Additional domains may be added at any other index.

After moving Nextcloud to a new hostname in **Web** > **Web Apps** or by relinking the document root, update this entry by reconfiguring *migrate* against the new hostname:

```bash
cpcmd -d domain.com nextcloud:reconfigure newdomain.com '' migrate newdomain.com
```

### occ

`occ` must be run as the owner of `config/config.php` from the Nextcloud document root, which is also its application root.

```bash
cd /path/to/docroot
php occ status
```

## utf8mb4 support

Nextcloud databases are always created with the *utf8mb4* character set (*utf8mb4_general_ci*), which permits 4-byte characters such as emoji at a storage cost of up to 4 bytes per character versus 3 bytes for *utf8*. No additional configuration is necessary.

`innodb_file_per_table` follows the Bootstrapper setting `mysqld_per_account_innodb`, which defaults to the value of `data_center_mode`. It is disabled by default as per-file tables restricted by kernel quotas may - in rare instances - result in [unpredictable crashes](../MySQL.md#cyclic-innodb-crash). Enabling it attributes InnoDB storage to each account's quota:

```bash
cpcmd scope:set cp.bootstrapper mysqld_per_account_innodb true
upcp -sb mysql/install
```
