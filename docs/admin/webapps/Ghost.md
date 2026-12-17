# Ghost

::: tip
Part of the Web Apps family, Ghost supports many familiar components shared by all other apps. See [WebApps.md](../WebApps.md) for preliminary information that covers the *update process*.
:::

::: tip
Part of the Passenger subfamily, Ghost supports many familiar components with a few other Passenger-based apps. See [Passenger.md](Passenger.md) for additional information.
:::

## Requirements

- MySQL and ssh services enabled on the account
- At least 768 MB memory and 500 MB free storage
- Installation on the root of a domain or subdomain, not a subdirectory

Ghost is installed with [ghost-cli-lite](https://github.com/msaladna/ghost-cli-lite), a fork of ghost-cli that operates without sudo. Node is selected from the Ghost release being installed (e.g. Ghost 6 uses Node 22) and installed via nvm for the app owner. When an update crosses a Node requirement, the new Node version is installed and assigned to the app root before upgrading. Releases 5.21 through 5.24.0, which required MySQL 8, are skipped.

Ghost runs under Passenger. Restart it with `ghost:restart` or **Restart App** in **Web** > **Web Apps**:

```bash
cpcmd -d domain.com ghost:restart blog.domain.com
```

## Major version upgrades

Upgrades across major versions run the ghost-cli migration assistant. If it fails, the app is marked failed and the upgrade must be completed manually from the *application root*:

```bash
# Application root is the parent of the public/ document root
cd /path/to/approot
NODE_ENV=production nvm exec ghost update --local -f
```

## Recovering stalled update

Ghost may fail abruptly during an update, which ApisCP will try to recover. In the event it cannot recover and the version remains on the last upgrade version, perform a manual revert to the last version. This can be done by the following steps from the *application root* for Ghost:

- Rollback `active-version` in `.ghost-cli` to the previous known good version.

- Remove the symlink `current/` whose referent is the bad version.

- Remove the referent from `versions/`.

- Relink the `current/` to the previous good version.

    ```bash
    # within /var/www/html-ghost, the app root when Ghost is installed under /var/www/html
    rm -f current
    # remove the bad version, 3.30.2
    rm -rf versions/3.30.2
    # if 3.30.2 is bad and 3.30.1 was the last good update...
    ln -s versions/3.30.1 current
    ```

An update will retry again correctly moving from 3.30.1 to 3.30.2.