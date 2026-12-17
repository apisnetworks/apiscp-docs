# AWS Route 53 DNS Provider

This is a drop-in provider for [ApisCP](https://apiscp.com) to enable DNS support for accounts that use AWS. This provider is built into ApisCP.

## Configuring

```bash
EditDomain -c dns,provider=aws -c dns,key='[key:ABCDEF123,secret:AbCdEf12345]' domain.com
```

Where the key is created within AWS. Both `key` and `secret` are required; the pair is validated by querying the hosted zone count. Prefer an IAM user restricted to Route 53 (for example, the *AmazonRoute53FullAccess* managed policy) over root account keys. Your API key is available within your [AWS IAM Console](https://console.aws.amazon.com/iam/home?#/home). See also [Managing Access Keys for Your AWS Account Root User](https://docs.aws.amazon.com/general/latest/gr/managing-aws-access-keys.html).

### Configurables
* key: IAM key
* secret: IAM secret
* region: AWS region, default `us-west-2`. Route 53 is a global service; region selects the API endpoint only. Unknown regions are rejected. Refer to [Regions and Availability Zones](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.RegionsAndAvailabilityZones.html)

### Setting as default

AWS may be configured as the default provider for all sites using the `dns.default-provider` [Scope](../Scopes.md). When adding a site in Nexus or [AddDomain](../Plans.md#adddomain) the key will be replaced with "DEFAULT". This is substituted automatically on account creation.

In a multi-user environment, [Keyring](../Authentication.md#keyring) usage is necessary to protect users from accessing the password. When setting this value using the dns.default-provider-key in 3.2.42+, this value is automatically encoded as a Keyring value. Automatic wrapping as a Keyring object may be altered by changing **[auth]** => *keyring_provider_types*.

```bash
cpcmd scope:set dns.default-provider aws
# Note, this method is insecure prior to 3.2.42, see below!
cpcmd scope:set dns.default-provider-key '[key:ABCDEF123,secret:abCdEf12345]'
```

::: warning 
Note that it is not safe to set this value directly in config.ini as a server-wide default in untrusted multiuser environments. A user with panel access can retrieve your key `common_get_service_value dns key` or even using Javascript in the panel, `apnscp.cmd('common_get_service_value',['dns','key'], {async: false})`.

Implicit [Keyring](../Authentication.md#keyring) encoding masks the actual value using a server secret. 
:::

## Components

* Module- overrides [Dns_Module](https://github.com/apisnetworks/apnscp-modules/blob/master/modules/dns.php) behavior
* Validator- service validator, checks input with AddDomain/EditDomain helpers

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
