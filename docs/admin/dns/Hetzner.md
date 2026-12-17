# Hetzner DNS Provider

This is a drop-in provider for [ApisCP](https://apiscp.com) to enable DNS support for accounts that use Hetzner. This provider is built into ApisCP.

## Configuring

```bash
EditDomain -c dns,provider=hetzner -c dns,key=21KUB...tIYvUSq domain.com
```

Where the key is a Hetzner Cloud API token with **Read & Write** permission, created within the Hetzner Console project that holds the zones. See Hetzner: [Generating an API token](https://docs.hetzner.com/cloud/api/getting-started/generating-api-token) for information. Requests are sent to the Hetzner Cloud API, `https://api.hetzner.cloud/v1/`.

::: warning Legacy DNS Console tokens
Only Hetzner Cloud DNS is supported. Tokens issued by the legacy DNS Console (dns.hetzner.com), which went read-only in May 2026, are rejected. Cloud tokens are 64 alphanumeric characters; any other length disables DNS management with "DNS management unavailable until migration to new Hetzner API key". Sites store a copy of the key at creation, so update the default then reapply it to each affected site:

```bash
cpcmd scope:set dns.default-provider-key 'NEW-64-CHARACTER-TOKEN'
# "DEFAULT" substitutes the current dns.default-provider-key
EditDomain -c dns,key=DEFAULT domain.com
```
:::

Hetzner reports whether a zone's delegation is valid. `dns:verified` returns this status and caches positive results.

### Setting as default

Hetzner may be configured as the default provider for all sites using the `dns.default-provider` [Scope](../Scopes.md). When adding a site in Nexus or [AddDomain](../Plans.md#adddomain) the key will be replaced with "DEFAULT". This is substituted automatically on account creation.

In a multi-user environment, [Keyring](../Authentication.md#keyring) usage is necessary to protect users from accessing the password. When setting this value using the dns.default-provider-key in 3.2.42+, this value is automatically encoded as a Keyring value. Automatic wrapping as a Keyring object may be altered by changing **[auth]** => *keyring_provider_types*.

```bash
cpcmd scope:set dns.default-provider hetzner
# Note, this method is insecure prior to 3.2.42, see below!
cpcmd scope:set dns.default-provider-key '21KUB...tIYvUSq'
```

::: warning 
Note that it is not safe to set this value directly in config.ini as a server-wide default in untrusted multiuser environments. A user with panel access can retrieve your key `common_get_service_value dns key` or even using Javascript in the panel, `apnscp.cmd('common_get_service_value',['dns','key'], {async: false})`.

Implicit [Keyring](../Authentication.md#keyring) encoding masks the actual value using a server secret. 
:::

## Components

- Module- overrides [Dns_Module](https://github.com/apisnetworks/apnscp-modules/blob/master/modules/dns.php) behavior
- Validator- service validator, checks input with AddDomain/EditDomain helpers

### Minimal module methods

All module methods can be overwritten. The following are the bare minimum that are overwritten for this DNS provider to work:

- `atomicUpdate()` attempts a record modification, which must retain the original record if it fails
- `zoneAxfr()` returns all DNS records
- `add_record()` add a DNS record
- `remove_record()` removes a DNS record
- `get_hosting_nameservers()` returns nameservers for the DNS provider
- `add_zone_backend()` creates DNS zone
- `remove_zone_backend()` removes a DNS zone

See also: [Creating a provider](https://hq.apnscp.com/apnscp-pre-alpha-technical-release/#creatingaprovider) (hq.apnscp.com)

## Contributing

Submit a PR and have fun!
