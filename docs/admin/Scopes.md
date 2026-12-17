# Scopes

Scopes are configuration-specific entry points to ApisCP. They may tie into [config.ini](https://gitlab.com/apisnetworks/apnscp/blob/master/config/config.ini), [Bootstrapper](https://github.com/apisnetworks/apnscp-playbooks), or system configuration. A configuration scope abstracts a more complex operation that could be achieved with blood, sweat, tears, trial, and a bit of error.

## Listing scopes

A list of available scopes can be gathered with `cpcmd scope:list`. An optional glob-style filter narrows results, e.g. `cpcmd scope:list 'mail.*'`. All scopes correspond to a concrete implementation in [`Opcenter\Admin\Settings`](https://gitlab.com/apisnetworks/apnscp/tree/master/lib/Opcenter/Admin/Settings).

`scope:get` retrieves the scope's configured value.

`scope:info` displays the configured value, default value, accepted settings, and description for the scope.

`scope:l` and `scope:i` are shorthand for `scope:list` and `scope:info` respectively. A mistyped Scope name suggests the closest match:

```bash
cpcmd scope:get mail.spam-filtr
# Scope `mail.spam-filtr' does not exist. Did you mean `mail.spam-filter'?
```

[Scopes-list.md](Scopes-list.md) contains a master list of all Scopes available to the platform.

## Setting scopes

`scope:set` reconfigures a scope and initiates any reconfiguration tasks associated with reassignment. Before altering a system value, check scopes first as manual changes will be overwritten with `upcp -b` (run Bootstrapper). A scope is idempotent; if its current value matches the input, settings are not rewritten nor are any associated tasks processed.

Some Scopes accept multiple arguments:

```bash
# Set a config.ini value: SECTION OPTION VALUE
cpcmd scope:set cp.config auth suspended_login true
# Set a Bootstrapper variable: NAME VALUE
cpcmd scope:set cp.bootstrapper panel_headless true
# Relay a test message through the "high" Argos backend
cpcmd scope:set argos.test "Hello world" high
```

Scopes that alter platform configuration dispatch a Bootstrapper task to the job runner ("Bootstrapper task running in background"). `upcp -w` blocks until Bootstrapper completes. `cp.bootstrapper` only records a change in /root/apnscp-vars-runtime.yml; run `upcp -sb` to apply it. `cp.config` writes overrides to config/custom/config.ini and restarts the panel one minute later. Setting a `cp.config` value to `null` removes the override.

::: tip
`apnscp.*` is accepted as a legacy prefix for `cp.*` Scopes, e.g. `apnscp.debug` resolves to `cp.debug`.
:::

### Deprecated scopes

The following Scopes forward to their replacement and may be removed in a future release.

| Deprecated           | Replacement                |
| -------------------- | -------------------------- |
| apache.php-multi     | php.multi                  |
| apache.php-version   | php.version                |
| net.ssl              | ssl.request                |
| rampart.whitelist    | rampart.fail2ban-whitelist |
| system.kernel        | kernel.variant             |
| system.virus-scanner | virus-scanner.enabled      |

### Append-only scopes

A couple scopes are append-only, which are intended to permanently set features. The following table summarizes the scopes and manual undo operation.

| Scope                             | Undo                                                         |
| --------------------------------- | ------------------------------------------------------------ |
| rampart.fail2ban-whitelist        | `cpcmd scope:set rampart.fail2ban-whitelist IP remove`       |
| virus-scanner.signature-whitelist | Remove entry from /var/lib/clamav/custom-whitelist.ign2      |

::: tip
`rampart.fail2ban-whitelist` manages the `ignoreip` directive in /etc/fail2ban/jail.conf, which only exempts an IP from brute-force detection. `cpcmd rampart:whitelist IP` manages the Rampart global whitelist instead.
:::

## Adding new Scopes

Additional Scopes may be latched on at boot using the bootloader of ApisCP. Inside `config/custom`, create a file named `boot.php` if it does not exist already. We'll need to register two things, one an autoload path and second, the actual Scope association. `artisan make:scope SCOPE NAME` generates a skeleton under `config/custom/scopes/`.

```bash
cd /usr/local/apnscp
./artisan make:scope system hello-world
```

And in `config/custom/boot.php`:

```php
<?php
apnscpFunctionInterceptor::register(
	\Opcenter\Admin\Settings\System\HelloWorld::class,
	'config/custom/scopes/Opcenter/Admin/Settings/System/HelloWorld.php'
);
\Opcenter\Admin\Settings\Setting::register(\Opcenter\Admin\Settings\System\HelloWorld::class);
```

In the above, we're creating a class mapping for **system.hello-world** to config/custom/scopes/Opcenter/Admin/Settings/System/HelloWorld.php. Paths are relative to /usr/local/apnscp; `@custom/` may be used as shorthand for `config/custom/`. The Scope could just as easily be located in config/custom/scopes/system/hello-world.php.

::: tip
`scope:list` is cached. `make:scope` flushes this cache; Scopes registered by hand appear in `scope:list` after the next panel restart, but are immediately usable with `scope:get`, `scope:set`, and `scope:info`.
:::

Now edit the scope in config/custom/scopes/Opcenter/Admin/Settings/System/HelloWorld.php:

```php
<?php declare(strict_types=1);

	namespace Opcenter\Admin\Settings\System;

	use Opcenter\Admin\Settings\SettingsInterface;

	class HelloWorld implements SettingsInterface
	{
		public function set($val): bool
		{
			return error("Nothing to see here");
		}

		public function get()
		{
			return microtime(true);
		}

		public function getHelp(): string
		{
			return 'Dummy command example';
		}

		public function getValues()
		{
			return 'mixed';
		}

		public function getDefault()
		{
			return true;
		}

	}
```

Then run it!

![Scope interaction](./images/scope-interaction.png)

Or access it from within the panel, the choice is yours.