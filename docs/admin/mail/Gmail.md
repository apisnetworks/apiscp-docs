# Gmail Mail Provider

This is a drop-in provider for [ApisCP](https://apiscp.com) to enable mail support for accounts that use Gmail (Google Workspace). This provider is built into ApisCP.

## Configuring

```bash
EditDomain -c mail,provider=gmail domain.com
```

Gmail may be made the default for new accounts with `cpcmd scope:set mail.default-provider gmail`. No key is required.

## DNS records

The following records are provisioned for each domain that handles mail:

| Name   | Type  | Value                                       |
| ------ | ----- | ------------------------------------------- |
| @      | MX    | 1 ASPMX.L.GOOGLE.COM.                       |
| @      | MX    | 5 ALT1.ASPMX.L.GOOGLE.COM.                  |
| @      | MX    | 5 ALT2.ASPMX.L.GOOGLE.COM.                  |
| @      | MX    | 10 ALT3.ASPMX.L.GOOGLE.COM.                 |
| @      | MX    | 10 ALT4.ASPMX.L.GOOGLE.COM.                 |
| mail   | CNAME | ghs.google.com.                             |
| @      | TXT   | "v=spf1 include:_spf.google.com a ~all"     |

DKIM is signed by Google. Generate a DKIM key in the Google Workspace admin console and add its TXT record (`google._domainkey` by default) through **DNS** > **DNS Manager**.

## Components

* Module- overrides [Email_Module](https://github.com/apisnetworks/apnscp-modules/blob/master/modules/email.php) behavior

### Minimal module methods

All module methods can be overwritten. The following are the bare minimum that are overwritten for this Mail provider to work:

- `provisioning_records`- returns a list of DNS records to provision for the domain

## Contributing

Submit a PR and have fun!
