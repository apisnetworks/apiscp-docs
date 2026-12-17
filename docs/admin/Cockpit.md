---
title: Cockpit
---
**New in 3.2.46**

[Cockpit](https://cockpit-project.org/) is a standalone UI to facilitate system management on any Linux distro. ApisCP includes Cockpit integration on RHEL 8+ derivatives (AlmaLinux, Rocky Linux).

![Cockpit dashboard](./images/cockpit.png)

## Enabling Cockpit

[TOTP](../SECURITY.md#totp) is mandatory for this feature; **Cockpit** appears in the admin menu only once TOTP is configured for the admin under **Account** > **Settings** > **Security**. Cockpit is toggled with the `cockpit.enabled` [Scope](Scopes.md) and SSO with `cockpit.sso-enabled`. Each runs the *software/cockpit* Bootstrapper role.

```bash
# Login/password is root/<ROOT PASSWORD>
cpcmd scope:set cockpit.enabled true

# Enable SSO
cpcmd scope:set cockpit.sso-enabled true
```

`cockpit.enabled` accepts three states: *true* installs and manages Cockpit, *false* removes the Cockpit packages, and *null* (default) leaves an existing Cockpit installation unmanaged. SSO requires Cockpit to be enabled first.

## Technical details

Cockpit does not listen on a network port. `cockpit.socket` is overridden to listen on `/run/cockpit.sock`, accessible to the ApisCP system user, and is served through the panel under `/apps/cockpit` (Cockpit *UrlRoot* `/apps/cockpit/admin`). Cockpit's own configuration in `/etc/cockpit/cockpit.conf` is managed by Bootstrapper.

Login when SSO is disabled utilizes the password for user `root`.

When SSO is enabled, a local user named `cockpit-user` is created in the *wheel* group with a locked password. The panel authenticates to Cockpit with an X.509 client certificate (`/usr/local/apnscp/storage/cockpit.pem`) issued by a local SSSD CA, which SSSD maps to this user. `cockpit-user` may elevate from "limited access mode" to administrative access without a password through `/etc/sudoers.d/cockpit`. Disabling SSO removes the user, its sudo rule, and SSSD.

SSO user may be overridden by changing `cockpit_sso_user` within `cp.bootstrapper` Scope, then running `software/cockpit` role.

```bash
cpcmd scope:set cp.bootstrapper cockpit_sso_user somenewuser
upcp -sb software/cockpit
```
