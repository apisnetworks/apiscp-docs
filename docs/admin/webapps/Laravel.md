# Laravel

::: tip
Part of the Web Apps family, Laravel supports many familiar components shared by all other apps. See [WebApps.md](../WebApps.md) for preliminary information that covers the *update process*.
:::

## Installation

Laravel requires MySQL and PHP 7+. The installed release is capped by the PHP version of the account; when a newer release is requested, the newest compatible release is installed instead:

| PHP version | Maximum Laravel |
| ----------- | --------------- |
| < 7.1.3     | 5.5             |
| < 8.0       | 8               |
| < 8.2       | 10              |
| < 8.3       | 12              |
| 8.3+        | latest          |

Laravel is installed via Composer as *laravel/laravel* then the document root is remapped to `public/` beneath the application root. Lumen is detected and updated as *laravel/lumen-framework*.

## Updates

Updates set the *laravel/framework* constraint in *composer.json*, run `composer update --no-plugins -a -W`, then `artisan migrate` and, on Laravel 9+, `artisan vendor:publish --tag=laravel-assets`. Following an update, the constraint is rewritten to honor the [version lock](../WebApps.md#setting-version-limits). Laravel defaults to a *minor* version lock.

## Troubleshooting

### Linking storage directory

`artisan storage:link` prior to Laravel 7 ([laravel/framework #32430](https://github.com/laravel/framework/pull/32430)) creates an absolute symbolic link, which cannot be properly traversed by Apache. 7+ includes a new flag, `--relative` to convert this link to a relative symlink. Both approaches are valid on Laravel 7+:

```bash
./artisan storage:link --relative
```

 Or convert absolute to relative:

```bash
LN="$(readlink public/storage)"
rm -f public/storage
ln -rs "$LN" public/storage
```

::: details Temporary variable
`ln` will create a symbolic link within a symbolic link when written as a one-liner, i.e. `ln -rsf "$(readlink public/storage)" public/storage` as it resolves the target, `public/storage/` then attempts to create a symlink within there named after the referent basename.

First unlinking the symlink allows for a symlink to be created named after the target.

Interestingly, if the target were a file, then `-f` (force overwrite) would behave as expected.
:::