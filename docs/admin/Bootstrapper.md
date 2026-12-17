# Bootstrapper

Bootstrapper forms the platform management backbone of ApisCP. It's powered by [Ansible](https://ansible.com) instead of messy shell scripts prone to [maladies](https://mywiki.wooledge.org/BashPitfalls). Ansible is a declarative platform management software that encourages structured programming. Best of all, its operations are always idempotent when implemented correctly!

Idempotence is a quality that no matter how many times an operation is applied, the resultant won't change beyond its initial application. For example, if I have a light switch that should be ON and it is OFF, then I flip it ON through an ACTION; this completes the task. Revisiting the task while the light switch is ON will result in NO ACTION as the initial outcome - LIGHT SWITCH ON - has been completed. If I turn the switch OFF, however, then redo the task it will have changed from OFF to ON through the ACTION that is physically toggling its switch. If an ACTION is necessary to effect an outcome and an action *alters* the state, we can model it as:

```
LIGHT SWITCH OFF -> -> LIGHT SWITCH ON
LIGHT SWITCH ON -> -> LIGHT SWITCH ON
```

We're interested in only performing the ACTION when necessary and reporting whenever such an ACTION is performed. NO ACTION? No problem!

Bootstrapper provides platform consistency checks as well as installation tasks using the same process. Consistency checks simply reapply installation to a platform to reconcile any configuration drifts that may occur during normal operation. Once ApisCP is present on a server, there is never a reason to uninstall/reinstall the platform as Bootstrapper will correct any configuration drifts that render a platform inoperable.

## Usage

Bootstrapper may be invoked from a functional install using [upcp](../UPGRADING.md).

```bash
upcp -sb
```

A repeated invocation will apply the same tasks only reporting items that have changed since last invocation. 

![apnscp-update-system](./images/apnscp-update-system.png)

Alternatively, the long form may be used as well which reports all checks not just changes.

```bash
cd /usr/local/apnscp/resources/playbooks
ansible-playbook bootstrap.yml
```

::: tip
upcp -sb skips panel updates (-s) and invokes Bootstrapper (-b). This is the quickest way to run parts of Bootstrapper. [Scopes](Scopes.md) provide guided entrypoints into Bootstrapper. If a Scope exists to manage a server, then use that first. See [Scopes index](Scopes-list.md) for a list of all available Scopes. 
:::

Components of Bootstrapper may be provided as additional arguments. For example, to scrub Postfix configuration as well as rspamd and SpamAssassin,

```bash
upcp -sb mail/configure-postfix mail/rspamd mail/spamassassin
```

[bootstrap.yml](https://gitlab.com/apisnetworks/apnscp/-/blob/master/resources/playbooks/bootstrap.yml) provides a list of all available Bootstrapper stages. `upcp -l` lists them from the command-line.

Runtime variables may be passed to Bootstrapper with `--var`, which may be repeated. These apply to the current run only and are not saved.

```bash
upcp -sb --var force=true apnscp/install-extensions
```

Only one Bootstrapper instance may run at a time. `upcp -w` waits for a running instance, including one dispatched by a [Scope](Scopes.md), to finish. Output from `upcp -b` is logged to `/usr/local/apnscp/storage/logs/bootstrapper.log`.

### Output callbacks

`upcp` uses the bundled *actionable* callback, which reports only tasks that have changed. Running `ansible-playbook` directly uses the *yaml* callback configured in resources/playbooks/ansible.cfg. Override either with ANSIBLE_STDOUT_CALLBACK: `env ANSIBLE_STDOUT_CALLBACK=actionable ansible-playbook bootstrap.yml`. Passing `-v`, `-vv`, or `-vvv` to `upcp` switches to the *default*, *debug*, or *dense* callback respectively. Callbacks are provided in [Ansible's documentation](https://docs.ansible.com/ansible/latest/plugins/callback.html). For example, the "profile_roles" callback may be used to evaluate role performance.

## Configuration

[Scopes](Scopes.md) are the preferred method of managing system administration, which provide additional checks beyond modifying a variable to ensure ApisCP will be in a consistent state after Bootstrapper completes. Bootstrapper may also be modified manually by hand or through the *cp.bootstrapper* Scope.

```bash
# Get all configuration, defaults merged with overrides
cpcmd scope:get cp.bootstrapper
# Get a single variable
cpcmd scope:get cp.bootstrapper panel_headless
# Get a list of default configuration + changed variables for a tag
env YAML_INLINE=4 cpcmd scope:get cp.bootstrapper mail/rspamd
```

::: tip
`YAML_INLINE` controls folding characteristics of cpcmd. To ease readability, increase the nested depth from the default 2 to a larger value.
:::

To make changes to a particular variable, for example to put the panel into headless mode which disables panel access, an excellent mode for security.

```bash
cpcmd scope:set cp.bootstrapper panel_headless true
upcp -sb
```

::: tip
Using a Scope is much faster. `cpcmd scope:set cp.headless true` is the equivalent command, which runs a reduced set of commands in the background.
:::

## Advanced configuration
Bootstrapper allows passing off variables to determine how a set of tasks (called "roles") will respond. The primary usage is with installing [PHP](PHP-FPM.md) modules, which allows the platform to step through resolving, compilation, and installation in a coherent, fail-safe process.

```bash
cd /usr/local/apnscp/resources/playbooks
ansible-playbook --tags=php/install-extensions --extra-vars 'pecl_extensions="igbinary"' bootstrap.yml
# Alternatively, more complex
ansible-playbook --tags=php/install-extensions --extra-vars 'pecl_extensions=["mailparse","https://github.com/php-memcached-dev/php-memcached.git","https://pecl.php.net/get/inotify-2.0.0.tgz"]' bootstrap.yml
```

## Injecting hooks
ApisCP provides a few hooks during bootstrapping. Each hook is an empty role under `resources/playbooks/roles/custom/`. Place tasks in `roles/custom/HOOK/tasks/main.yml`; these files are not part of the distribution and are left in place by updates, including `upcp --reset`.

| Hook                     | Playbook        | Runs                                                              |
| ------------------------ | --------------- | ----------------------------------------------------------------- |
| `custom/preflight`       | bootstrap.yml   | before running any play                                           |
| `custom/bootstrapped`    | bootstrap.yml   | after admin account is created, before filesystem template populated |
| `custom/validate-account`| bootstrap.yml   | before validating a mock account with AddDomain                   |
| `custom/installed`       | bootstrap.yml   | panel installed                                                   |
| `custom/preaddin`, `custom/postaddin` | addin.yml | before/after an addin under `resources/playbooks/addins/` runs |
| `custom/premigrate`, `custom/postmigrate` | migrator.yml | before/after platform migrations (`upcp -m` or automatic on update) |

```yaml
# resources/playbooks/roles/custom/installed/tasks/main.yml
- name: Install additional packages
  dnf:
    name: [htop, ncdu]
    state: present
```

## Migrating changes
Bootstrapper merges variables in order of precedence: `/root/apnscp-vars-runtime.yml` (written by `cp.bootstrapper`), `/root/apnscp-vars.yml` (installation-time settings), then role and playbook defaults in `resources/playbooks/`. Copying `/root/apnscp-vars-runtime.yml` and `/root/apnscp-vars.yml` to a new server will provide identical server configuration. A lookover is recommended as node-specific configuration may be copied over in the process.

![Configuration layers](./images/configuration-layers.svg)

## See also
- [Ansible for DevOps](https://www.ansiblefordevops.com/) - excellent book on understanding Ansible
- [Ansible documentation](https://docs.ansible.com/)
- [r/ansible](https://reddit.com/r/ansible) - community help
