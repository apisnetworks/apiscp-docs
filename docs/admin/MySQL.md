# MySQL

[MariaDB](https://mariadb.org), a drop-in MySQL replacement developed by the original author of MySQL is used instead of MySQL. This decision was motivated strongly by greater stability in the product over Oracle MySQL.  MariaDB is implied when referring to MySQL throughout this documentation. 

MySQL version is determined at installation time via `mariadb_version` (default: 11.4) and recorded in `/root/apnscp-vars-runtime.yml`. Changing minor versions on a production server is ill-advised, instead consider migrating to another ApisCP platform using the [migration tool](Migrations%20-%20server.md). For example schema differences between 10.4 and 10.3 make a downgrade impossible ("user" is a view in 10.4 and table in 10.3). Officially, MariaDB [does not support](https://mariadb.com/kb/en/downgrading-between-major-versions-of-mariadb/) downgrading. Patch releases (11.4.1 => 11.4.2) are supported and deployed automatically without issue; `mariadb-upgrade` runs automatically after each package update.

MariaDB 11.0 removed the legacy `mysql*` command names. Bootstrapper links `mysql`, `mysqldump`, `mysqladmin`, and similar commands to their `mariadb-*` equivalents for compatibility.

## Configuration

Server configuration is written to `/etc/my.cnf.d/apnscp.cnf` by the *mysql/install* Bootstrapper role. Use `mysql_custom_config` to override directives (see [Customizing.md](Customizing.md#mysql)). The error log is `/var/lib/mysql/mysqld.log`, linked to `/var/log/mysqld.log`.

| Setting                        | Default            | Purpose                                                              |
| ------------------------------ | ------------------ | -------------------------------------------------------------------- |
| `mysql.connection-limit` Scope | 151                | Server-wide `max_connections`                                        |
| `mysql.big-selects` Scope      | false              | When false, `max_join_size` caps queries examining over 5M records   |
| `mysql.listening-ips` Scope    |                    | Bind MySQL to specific addresses                                     |
| `mysql.remote-access` Scope    | `data_center_mode` | Permit remote connections                                            |
| `mysqld_per_account_innodb`    | `data_center_mode` | Enable `innodb_file_per_table`, attributing InnoDB storage to quotas |

Per-user connections are limited by *[mysql]* => *concurrency_limit*, which inherits *[database]* => *concurrency_limit* (20) when empty.

```bash
cpcmd scope:set mysql.connection-limit 300
cpcmd scope:set cp.config mysql concurrency_limit 30
```

## Namespacing
All accounts are prefixed with a database namespace. In service metadata, this value is *mysql*,*dbaseprefix*. A prefix must end with an underscore ("_"). If not supplied, it will be automatically generated from the primary domain on the account. 

A prefix can be adjusted a couple ways. First, if *[auth]* => *allow_database_change* is enabled ([Tuneables.md](Tuneables.md)), then Site Administrators may change it under **Account** > **Settings**. If this value is disabled, then the Appliance Administrator may change the prefix either in **Nexus** or from the command-line using [EditDomain](Plans.md#editdomain).

```bash
# Change the prefix to "foo_"
EditDomain -c mysql,dbaseprefix=foo_ bar.com
```

When a prefix is changed, all authentication details must be updated to reference the new prefix. These **are not updated** on prefix change.

## Enabling remote connections

`data_center_mode` is a [Bootstrapper](Bootstrapper.md) setting that opens remote access to MySQL. Once opened, MySQL is protected by [Rampart](../FIREWALL.md). `data_center_mode` opens up remote MySQL access in addition to a slew of other features. If you'd like to just open MySQL, use the **mysql.remote-access** [Scope](Scopes.md), which reconfigures MySQL, the firewall, and fail2ban.

## io_uring
**New in 3.2.49**

Beginning in MariaDB 10.6, asynchronous IO can be dispatched directly to the kernel as zero-copy DMA addressing to reduce syscall/context switching in userland. This feature is automatically enabled on EL10+ distributions. 

It may be disabled by disabling `has_io_uring` feature.

```bash
cpcmd scope:set cp.bootstrapper has_io_uring false
upcp -sb mysql/install
```

## Backups

Databases may be scheduled for backup per site using `mysql:add-backup` or **Databases** > **MySQL Backups**. Defaults are taken from *[database]*: *backup_span* (every 5 days), *backup_preserve* (2 copies), and *backup_extension* (zip). Backups are written nightly by `/etc/cron.daily/10backup_dbs` to `~/mysql_backups/` of the Site Administrator. Set `manual_database_backups` in Bootstrapper to remove this cron job when backups are handled elsewhere.

```bash
# Back up mydb every day, keep 7 copies, compressed with gzip
cpcmd -d domain.com mysql:add-backup mydb gz 1 7
```

## Troubleshooting

### Depopulating databases

**New in 3.2.6**

Both MySQL and PostgreSQL have a double throw safety switch built into [service metadata](../GLOSSARY.md#metadata). To remove databases and access rights, both *enabled* and *dbaseprefix* must be disabled/nulled respectively.

```bash
EditDomain -c mysql,enabled=0 -c mysql,dbaseprefix=None -D domain.com
```

In the above, MySQL is disabled and all databases/grants removed from an account. To temporarily disable database creation without removing these grants, specify `mysql,enabled=0` without nulling *dbaseprefix*.

### Cyclic InnoDB crash

#### Background
* **Impact:** Severe
* **Affects:** All known versions when `mysqld_per_account_innodb` is enabled (default when `data_center_mode` is enabled)

In certain situations, when an account has a disk quota present and the account runs over 
quota, MySQL can first crash, then on autorepair continue to crash due to quota restrictions.

Sample from /var/log/mysqld.log:

```

7f51e07fd700 InnoDB: Error: Write to file ./somedb/sometable.ibd failed at offset 180224.
InnoDB: 16384 bytes should have been written, only 0 were written.
InnoDB: Operating system error number 122.
InnoDB: Check that your OS and file system support files of this size.
InnoDB: Check also that the disk is not full or a disk quota exceeded.
InnoDB: Error number 122 means 'Disk quota exceeded'.
InnoDB: Some operating system error numbers are described at
InnoDB: http://dev.mysql.com/doc/refman/5.6/en/operating-system-error-codes.html
2017-08-02 06:12:06 7f51e07fd700  InnoDB: Operating system error number 122 in a file operation.
InnoDB: Error number 122 means 'Disk quota exceeded'.
InnoDB: Some operating system error numbers are described at
InnoDB: http://dev.mysql.com/doc/refman/5.6/en/operating-system-error-codes.html
170802  6:12:06 [ERROR] InnoDB: File ./somedb/sometable.ibd: 'os_file_write_func' returned OS error 222. Cannot continue operation
170802 06:12:06 mysqld_safe Number of processes running now: 0
170802 06:12:06 mysqld_safe mysqld restarted
```

#### Solution
Remove the disk quota from the account temporarily to allow MySQL to repair the tables. Once the table has been repaired, disk quotas can be reapplied to the account. 

1. Resolve which account the database is under.
    ```bash
    stat -c "%G %n" `readlink /var/lib/mysql/somedb`
    # admin34 /home/virtual/site34/shadow/var/lib/mysql/somedb
    ```
2. Remove quota from the group
    ```bash
    setquota -g admin34 0 0 0 0 -a
    ```
3. Verify MySQL has started up:
    ```bash
    tail -f /var/log/mysqld.log
    .. 
    # YYMMDD  6:15:05 [Note] Plugin 'FEEDBACK' is disabled.
    # YYMMDD  6:15:05 [Note] Server socket created on IP: '::'.
    # YYMMDD  6:15:05 [Note] /usr/sbin/mysqld: ready for connections.
    # Version: '10.0.31-MariaDB'  socket: '/.socket/mysql/mysql.sock'  port: 3306  MariaDB Server
    ```
4. Re-enable disk quota on the account or increase it:
    ```bash
    EditDomain -c diskquota,quota=20000 -c diskquota,unit=MB site34 
    ```

### Cyclic crash on query

An alternative form can occur during query with little indication of which account is triggering the crash. In these situations, (1) look for all databases that contain the table and (2) perform the non-destructive `SELECT` query against it.

```
/usr/sbin/mysqld(_ZN7handler18ha_index_next_sameEPhPKhj+0x285)[0x561898860025]
/usr/sbin/mysqld(_ZN7handler21multi_range_read_nextEPPv+0xb2)[0x561898764ee2]
...
/usr/sbin/mysqld(_Z11mysql_parseP3THDPcjP12Parser_statebb+0x245)[0x56189863ce55]
/usr/sbin/mysqld(_Z16dispatch_command19enum_server_commandP3THDPcjbb+0x1a33)[0x56189863f843]
/usr/sbin/mysqld(_Z10do_commandP3THD+0x107)[0x561898641737]
...

Trying to get some variables.
Some pointers may be invalid and cause the dump to abort.
Query (0x7f7928010710): SELECT post_modified_gmt FROM wp_posts WHERE post_status = 'publish' AND post_type IN ('post', 'page', 'attachment') ORDER BY post_modified_gmt DESC LIMIT 1
```

In the above, the look for a table named "wp_posts.ibd" or "wp_posts.MYI" (*NB: WordPress uses InnoDB, so the extension is .ibd*) then apply the query. When MariaDB disconnects, it's the culprit.

```bash
find -L /var/lib/mysql -mindepth 2 -type f -iregex '.*/wp_posts\.\(ibd\|myd\)' | cut -d/ -f5 | sed -e 's!@00!\\x!g' | xargs -0 echo -e | while read db ; do
	echo $db
	echo "SELECT post_modified_gmt FROM wp_posts WHERE post_status = 'publish' AND post_type IN ('post', 'page', 'attachment') ORDER BY post_modified_gmt DESC LIMIT 1" | mysql $db || break
done
```

Table is corrupted. Restore from backup located within the user's home directory beneath `mysql_backups/`. `mysql:repair-database` may also be attempted against the affected database. When only InnoDB data files survive, `mysql:recover-innodb-from-disk` imports `.ibd` files from a directory into an existing database with matching table definitions (requires `innodb_file_per_table`).


### Row size too large

#### Background
Importing a database backup from an older MySQL version (before 2017) may throw an exception of the form,

```
ERROR 1118 (42000) at line 2289: Row size too large (> 8126). Changing some columns to TEXT or BLOB may help. In current row format, BLOB prefix of 0 bytes is stored inline.
```

This typically is caused by poor database design. Dynamic rows with a multitude of columns can create significant [performance impairment](https://www.percona.com/blog/2009/09/28/how-number-of-columns-affects-performance/) that is better addressed through proper normalization, which in turn allows for deduplication of data and higher cardinality.

An example of such poor design is as follows,

```
CREATE TABLE `wp_bwg_theme` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `thumb_margin` int(4) NOT NULL,
  `thumb_padding` int(4) NOT NULL,
  `thumb_border_radius` varchar(32) NOT NULL,
  `thumb_border_width` int(4) NOT NULL,
  `thumb_border_style` varchar(16) NOT NULL,
  `thumb_border_color` varchar(8) NOT NULL,
  `thumb_bg_color` varchar(8) NOT NULL,
  `thumbs_bg_color` varchar(8) NOT NULL,
  `thumb_bg_transparent` int(4) NOT NULL,
  `thumb_box_shadow` varchar(32) NOT NULL,
  `thumb_transparent` int(4) NOT NULL,
  `thumb_align` varchar(8) NOT NULL,
  `thumb_hover_effect` varchar(128) NOT NULL,
  `thumb_hover_effect_value` varchar(128) NOT NULL,
  `thumb_transition` tinyint(1) NOT NULL,
  `thumb_title_font_color` varchar(8) NOT NULL,
  `thumb_title_font_style` varchar(16) NOT NULL,
  `thumb_title_pos` varchar(8) NOT NULL,
...
150 more columns
...
  `carousel_rl_btn_width` int(4) NOT NULL,
  `carousel_close_rl_btn_hover_color` varchar(8) NOT NULL,
  `carousel_rl_btn_style` varchar(16) NOT NULL,
  `carousel_mergin_bottom` varchar(8) NOT NULL,
  `carousel_font_family` varchar(8) NOT NULL,
  `carousel_feature_border_width` int(4) NOT NULL,
  `carousel_feature_border_style` varchar(8) NOT NULL,
  `carousel_feature_border_color` varchar(8) NOT NULL,
  `carousel_caption_background_color` varchar(8) NOT NULL,
  `carousel_caption_bottom` int(4) NOT NULL,
  `carousel_caption_p_mergin` int(4) NOT NULL,
  `carousel_caption_p_pedding` int(4) NOT NULL,
  `carousel_caption_p_font_weight` varchar(8) NOT NULL,
  `carousel_caption_p_font_size` int(4) NOT NULL,
  `carousel_caption_p_color` varchar(8) NOT NULL,
  `carousel_title_opacity` int(4) NOT NULL,
  `carousel_title_border_radius` varchar(8) NOT NULL,
  `default_theme` tinyint(1) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8;
/*!40101 SET character_set_client = @saved_cs_client */;
```
*Beyond storing things that could be represented numerically as non-numeric strings*, what if we want to add a new attribute such as the carousel's z-index or transform/skew property? Add a new column just for this specific purpose? It's a lot of wasted space and a lot of data to fetch for a simple query.

#### Solution
Avoid using such software. Would you live in a house that has failed its safety inspection? Seeing architecture like this hints there are deeper problems with the code because such design is easily avoidable with proper planning. As code grows so too does its complexity and with that complexity come new opportunities for vulnerabilities to exist.

##### See also

- [Troubleshooting Row Size Too Large Errors with InnoDB](https://mariadb.com/kb/en/troubleshooting-row-size-too-large-errors-with-innodb/) (mariadb.com)

