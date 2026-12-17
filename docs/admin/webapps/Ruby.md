# Ruby apps

## Lazy-loading rbenv

Since v3.1.44 it is possible to initialize rbenv helper code on first-run thus improving shell load times. Set `LAZY_LOAD_RUBY=1`  in `~/.bashrc`. A first-time invocation of `ruby`, `gem`, or `rbenv` will initialize rbenv code, shimming the path as needed.

Lazy-loading may be made the server-wide default by setting `rbenv_lazy_load` in Bootstrapper. Users may still opt out with `LAZY_LOAD_RUBY=0`.

```bash
cpcmd scope:set cp.bootstrapper rbenv_lazy_load true
upcp -sb software/rbenv
```

## Selecting Ruby versions

It is strongly recommended to select a Ruby version other than system default.

Example: to change Ruby versions

```bash
# List stable releases
rbenv install -l
rbenv install 3.3.6
# Switch to 3.3.6 locally, writes .ruby-version
rbenv local 3.3.6
# Set 3.3.6 as the default interpreter
rbenv global 3.3.6
```

rbenv is installed in `/usr/local/share/ruby/rbenv`. Gems are installed per user beneath `~/.rbenv-usergems/VERSION`. Release definitions are refreshed monthly by `/etc/cron.monthly/update_rbenv_rubies` when `rbenv_automatic_update` is enabled.

## API

The `ruby` module manages Ruby versions for an account. Versions are installed per user and assigned to a directory by writing `.ruby-version`.

```bash
# List installable versions
cpcmd -d domain.com ruby:get-available
# Install a version, a major or minor version resolves to its latest release
cpcmd -d domain.com ruby:install 3.3
# Installed versions
cpcmd -d domain.com ruby:list
# Assign version to /var/www/app via .ruby-version
cpcmd -d domain.com ruby:make-default 3.3 /var/www/app
# Run a command within the scope of a version and directory
cpcmd -d domain.com ruby:do 3.3 /var/www/app 'bundle install'
```

"lts" may be used in place of a version with `ruby:install`, `ruby:make-default`, and `ruby:do`.
