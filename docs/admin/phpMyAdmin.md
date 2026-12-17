# phpMyAdmin

phpMyAdmin is installed to `/var/www/html/phpMyAdmin` by the *mysql/phpmyadmin* Bootstrapper role and served from the server hostname at `/phpMyAdmin/`. Its configuration storage uses the `phpmyadmin` database and user. Local configuration belongs in `config.local.inc.php`; see [Customizing.md](Customizing.md#phpmyadmin).

## Technical overview

The MySQL login is sourced from ~/.my.cnf under [client] via `mysql:get-option('user','client')`, falling back to the panel login. Password is first sourced from ~/.my.cnf via `mysql:get-option('password','client')`. In absence of a working value, the account password is tested IFF the user has signed in through the UI authentication gate and *[auth]* => *retain_ui_password* is true (default). A matching account password is used for the session but never written to ~/.my.cnf. If either condition is false, SSO does not proceed prompting a user to enter their password.

Authentication is akin to connecting locally to MySQL using the sign-on username and supplied password, `mysql -u USERNAME -p PASSWORD`. This platform makes a distinction between localhost and 127.0.0.1; moreover, ident-based authentication (SO_PEERCRED) is not used in MySQL authentication.

*If prompted*: the form-submitted password is applied to the above MySQL authentication routine. Upon successful authentication, the password is updated in ~/.my.cnf under [client] via `mysql:set-option('password','client')`. The prompt also offers to reset the MySQL password, which applies the new password to every host entry of that MySQL user.

*If authenticated*: a login session is simulated with the client. A session succeeds if pmaUser-1, pmaPass-1, phpMyAdmin, pma_mcrypt_iv-1, and pma_pmaAuth-1 are present in the login in addition to a redirection to a location that contains a query string parameter "token". These are passed to *PHPMYADMIN_LOCATION*/dummyset.php?&lt;param&gt;=&lt;val&gt; to apply the cookies from a trusted origin.

*PHPMYADMIN_LOCATION* is `https://` + the fully-qualified node (`uname -n`) + `/phpMyAdmin/`. The internal login request is resolved to 127.0.0.1 (or ::1 on IPv6-only servers), bypassing DNS and any upstream proxy. The browser is then redirected to this hostname, which must have a trusted SSL certificate (see [SSL.md](SSL.md)).

## Troubleshooting

### phpMyAdmin does not load

On a fresh install, a user reported problems accessing /phpMyAdmin within the panel. Further, the server hostname, `server.mydomain.com`, shared its second-level domain with an account on the server, `domain.com`. Both `server.mydomain.com` and `domain.com` resolved to the same IP address, 129.19.16.12 and any subdomain created under `domain.com` worked as expected.

### Cause

 Multiple hostnames were specified for the public IP address in /etc/hosts.

```
[server /]$ cat /etc/hosts
127.0.0.1    localhost
129.19.16.12    vps12345.vps.ovh.ca    vps12345
129.19.16.12 server.mydomain.com
```

### Solution

Remove the default, erroneous hostname configured for the system. In this case it's `129.19.16.12    vps12345.vps.ovh.ca    vps12345`
