# Node apps

## Lazy-loading nvm

Since v3.1.44 it is possible to initialize nvm helper code on first-run thus improving shell load times. Set `LAZY_LOAD_NODE=1`  in `~/.bashrc`. A first-time invocation of `node`, `npm`, or `nvm` will initialize nvm code, shimming the path as needed.

Lazy-loading may be made the server-wide default by setting `nvm_lazy_load` in Bootstrapper. Users may still opt out with `LAZY_LOAD_NODE=0`.

```bash
cpcmd scope:set cp.bootstrapper nvm_lazy_load true
upcp -sb software/nvm
```

## Selecting Node versions
It is strongly recommended to select a Node version other than system default. [LTS](https://github.com/nodejs/release#release-schedule) is typically recommended for maximum compatibility with packages on npm.

Example: changing Node versions:

```bash
# List remote Nodes
nvm ls-remote --lts
# Install the latest LTS release
nvm install --lts
# Pin the current directory to Node 22
echo 22 > .nvmrc
nvm use
```

nvm is shared from `/.socket/node/nvm`. Node is not installed for root or users outside an account unless `node_system_install` is enabled in Bootstrapper (`node_system_version` defaults to LTS).

## API

The `node` module manages Node versions for an account. A version is assigned to a directory by writing `.nvmrc`; "lts" may be used in place of a version.

```bash
# Install a version
cpcmd -d domain.com node:install 22
# Installed versions
cpcmd -d domain.com node:list
# Assign version to /var/www/app via .nvmrc
cpcmd -d domain.com node:make-default lts /var/www/app
# Run a command within the scope of a version and directory
cpcmd -d domain.com node:do 22 /var/www/app 'npm ci'
```

## Troubleshooting

### Memory allocation failure

Complex pipeline builds may fail with out-of-memory errors, e.g. `RangeError: WebAssembly.Instance(): Out of memory: wasm memory` or `Fatal process out of memory: Failed to reserve virtual memory for process-wide V8 pointer compression cage`.

This is related to a virtual allocation failure ([nodejs/node#25933](https://github.com/nodejs/node/issues/25933)) Removing the virtual memory limit, intended as a safety limit, resolves this issue.

```bash
ulimit -v unlimited
# Run command again
npm run build
```
