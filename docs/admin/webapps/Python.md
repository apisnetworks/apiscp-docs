# Python apps

## Selecting Python versions

Change your Python version using pyenv.

Example: to install Python versions

```bash
# List available versions
pyenv install -l
pyenv install 3.12.8
# Switch to 3.12.8 locally, writes .python-version
pyenv local 3.12.8
# Set 3.12.8 as the default interpreter for future logins
pyenv global 3.12.8
```

pyenv is installed in `/usr/local/share/python/pyenv` with the pyenv-virtualenv plugin and is enabled with any-version support (`anyversion_python`, which follows `passenger_enabled`). Available releases are refreshed monthly by `/etc/cron.monthly/update_pyenv_pythons` when `pyenv_automatic_update` is enabled. Additional pip configuration may be supplied server-wide via `pyenv_additional_pip_config`.

## API

The `python` module manages Python versions for an account. Versions are installed per user and assigned to a directory by writing `.python-version`.

```bash
# List installable versions
cpcmd -d domain.com python:get-available
# Install a version, a major or minor version resolves to its latest release
cpcmd -d domain.com python:install 3.12
# Installed versions
cpcmd -d domain.com python:list
# Assign version to /var/www/app via .python-version
cpcmd -d domain.com python:make-default 3.12 /var/www/app
# Run a command within the scope of a version and directory
cpcmd -d domain.com python:do 3.12 /var/www/app 'pip install -r requirements.txt'
```
