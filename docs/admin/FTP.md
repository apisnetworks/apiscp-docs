# FTP

FTP is provided by vsftpd and configured by the *vsftpd/configure* Bootstrapper role. `/etc/vsftpd/vsftpd.conf` is overwritten on each run; see [Customizing.md](Customizing.md#vsftpd) to apply overrides with `vsftpd_custom_config`.

## Configuration

| Setting                          | Default | Purpose                                                                   |
| -------------------------------- | ------- | ------------------------------------------------------------------------- |
| `ftp.enabled` Scope              | true    | Install and run vsftpd, open firewall ports                               |
| `ftp.insecure-ssl` Scope         | false   | Permit TLS 1.0 and 1.1                                                    |
| `vsftpd_ssl_only` (Bootstrapper) | false   | Require TLS for logins and data, mirrored to *[ftp]* => *ssl_only*        |
| `vsftpd_permit_anonymous`        | false   | Permit anonymous logins                                                   |

```bash
# Require FTPS
cpcmd scope:set cp.bootstrapper vsftpd_ssl_only true
upcp -sb vsftpd/configure
# Disable FTP server-wide
cpcmd scope:set ftp.enabled false
```

Passive mode uses ports 40000-49999 when `user_daemons` is enabled, otherwise 40000-`pasv_max_port` (default: 40010). When the server's primary address is private (NAT), `pasv_address` is set to the public IP as looked up externally; override it with `vsftpd_custom_config` if detection is wrong. Transfers are logged to `/var/log/vsftpd.log`.

::: tip
Disabling FTP removes the vsftpd package. WordPress relies on FTP to update files protected by [Fortification](Fortification.md); see [WordPress.md](webapps/WordPress.md#fortification-enhancements).
:::

## Per-user access

FTP access is controlled per user with the *ftp* service. Users may be confined to a directory:

```bash
# Jail user "bob" to /var/www/bob.com
cpcmd -d domain.com ftp:jail-user bob /var/www/bob.com
cpcmd -d domain.com ftp:unjail-user bob
# Deny/permit FTP access for a user
cpcmd -d domain.com ftp:deny-user bob
cpcmd -d domain.com ftp:permit-user bob
```

## Troubleshooting

### On chdir: Remote host has closed the connection

#### Background

vsftpd uses [seccomp sandboxing](https://lwn.net/Articles/656307/) to improve security by reducing potential vectors in the kernel. Removing a user from the system can result in getpwnam() to fail in translating uid to username resulting in a crash.

#### Solution

seccomp filtering is disabled by Bootstrapper, which sets `seccomp_sandbox=NO` in `/etc/vsftpd/vsftpd.conf`. If this error appears, verify the directive is present and rerun `upcp -sb vsftpd/configure` to restore it.
