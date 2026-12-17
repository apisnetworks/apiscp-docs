# Go apps

## Selecting Go versions

goenv is used to manage multiple Go versions. To install a new Go version,

```bash
# Show available versions
goenv install -l
# Install v1.23.4
goenv install 1.23.4
# Set global version, this must be done once
goenv global 1.23.4
```

goenv is installed in `/usr/local/share/go/goenv` and is enabled with any-version support (`anyversion_go`, which follows `passenger_enabled`). Its release list is refreshed monthly by `/etc/cron.monthly/update_goenv_releases` when `goenv_automatic_update` is enabled.

## API

The `go` module manages Go versions for an account. Versions are installed per user and assigned to a directory by writing `.go-version`.

```bash
# List installable versions
cpcmd -d domain.com go:get-available
# Install a version, a major or minor version resolves to its latest release
cpcmd -d domain.com go:install 1.23
# Installed versions
cpcmd -d domain.com go:list
# Assign version to /var/www/app via .go-version
cpcmd -d domain.com go:make-default 1.23 /var/www/app
# Run a command within the scope of a version and directory
cpcmd -d domain.com go:do 1.23 /var/www/app 'go build'
```
