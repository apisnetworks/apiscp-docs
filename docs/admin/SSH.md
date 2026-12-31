# SSH keys

Public keys may be managed through the `ssh` module in place of editing `~/.ssh/authorized_keys` by hand. Keys are validated before they are saved and the file is always written with the ownership and permissions sshd requires.

A key only allows login when terminal access is available to the user. The account must have the ssh service enabled (`ssh,enabled=1`) and the user must be permitted to use it, `cpcmd -d domain.com ssh:permit-user USER`.

## Roles

| Role                    | Manages keys for             | Key file                       | 2FA required |
| ----------------------- | ---------------------------- | ------------------------------ | :----------: |
| Appliance Administrator | root                         | /root/.ssh/authorized_keys     |      X       |
| Site Administrator      | Itself and users on the site | /home/USER/.ssh/authorized_keys |              |
| User                    | Itself                       | /home/USER/.ssh/authorized_keys |              |

All commands accept an optional user. It is honored for Site Administrators; a secondary user always manages its own keys. System users cannot be named.

## Appliance Administrator requires 2FA

A key added by the Appliance Administrator is a root login to the server. To prevent a stolen panel password or API key from becoming root access, the Appliance Administrator may only use `ssh:add-key`, `ssh:create-key`, `ssh:delete-key`, and `ssh:list-keys` from a session that has passed [two-factor authentication](../SECURITY.md#totp). All other sessions are refused.

```
ERROR: SSH key management disabled without 2FA
```

A session qualifies when one of the following is true.

- TOTP is enabled for the Appliance Administrator under **Account** > **Settings** > **Security** and the passcode was provided at login. A login to an admin account without TOTP enabled never qualifies.
- An API request includes the current passcode in the `X-Extended-Auth` header. See [TOTP API access](../SECURITY.md#totp-api-access).
- The session was elevated from a root terminal with `cpcmd auth:set-extended-auth-flag SESSIONID`.

`cpcmd` run as root from a terminal is exempt, since it already has root access.

```bash
# Enable TOTP for the Appliance Administrator
cpcmd auth:totp-code
cpcmd auth:totp-enable <SECRET> <CODE>
```

Site Administrators and users are not subject to this requirement, with or without TOTP enabled.

## Adding a key

`ssh:add-key` authorizes an existing public key. This is the contents of the ".pub" file created by `ssh-keygen`, e.g. `~/.ssh/id_ed25519.pub`.

```bash
# Authorize a key for the Site Administrator
cpcmd -d domain.com ssh:add-key "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBULunItim2RxkfVNWk+H7/VgHhFnvMfLtCYTifcLr/J me@laptop"
# Authorize the same key for a user on the site
cpcmd -d domain.com ssh:add-key "$(cat ~/.ssh/id_ed25519.pub)" someuser
# Authorize a key for root
cpcmd ssh:add-key "$(cat ~/.ssh/id_ed25519.pub)"
```

A key that is already authorized is left unchanged. [Options](https://man.openbsd.org/sshd#AUTHORIZED_KEYS_FILE_FORMAT) that precede the key are preserved, for example to restrict a key to an IP address.

```bash
cpcmd -d domain.com ssh:add-key 'from="64.22.68.1",no-agent-forwarding ssh-ed25519 AAAAC3Nz... deploy'
```

Ed25519, RSA, ECDSA, and FIDO security keys (`sk-ssh-ed25519@openssh.com`, `sk-ecdsa-sha2-nistp256@openssh.com`) are accepted. DSA keys and RSA keys shorter than 2048 bits are rejected.

## Generating a key

`ssh:create-key` generates a keypair, authorizes the public key, and returns the private key.

```bash
cpcmd -d domain.com ssh:create-key > domain.key
chmod 600 domain.key
ssh -i domain.key myadmin@domain.com
```

::: warning
The private key is not stored on the server and cannot be retrieved afterward. If it is lost, delete the key and generate a new one.
:::

Options are passed as the first parameter.

| Option     | Default     | Description                                                  |
| ---------- | ----------- | ------------------------------------------------------------ |
| type       | ed25519     | Key type, ed25519 or rsa                                     |
| bits       | 4096        | RSA key size between 2048 and 16384. Ignored for ed25519.    |
| comment    | user@domain | Label saved with the public key                              |
| passphrase |             | Encrypt the private key. Must be at least 5 characters.      |
| user       |             | Authorize the key for this user instead of the caller        |

```bash
cpcmd -d domain.com ssh:create-key '[type:rsa,bits:4096,comment:deploy,user:someuser]' > deploy.key
```

## Listing keys

```bash
cpcmd -d domain.com ssh:list-keys
cpcmd -d domain.com ssh:list-keys someuser
```

Each key reports its options, type, comment, size in bits, and fingerprint. The fingerprint is the same value shown by `ssh-keygen -l`.

```yaml
-
  options: null
  type: ssh-ed25519
  key: AAAAC3NzaC1lZDI1NTE5AAAAIBULunItim2RxkfVNWk+H7/VgHhFnvMfLtCYTifcLr/J
  comment: myadmin@domain.com
  bits: 256
  fingerprint: 'SHA256:EFvwScajKv7oV1sY6wOTo/LpmbHA4UgT22fN28wcsWY'
```

## Removing a key

`ssh:delete-key` accepts either the public key or its fingerprint.

```bash
cpcmd -d domain.com ssh:delete-key 'SHA256:EFvwScajKv7oV1sY6wOTo/LpmbHA4UgT22fN28wcsWY'
cpcmd -d domain.com ssh:delete-key "$(cat ~/.ssh/id_ed25519.pub)" someuser
```

Removing a key does not disconnect sessions that are already open.

## Requiring public keys

Password logins may be disabled server-wide with the *system.sshd-pubkey-only* [Scope](Scopes.md). Confirm a key works before ending the current session.

```bash
cpcmd scope:set system.sshd-pubkey-only true
```

::: warning
The terminal embedded in the panel is disabled when public key authentication is required.
:::

To require a public key for root while leaving password logins available to other users, set `sshd_root_pubkey_only` in Bootstrapper.

```bash
cpcmd scope:set cp.bootstrapper sshd_root_pubkey_only true
upcp -sb system/sshd
```

## Troubleshooting

### Key is refused at login

sshd ignores an `authorized_keys` file that can be written by other users. Files written through the API are always correct. A file that was created by hand must be owned by the user with permissions 600, in a `~/.ssh` directory with permissions 700.

```bash
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

Verify the user is permitted to use SSH with `cpcmd -d domain.com ssh:user-permitted USER`.

### SSH key management disabled without 2FA

The command was run by the Appliance Administrator from a session without two-factor authentication. See [Appliance Administrator requires 2FA](#appliance-administrator-requires-2fa).
