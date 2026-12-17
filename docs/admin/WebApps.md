# Web Apps

ApisCP ships with native support for a variety of Web Apps. Module names are parenthesized.

- BookStack (bookstack)
- [Discourse](webapps/Discourse.md) (discourse)
- Drupal (drupal)
- Flarum (flarum)
- [Ghost](webapps/Ghost.md) (ghost)
- Invoice Ninja (invoiceninja)
- Joomla! (joomla)
- [Laravel](webapps/Laravel.md) (laravel)
- Magento (magento)
- Matomo (matomo)
- [Nextcloud](webapps/Nextcloud.md) (nextcloud)
- Vanilla Forums (vanilla)
- [WordPress](webapps/WordPress.md) (wordpress)
- Ad hoc (webapp)

Additional web apps are available as [third-party contributions](webapps/Custom.md). An "ad hoc" web app provides easy integration with the Web App facility for unsupported software.

## Requirements

Each app checks its prerequisites at install time. An app whose PHP requirement is not met by the account's PHP version is hidden from **Web** > **Web Apps**. Apps that run through [Passenger](webapps/Passenger.md) (Discourse, Ghost) may only be installed on the root of a domain or subdomain, not a subdirectory.

| App           | Database   | Requirements                                                                                     | Default version lock |
| ------------- | ---------- | ------------------------------------------------------------------------------------------------ | -------------------- |
| BookStack     | MySQL      | PHP 8.0.2+. Composer-based, inherits Laravel installer                                           | major                |
| Discourse     | PostgreSQL | *[ssh]* => *user_daemons*, 1.5 GB memory, 2 GB storage, *cgroup*,*proclimit* ≥ 100, crontab, Redis 6.2+ for v3 | minor                |
| Drupal        | MySQL      | Drupal 7.33+                                                                                     | major                |
| Flarum        | MySQL      | PHP 7.3+                                                                                         | major                |
| Ghost         | MySQL      | ssh service, 768 MB memory, 500 MB storage                                                       | major                |
| Invoice Ninja | MySQL      | PHP-FPM, PHP 8.1+, v5.5.13+, crontab                                                             | major                |
| Joomla!       | MySQL      | PHP 7.2.4+ (Joomla! 4), PHP 8.1+ (Joomla! 5)                                                     | major                |
| Laravel       | MySQL      | PHP 7+. Version capped by PHP version, e.g. PHP 8.2 installs at most Laravel 12                  | minor                |
| Magento       | MySQL      | SSL, *intl* extension, Magento Connect key (2.x). Disabled by default                            | major                |
| Matomo        | MySQL      | PHP 7+                                                                                           | minor                |
| Nextcloud     | MySQL      | PHP-FPM, PHP 7.2+, 512 MB memory                                                                 | minor                |
| Vanilla       | MySQL      | PHP 7+                                                                                           | major                |
| WordPress     | MySQL      |                                                                                                  | none                 |

Memory and storage requirements are evaluated against the account's [resource limits](Resource%20enforcement.md).

### Disabling apps

Apps may be removed from the platform by listing them in *[webapps]* => *blacklist* ([config.ini](Tuneables.md)), a comma-delimited list. Magento is blacklisted by default. Blacklisted apps are hidden from the panel and skipped during automatic updates.

```bash
# Disable Magento and Joomla!
cpcmd scope:set cp.config webapps blacklist magento,joomla
```

## Installing

Web apps may be installed via **Web** > **Web Apps** within the panel. All web apps support unassisted updates with two caveats: Joomla! core updates must be finalized by logging into the Joomla! administrator portal and Magento is disabled by default. Updates run nightly during regular maintenance windows (see [Updates](#updates)). Maintenance windows can be changed by altering the system timezone, `cpcmd scope:set system.timezone` as well as the [anacron](https://linux.die.net/man/8/anacron) window, `cron.start-range` (default: *3-22*), provide a calibration window for nightly tasks.

Web apps may also be installed from the command-line. The third argument is a hash of install options:

```bash
# Install WordPress on blog.domain.com with SSL and snapshots, owned by secondary user "bob"
cpcmd -d domain.com wordpress:install blog.domain.com '' '[ssl:1,git:1,user:bob]'
```

| Option     | Default            | Purpose                                                                          |
| ---------- | ------------------ | -------------------------------------------------------------------------------- |
| version    | latest             | Version to install                                                               |
| ssl        | false              | Add hostname to the Let's Encrypt certificate, force HTTPS, use https:// URLs    |
| git        | false              | Enable snapshots ([Update Assurance](#update-assurance))                         |
| verlock    | app default        | Version lock: *none*, *minor*, or *major*                                        |
| autoupdate | true               | Enroll in automatic updates                                                      |
| fortify    | app default        | Initial [Fortification](Fortification.md) mode                                   |
| user       | Site Administrator | Owner of the app files                                                           |
| email      | account email      | Admin email for the app                                                          |
| empty      | false              | Remove existing contents of the document root before installing                  |
| keep       | false              | Do not remove files when installation fails                                      |
| notify     | true               | Send installation notice to *email*                                              |

## Permissions

Web app files are owned by the Site Administrator (or the user named via the *user* install option) while PHP executes as a separate, unprivileged system user (*apache*,*webuser*). [Fortification](Fortification.md) grants this web user write access to the minimum set of paths necessary for the app to operate. Permissions are discussed in detail in [Audit.md](Audit.md) and [Fortification.md](Fortification.md).

## Detection

All apps installed via **Web** > **Web Apps** are enrolled into ApisCP's automatic update facility unless disenrolled via **Web Apps** "enable auto-updates" option. Enrollment information is preserved as well when an account migrates from one ApisCP platform to another.

A site migrated over from a non-ApisCP platform or installed manually is detected and enrolled automatically by a monthly scan (`/etc/cron.monthly/locate_webapps`). A scan may be run immediately using `admin:locate-webapps`. `admin:prune-webapps` removes enrollment records for apps that no longer exist.

```bash
cpcmd admin:locate-webapps '[site:mydomain.com]'
INFO    : Searching on `site49' (mydomain.com)
INFO    : Searching docroot `/var/www/html' (mydomain.com) for webapps
INFO    : Detected `wordpress' under `/var/www/html'
----------------------------------------
MESSAGE SUMMARY
Reporter level: OK
----------------------------------------
Array
(
    [/var/www/html] => wordpress
)
```

## Updates

Core updates are checked every night. Packages are checked every Wednesday and Sunday night as defined by `cron.start-range` [Scope](Scopes.md) and consistent with all Web Apps. All non-suspended sites are checked for updates. *A core update triggers asset updates before the core update is applied.* A core update calls `XXX:update-all()`. A package update calls `XXX:update-plugins()` or `XXX:update-themes()` depending upon type.

Updates are dispatched by `/etc/cron.daily/update_apps`, which runs `admin:update-webapps` nightly for core updates and again with `'[core:0,assets:1]'` on Wednesday and Sunday for plugins and themes. Apps with auto-updates disabled or marked [failed](#failures), suspended sites, and blacklisted apps are skipped.

A batch update can be processed immediately with `admin:update-webapps`. The following options may be combined:

| Option | Purpose                                                    |
| ------ | ---------------------------------------------------------- |
| site   | Limit to a site, any site identifier (domain, siteXX)      |
| type   | Limit to an app type, e.g. *wordpress*                     |
| core   | Process core updates (default: true)                       |
| assets | Process plugin/theme updates (default: false)              |
| limit  | Stop after *n* apps have been queued                       |

```bash
cpcmd admin:update-webapps '[site:mydomain.com]'
# INFO    : ℹ️ site49 batch: new upgrade task - mydomain.com (wordpress)  3.9.1 -> 5.1
# ----------------------------------------
# MESSAGE SUMMARY
# Reporter level: OK
# ----------------------------------------
# INFO    : ✅ Upgrading mydomain.com, wordpress - 3.9.1 -> 5.1
```

While the actual upgrade path may look more like the following,

| ⭐ ✅ mydomain.com | Wordpress | 4.0    | 4.0.25 |
| -------------- | --------- | ------ | ------ |
| ⭐ ✅ mydomain.com | Wordpress | 4.0.25 | 4.1.25 |
| ⭐ ✅ mydomain.com | Wordpress | 4.1.25 | 4.2.22 |

### Update Assurance
Jobs marked by ⭐ are vetted by Update Assurance, a secondary validation system which creates a snapshot and logs key metrics: HTTP status and content length, prior to applying an update. After an update is processed, HTTP status and content length are re-evaluated for abberations. A non-2XX status code or content length that exceeds *[webapps]* => *[assurance_drift](Tuneables.md)* will force an automated rollback.

Update Assurance requires active participation by the site, which may be enabled by enabling snapshots at install time or at any time under **Web** > **Web Apps** > *Select Site* > **Actions** > **Enable Snapshots**. Snapshots may be enabled programatically by specifying `'[git:1]'` at install time or reconfiguring *git* afterward.

```bash
# Enable UA + SSL at install time
cpcmd -d domain.com wordpress:install domain.com '' '[ssl:1,git:1]'
# Enable UA on an existing install
cpcmd -d domain.com wordpress:reconfigure domain.com '' git true
```

Snapshots may also be created and restored manually. Rolling back without a commit restores the most recent snapshot then reapplies Fortification.

```bash
cpcmd -d domain.com wordpress:snapshot domain.com '' 'before theme change'
cpcmd -d domain.com wordpress:rollback domain.com ''
```

### Update algorithm

Updates work in batches adhering to the following rules:

1. Update to the largest **patch** release of current [MAJOR.MINOR](https://semver.org/) release.
2. Increment **minor** release by the smallest increment.
3. Repeat steps 1-2 until **minor** is at maximal version.
4. Increment **major** release by the smallest increment.
5. Repeat steps 3-4 until software is current.

If at any time an update fails, the Web App will left at this version. Moving incrementally with updates ensures that maximum compatibility is taken into account with older software thus achieving the highest success rate in updates. In the event of failure, better odds of failing on a higher version upgrade rather than lower ensure better security until the cause can be resolved.

![Web Apps update strategy](./webapps/images/webapps-update-strategy.png)

### Setting version limits

Updates can be controlled to limit the maximal version of an upgrade. To do so,

* **Web** > **Web Apps** > *Select app*
* Under Options, **Update version Lock**
  * "None" process all updates
    * ✅ 5.0.1 -> 5.0.19
    * ✅ 5.0.1 -> 5.1.0
    * ✅ 5.0.1 -> 6.0.0
  * "Major" process all updates up to the major version
    * ✅ 5.0.1 -> 5.0.19
    * ✅ 5.0.1 -> 5.1.0
    * ❌ 5.0.1 -> 6.0.0
  * "Minor" process all updates to the minor version
    * ✅ 5.0.1 -> 5.0.19
    * ❌5.0.1 -> 5.1.0
    * ❌5.0.1 -> 6.0.0
  * Version lock is honored by themes/plugins as well

Version lock may also be set from the command-line. Each app ships with its own default, listed in [Requirements](#requirements).

```bash
cpcmd -d domain.com wordpress:reconfigure domain.com '' verlock major
cpcmd -d domain.com wordpress:get-reconfigurable domain.com '' verlock
```

::: tip Composer-based apps
Laravel writes the version lock into *composer.json* as a constraint on *laravel/framework*: *none* is `*`, *minor* is `X.Y.*`, and *major* is `^X.Y`.
:::

### Failures

Failure during a core update marks an app installed as **failed**. **Failures will not be retried** without intervention. An email will be dispatched informing the user a failure has occurred. If *[crm] => copy_admin* is set, then a copy of this failure will be sent to the named admin.

| ❌ my.bad.site                                                | Wordpress | 3.4.2 | 3.8.28 |
| ------------------------------------------------------------ | --------- | ----- | ------ |
| **ERROR:**  Wordpress_Module::theme_status: failed to get theme status: Error:  WP-CLI needs WordPress 3.7 or later to work properly. The version  currently installed is 3.4.2. Try running `wp core download --force`. |           |       |        |
| **ERROR:** Wordpress_Module::update_all: failed to update all components |           |       |        |

**To reset a failure**, login to ApisCP as the user, then navigate to **Web** > **Web Apps** > *Select dropdown* > **Reset Failed** or as admin use `admin:reset-webapp-failure()`.

`admin:list-failed-webapps` provides a list of all web apps that have failed. A digest of this list is emailed to the Appliance Administrator monthly by `/etc/cron.monthly/webapp_monthly_digest`.

`admin:reset-webapp-failure(array $constraints = [])` where `$constraints` is of the conjunctive set of the following parameters: `[site: <anything>, version: <operator> <version>, type: <type>]`.  For example, to reset only apps belonging to debug.com or reset all failures for WordPress > 4.0, use the following commands:

```bash
cpcmd admin:reset-webapp-failure '[site:debug.com]'
cpcmd admin:reset-webapp-failure '[version:"> 4.0", type:wordpress]'
```

::: tip
When working with the version parameter, spacing is significant between the operator and version.
:::

```bash
cpcmd admin:reset-webapp-failure '[type:ghost]'
# ----------------------------------------
# MESSAGE SUMMARY
# Reporter level: OK
# ----------------------------------------
# INFO: Reset failed status on `hq.apiscp.com/'
# 1
```

Resetting failed will attempt another update during nightly updates. A web app may be updated immediately by select **Update** under <u>App Meta</u> from the Web App view in ApisCP.

### Reports

Update reports are sent to the email associated with the account. If *[crm] => copy_admin* is also set in [config.ini](Tuneables.md), then a report is sent to this address as well.

Notification policy is controlled by *[webapps]* => *notify_update*: *always* (default), *fail* to notify only on failure, or *none*. Site Administrators may override this policy under **Account** > **Settings** > **Apps** > **Web Apps**.

```bash
cpcmd scope:set cp.config webapps notify_update fail
```

### Composer memory

Composer dependency resolution, used by Laravel, Nextcloud, and similar apps, can exhaust an account's memory limit. Setting *[webapps]* => *composer_volatile* to *true* temporarily lifts the account's memory limit while Composer runs from the backend.

### Debugging

Debugging is available in two places, first if *[core] => bug_report* is enabled, any unhandled exceptions/errors will be sent to that address (see [DEBUGGING.md](../DEBUGGING.md)).

Second, the API command may be issued manually with debugging mode enabled to generate additional output.

To reapply a failed Laravel core update on app.domain.com with additional diagnostics:

```bash
env DEBUG=1 cpcmd -d domain.com laravel:update-all app.domain.com
```

Debug mode affects apps as follows:

- WordPress: WP-CLI runs with `--debug`
- Composer-based apps (BookStack, Drupal 8+, Flarum, Invoice Ninja, Laravel, Nextcloud, Vanilla): Composer runs with `-vvv`
- PHP CLI tasks run with `display_errors=on`
- Vanilla: application *Debug* setting is enabled during updates
- Ghost: debug output is suppressed during updates as it overflows ghost-cli's output buffer

## Reconfiguration

Settings applied in **Web** > **Web Apps** are exposed through `reconfigure`, `reconfigurables`, and `get-reconfigurable` in each app module. All apps support *user*, *http10*, *ssl*, *verlock*, *autoupdate*, *git*, *affixed*, and *fortify*. Apps add their own transient settings, for example *migrate*, *duplicate*, *debug*, *language*, and *maintenance* (WordPress), *migrate* (Nextcloud), or *restart* (Passenger apps such as Discourse).

```bash
# List settings for a WordPress install
cpcmd -d domain.com wordpress:reconfigurables domain.com ''
# Disable automatic updates
cpcmd -d domain.com wordpress:reconfigure domain.com '' autoupdate false
# Apply several at once
cpcmd -d domain.com wordpress:reconfigure domain.com '' '[ssl:true,verlock:minor]'
```

## Screenshots
ApisCP ships with a chromium driver for screenshot acquisition of all hosted websites. Screenshots are automatically enabled when `has_low_memory` is disabled in Bootstrapper or `has_screenshots` is enabled. `cp.screenshots` is a [Scope](Scopes.md) wrapper for this setting.

```bash
cpcmd scope:set cp.screenshots true
# Wait until Bootstrapper finishes reconfiguring server ...
cpcmd web:inventory-capture
```

chromium runs when screenshot updates are required. Setting a large TTL in *[screenshots]* => *ttl* allows these screenshots to remain cached for long periods of time until `web:inventory-capture()` is run.

## Ad hoc apps

Ad hoc types are defined by a manifest called `.webapp.yml` within the document root for the site. Manifests may be created using the API command `webapp:manifest-create($hostname, $path)` or **Manifest** action in **Web** > **Web Apps**, which copies the file `resources/storehouse/webapp-adhoc.yml` to its designated app root.

Manifests may define additional [Fortification](Fortification.md) roles as well as augment paths. After editing a Manifest, it must be resigned using `webapp:manifest-sign($hostname, $path)` or **Manifest** > **Sign Manifest** in **Web** > **Web Apps**.

```yaml
# optional base webapp to extend from
# e.g. "wordpress" would give it all WordPress module features
base:
# optional depth count which the approot resides relative to docroot
# a value of 0 means the docroot and approot are the same directory
depth: 0
# database configuration, used for snapshots
database:
  # "mysql" or "pgsql"
  type: mysql
  # database user
  user:
  # user password - can leave blank
  password:
  # database name
  db:
  # database host
  host: localhost
  # optional prefix attached to tables
  prefix:
fortification:
  # Fortification profiles, called via webapp:fortify($hostname, $path, $type)
  max:
    - file1
    - dir/subdir/
  min:
    - file1
    - file2
    - dir/
# Populated by Web > Web Apps > Sign Manifest or webapp:sign()
signature:
# Set by manifest on sign
manifest_version:
```

If `base` is set, `webapp:*` methods, which is a general utility module, will use the specified API module, e.g. `webapp:db-config($domain)` would call `wordpress:db-config($domain)` even though the Web App may not be a WordPress application. Setting `base` is most helpful when stacking Fortification profiles.
