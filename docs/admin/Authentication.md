# Authentication

## Keyring
**New in 3.2.42**

Sensitive data may be stored using the **keyring** API. Keyring values are encrypted using AES-256-GCM whose digest is derived from **[auth]** => *secret* within [config.ini](Customizing.md#apiscp-configuration). Encoded values are stored within `config/auth.yaml` and may be referenced by supporting modules using `keyring:index` notation. A common usage of Keyring is to protect API keys attached to accounts from access by secondary users.
```bash
# Create a new keyring value
cpcmd keyring:set dns.hetzner 'my-secret-api-key'
# keyring:dns.hetzner will now reference this value stored in config/auth.yaml
cpcmd keyring:get dns.hetzner
# reports "keyring:<base64:CRYPTED>#<base64:IV>#<base64:TAG>"
EditDomain -c dns,key='keyring:dns.hetzner' -c dns,provider=hetzner domain.com
```

Likewise when this data is queried by any individual on the site, the encoded key reference is produced instead of the secret.

```bash
cpcmd -d domain.com common:get-service-value dns key
# reports "keyring:dns.hetzner"
```

### Encoding

`keyring:encode` will convert a mixed value into a Keyring type. These values may be used in lieu of keyring references.

```bash
cpcmd keyring:encode 'foobar'
cpcmd keyring:encode '[key:foo,name:bar]'
EditDomain -c dns,key="$(cpcmd keyring:encode my-special-key)" domain.com

cpcmd -d domain.com common:get-service-value dns key
# Reports encoded keyring
```

Data types are preserved when decoded internally.

### Decoding

Keyring values are not intended to be decoded through API. Keys may be decoded internally using `Opcenter\Crypto\Keyring::decode()`.

### Managing entries

```bash
# List all keyring entries in config/auth.yaml
cpcmd keyring:dump
# Check whether an entry exists
cpcmd keyring:exists dns.hetzner
# Remove an entry
cpcmd keyring:forget dns.hetzner
```

Entries are dot-delimited paths within `config/auth.yaml`; the `keyring:` prefix is optional in each command.


### Transferring keyrings

Keyrings represent an integral bonding with the server. A keyring cannot be decoded without knowing the server secret. If this value is known, then it may be re-encoded for another server with a different **[auth]** => *secret* value.

```bash
cpcmd scope:get cp.config auth secret
# Sample return value: EhvDAIL5a5dJ08HiKDkQfncX5zT6sg4xBuP7J6SZ8qKmXvce
cpcmd keyring:set my-secret super-val
cpcmd scope:set cp.config auth secret pleasedontusethis
# Rebuild configuration
systemctl restart apiscp

cpcmd keyring:valid "$(cpcmd keyring:get my-secret)"
# Returns empty/false value

cpcmd keyring:reencode "$(cpcmd keyring:get my-secret)" EhvDAIL5a5dJ08HiKDkQfncX5zT6sg4xBuP7J6SZ8qKmXvce
# Produce a new value. Encoding can by skipped by passing a third parameter, $raw
cpcmd keyring:set my-secret 'VALUE-ABOVE' true

# Verify it works
cpcmd keyring:valid "$(cpcmd keyring:get my-secret)"
# Returns 1
```
::: tip Changing secrets
Changing a server secret will invalidate all saved passwords as well as invalidate intraservice access within the UI. Server secrets should be the same across related servers for use with [cp-proxy](Panel%20proxy.md).
:::

## Multi-factor authentication

See "[Restricting Authorization](../SECURITY.md#totp)" in SECURITY.md.

The Appliance Administrator must be signed in with TOTP to manage SSH keys for root. See [SSH.md](SSH.md#appliance-administrator-requires-2fa).


## Session lifetime

Panel sessions are bounded by two **[session]** settings in [config.ini](Tuneables.md). Both accept a time interval, e.g. "15 minutes" or "1 year".

| Name | Default | Description |
| ---- | ------- | ----------- |
| ttl | 15 minutes | Idle time before automatic logout. |
| max_lifetime | 1 year | Absolute lifetime measured from login, regardless of activity. |

```bash
# Force all sessions to reauthenticate daily
cpcmd scope:set cp.config session max_lifetime "1 day"
```

## Session multipath

**New in 3.2.46**

Multiple concurrent sessions is supported when **[frontend]** => **multipath_length** is set to a value greater than 0. This represents the first *n* characters of the active session. Multipath is enabled by default with a length of 4; set the value to 0 to disable. All active requests will be prefixed with an "id_XXXX" marker; likewise cookies will be set within this path. [RFC 6265 § 5.4](https://datatracker.ietf.org/doc/html/rfc6265#section-5.4) provides a strong recommendation that these path marker cookies will take precedence over root-level cookies. 

The length may be changed or the feature disabled:

```bash
cpcmd scope:set cp.config frontend multipath_length 0
```

Sessions are uniformly distributed over a 62^32 space that provides adequate protection against brute-force attempts. In event of a collision, the most recent session would overwrite the prior. Longer multipaths have a greater tendency to occlude the location bar. [Birthday attack](https://en.wikipedia.org/wiki/Birthday_attack) formula can be used to approximate the likelihood of a collision.  An approximation of a 50% collision for a length *n* is calculated as:

![multipath collision probability](./images/multipath-collision.png)

*Or roughly: 4800 separate browser tab-sessions for a 50/50 chance of another tab getting logged out when n=4...*

## Userland CLI access

Site users with shell access may run `cpcmd` from within their account. Requests pass over `/.socket/panel.sock` to the ApisCP backend, which identifies the caller from the socket peer credentials rather than a password. A request is accepted only when:

- **[apnscpd]** => *user_api* is enabled (default true)
- the account is active
- the user is enrolled in the "cli" PAM service. Like panel ("cp") access, enrollment is per user.

```bash
cpcmd -d domain.com auth:permit-user someuser cli
cpcmd -d domain.com auth:user-permitted someuser cli
cpcmd -d domain.com auth:deny-user someuser cli
```

New users that are granted SSH may be enrolled at creation by including `cli` in the options passed to `user:add`. **[apnscpd]** => *user_api_concurrency* (default 4) caps concurrent userland requests and *user_api_idle* (default 300) sets how many seconds the userland helper idles before exiting.
