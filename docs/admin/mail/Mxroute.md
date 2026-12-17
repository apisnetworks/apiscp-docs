# MXRoute Mail Provider

This is a drop-in provider for [ApisCP](https://apiscp.com) to enable mail support for accounts that use MXRoute. This provider is built into ApisCP.

## Configuring

A server name is required to configure MXRoute. Servers are assigned to each account and 
[provided at sign-up](https://community.mxroute.com/t/how-do-i-use-custom-hostnames-for-pop-imap-smtp-and-webmail/70/2) with MXRoute. For example,
"ghost" and "arrow" are two known MXRoute servers. Yours may be different. Substitute *SERVER* with your server name.

```bash
EditDomain -c mail,provider=mxroute -c mail,key=SERVER domain.com
```

The server name is validated against MXRoute's public API (api.mxrouteapps.com) when the account is created or edited. To use MXRoute for all new accounts, set both the default provider and default key:

```bash
cpcmd scope:set mail.default-provider mxroute
cpcmd scope:set mail.default-provider-key SERVER
```

## DNS records

Records are derived from MXRoute's API for the selected server:

| Name     | Type  | Value                                          |
| -------- | ----- | ---------------------------------------------- |
| @        | MX    | 10 *server hostname*                           |
| @        | MX    | 20 *backup hostname*                           |
| mail     | CNAME | *server hostname*                              |
| webmail  | CNAME | *server hostname*                              |
| @        | TXT   | SPF record published by MXRoute                |
| x._domainkey | TXT | Copied from existing DNS if present          |

The DKIM record is copied only if `x._domainkey` already resolves for the domain. Otherwise, add the DKIM record shown in MXRoute's control panel through **DNS** > **DNS Manager**.

## Components

* Module- overrides [Email_Module](https://github.com/apisnetworks/apnscp-modules/blob/master/modules/email.php) behavior
* Validator- optional service validator, checks input with AddDomain/EditDomain helpers

### Minimal module methods

All module methods can be overwritten. The following are the bare minimum that are overwritten for this Mail provider to work:

- `provisioning_records`- returns a list of DNS records to provision for the domain

## Contributing

Submit a PR and have fun!
