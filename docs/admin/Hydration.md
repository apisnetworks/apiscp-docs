---
title: Image hydration
---

One of the most important aspects of ApisCP is that its [installation mechanism](https://gitlab.com/apisnetworks/apnscp/tree/master/resources/playbooks) doubles as a platform integrity check, meaning that you can run the install over ApisCP as many times as you want and only incorrect/missing configuration is altered. Tens of thousands of lines of Ansible YAML go into printing out an ApisCP platform.

But what we have now is an opportunity to perform a *complete install*, remove personally identifiable information generated at install time, then run the install again to fill in the gaps. This process is called **hydration**. A dehydrated (desiccated) image provides native protection against brute-force, but lacks the ability to login and manage sites until hydrated.

## Installation

Start with a vanilla install using the [customization tool](https://apiscp.com/#customize). Because we're building for a generalized install, remove the `whitelist_ip` directive that is autopopulated. The command below builds an image using CloudFlare for nameservers during install (`use_robust_dns`, default), no built-in DNS support, rspamd as the preferred [spam filter](https://hq.apiscp.com/filtering-spam-with-rspamd/) (default is SpamAssassin), PHP 8.4, and PostgreSQL 16. MariaDB uses the release default (`mariadb_version`, presently 11.4). See [INSTALL.md](../INSTALL.md) for supported versions.

```bash
curl https://raw.githubusercontent.com/apisnetworks/apnscp-bootstrapper/master/bootstrap.sh | bash -s - -s use_robust_dns='true' -s dns_default_provider='null' -s spamfilter='rspamd' -s system_php_version='8.4' -s pgsql_version='16'
```

![img](https://hq.apiscp.com/content/images/2019/11/Untitled.png)Off to the races!

Once the initial reboot happens, login to the server and view installation. Installation takes between 30 and 120 minutes depending upon machine performance. Anything north of 2 hours, be wary as it may indicate future poor performance from the machine.

```bash
tail -f /root/apnscp-bootstrapper.log
```

ApisCP will resume installation if interrupted by failure and update the panel code prior to reattempting. Failures are rare, but if you encounter one send an email to help@apiscp.com with the following information for assistance.

```bash
grep -m1 -B10 failed= /root/apnscp-bootstrapper.log
```

![img](https://hq.apiscp.com/content/images/2019/11/image.png)Installation is complete!

## Breaking the machine

Following installation, we need to scrub some information that will be later regenerated. This will momentarily break the panel, but too highlights the magic of Ansible. For brevity any path that doesn't begin explicitly with a "/" is assumed to be relative to the ApisCP install root, /usr/local/apnscp. *clean.sh* performs this task as well as [packaging](#packaging-it-up) the image.

```bash
env CLEAN=1 /usr/local/apnscp/build/clean.sh
```

clean.sh refuses to run without `CLEAN=1` and aborts if any site exists on the server. It accepts the following environment variables; unset variables are prompted for interactively.

| Variable             | Default                   | Purpose                                                                                     |
| -------------------- | ------------------------- | ------------------------------------------------------------------------------------------- |
| CLEAN                |                           | Must be set to 1 to proceed                                                                 |
| USE_MITOGEN          | prompt                    | 1 installs [Mitogen](https://networkgenomics.com/ansible/) and uses its strategy to accelerate hydration |
| USE_AUTOMATIC        | prompt                    | 1 enables bootstrapper-resume to hydrate on next boot                                        |
| MOTD                 | build/motd-sample         | Copied to /etc/motd. Set empty to skip                                                       |
| PLAYBOOK             | prebuilt-quickstart.yml   | Playbook run during hydration, an abridged Bootstrapper intended for images                  |
| APNSCP_APPLIANCE_DB  | appldb                    | Postfix maps that reference this database are removed                                       |

clean.sh first runs `yum update -y` and, on dnf platforms, disables the apnscp and apnscp-updates repositories (re-enabled by cloud-init on first boot). Among the components it removes or truncates:

*❌ must be removed, ⚠️ is discretionary.*

#### Key/license data

- ❌ storage/certificates/{data,accounts} - remove all traces within the Let's Encrypt storage directory
- ❌ config/license.pem - ApisCP license unique to the server. A trial license will be acquired on deployment
- ❌ /root/.composer, /root/.ansible - Composer and Ansible state
- ❌ /root/.ssh - authorized keys and host-specific SSH state
- ❌ /etc/ssl/certs/{pgsql,mysql}-server.pem - database server certificates

#### temporary files

- ❌ storage/tmp/, /tmp/* - hopefully /tmp goes without saying
- ❌ /.socket/btmp, /.socket/wtmp - previous login data. We'll just truncate the records using `truncate` rather than remove to avoid conflict with tmpfiles
- ❌ storage/logs/*, /var/log/* - previous logs. Files in /var/log are truncated; rotated logs are removed
- ❌ storage/constants.php - automatically generated on ApisCP boot
- ❌ storage/.installed, storage/run/{appendonly.aof,.ansible.lock,apnscp.sock} - install marker and runtime state
- ❌ /var/cache/{yum,dnf}, /var/cache/mod_pagespeed, ccache - package and build caches

#### credentials

- ❌ storage/opcenter/passwd - administrative credentials
- ❌ /root/.my.cnf - MySQL password
- ❌ /root/.pgpass - PostgreSQL password
- ❌ /etc/postfix/*.cf referencing the appliance database (e.g. mailboxes.cf) - Postfix credentials
- ❌ /etc/authlib/authpgsqlrc - courier-authlib credentials
- ❌ root password - deleted and locked (`passwd -d root; passwd -l root`)

#### platform-specific panel configuration

`config/custom/config.ini` is removed. If customizations are required to config.ini, then at the minimum these values must be removed:

- ⚠️ [auth] => secret, unless in multi-panel installs behind a proxy (see [cp-proxy](https://github.com/apisnetworks/cp-proxy)). In multi-panel installs this must be the same.
- ❌ [dns] => proxy_ip4, proxy_ip6, my_ip4, my_ip6 - NAT-specific IP settings
- ⚠️ [dns] => uuid, server-specific identifier used to identify which server a domain is presently on
- ⚠️ [dns] => provider_key, provider_default = DNS default provider, contains special authentication data. Likewise [mail] => provider_key, provider_default
- ⚠️ [dns] => recursive_ns - imported from /etc/resolv.conf at install, may leave if using
- ❌ [letsencrypt] => additional_certs, appends the server hostname

#### config/ files

- ❌ db.yaml, contains specific database credentials. This will be regenerated on install
- ❌ httpd-custom.conf, ApisCP configuration

#### server-specific IPs

- ❌ storage/opcenter/namebased_ip_addrs, storage/opcenter/namebased_ip6_addrs - namebased IP ranges for sites

#### previous installation records

- ❌ /root/.bash_history, /root/.viminfo, previously executed commands
- ❌ /root/apnscp-bootstrapper.log, install log
- ❌ /root/license.*, previous licenses - note the current license is installed in config/license.pem. If this file is removed a trial license will be acquired on boot.
- ❌ /root/Mail/* - local mail for root

#### monitoring

Argos and Monit packages are removed (`rpm -e argos monit`) along with /root/.monit* and /etc/monit.d/00-argos*. These will be regenerated on install, including the unique password for the relay user. The PostgreSQL `root` role is dropped as well.

A swap file at /swap, if present, is reinitialized.

## Packaging it up

clean.sh then arms the image to hydrate on next boot:

- `/root/resume_apnscp_setup.sh` is written. It runs `ansible-playbook` against PLAYBOOK (prebuilt-quickstart.yml) with `fast_forward_migrations=False`, logging to /root/apnscp-bootstrapper.log, and removes itself on success. The bootstrapper-resume service only fires when this file exists.
- When USE_AUTOMATIC=1, `bootstrapper-resume` is enabled so hydration begins on the next boot. Otherwise start it manually with `systemctl start bootstrapper-resume`.
- When /etc/cloud/cloud.cfg.d exists, a [cloud-init](#using-cloud-init) script is written to `/etc/cloud/cloud.cfg.d/99-apnscp.cfg`.

At this point it's also a good time to edit `/root/apnscp-vars-runtime.yml` to add any personalization (such as email address) to pass on. Let's configure it for the expectation that the admin email for every install will be matt@apisnetworks.com and that every machine will be access from 1 IP, 1.2.3.4, so let's allow it to bypass protection from Rampart,

```bash
cat <<EOF > /root/apnscp-vars-runtime.yml
apnscp_admin_email: matt@apisnetworks.com
whitelist_ip: 1.2.3.4
EOF
```

> For a list of all possible settings, check out `cpcmd -o yaml scope:get cp.bootstrapper`. Specify a role to learn more about role-specific settings, e.g. `cpcmd -o yaml scope:get cp.bootstrapper mail/rspamd`.

Power off the machine and snapshot it.

## Fin!

That's it! On first boot ApisCP will scrub any changes to the platform, as well as process any code updates, before running the installer once again. The root password was deleted and locked by clean.sh, so set a new password for root or install a key through your provider's cloud-init metadata,

```bash
passwd root
# enter new password
```

Better yet, disallow password-based logins and permit only public key authentication once everything is installed:

```bash
cpcmd scope:set system.sshd-pubkey-only true
```

Make sure you have a key generated for root otherwise you won't be able to login!

A prebuilt image on a fresh machine reduced installation time to a modest **8 minutes**, not bad! Mitogen (`USE_MITOGEN=1`) shortens this further.

## Using cloud-init
[cloud-init](https://cloud-init.io/) is a utility for customizing cloud instances triggered on first boot. An ApisCP script can be added to `/etc/cloud/cloud.cfg.d/` to arm ApisCP with a trial license, re-enable ApisCP repositories, and update installation. This ensures that once an image is brought online, it's immediately protected. clean.sh generates a similar script automatically.

```yaml
#cloud-config
# ApisCP provisioning script

runcmd:
  - /bin/sh -c '[[ ! -f "/usr/local/apnscp/config/license.pem" ]] && curl -f -A "apnscp bootstrapper" -o "/usr/local/apnscp/config/license.pem" "https://bootstrap.apnscp.com"'
  - /bin/sh -c '[[ -f /usr/bin/dnf ]] && dnf config-manager --set-enabled apnscp apnscp-updates'
  - [systemctl, start, bootstrapper-resume]
package_upgrade: true
```

# See also

- [Customizing ApisCP](Customizing.md)
- [How to setup SSH keys](https://www.liquidweb.com/kb/using-ssh-keys/) (Liquid Web)
