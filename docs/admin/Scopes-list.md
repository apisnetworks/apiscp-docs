---
title: Scopes index
---

Reference of all [Scopes](Scopes.md) shipped with ApisCP as reported by `cpcmd scope:info NAME`. Defaults marked as *detected* or *current* are computed on each server. Deprecated aliases forward to their replacement and remain for backwards compatibility.

::: tip
Use `cpcmd scope:list 'mail.*'` to filter by glob pattern and `cpcmd scope:info NAME` to view the live value, default, and accepted settings on your server.
:::

**name:** apache.block10  
default: true  
info: Disallow HTTP/1.0 clients  
settings: bool  

**name:** apache.brotli  
default: false  
info: Disable or enable Brotli output compression  
settings: bool  

**name:** apache.buffered-logs  
default: true  
info: Disable log buffering  
settings: bool  

**name:** apache.cache  
default: disk  
info: Change upstream HTTP caching method  
settings:  
- memory
- disk
- memory+disk
- false

**name:** apache.cachetype  
default: explicit  
info: Change upstream HTTP caching strategy  
settings:  
- implicit
- explicit

**name:** apache.dav  
default: false  
info: Enable DAV via HTTP  
settings: bool  

**name:** apache.evasive  
default: mixed  
info: General mod_evasive configuration  
settings: string  

**name:** apache.evasive-static-bypass  
default: false  
info: Ignore mod_evasive counters for static resources  
settings: bool  

**name:** apache.evasive-whitelist  
default: '127.0.0.1'  
info: Add whitelist to mod_evasive  
settings: string  

**name:** apache.evasive-wordpress-filter  
default: false  
info: Apply strict mod_evasive counters on protected WordPress resources  
settings: bool  

**name:** apache.insecure-ssl  
default: false  
info: Enable legacy TLS v1.0 and v1.1 support  
settings: bool  

**name:** apache.mutex  
default: posixsem  
info: Set mutex mechanism  
settings:  
- posixsem
- pthread
- sysvsem

**name:** apache.php-multi  
default:  
  '8.4': system  
info: Deprecated alias of php.multi  
settings: string|array  

**name:** apache.php-version  
default: '8.2'  
info: Deprecated alias of php.version  
settings:  
- '5.6'
- '7.0'
- '7.1'
- '7.2'
- '7.3'
- '7.4'
- '8.0'
- '8.1'
- '8.2'
- '8.3'
- '8.4'
- '8.5'

**name:** apache.ports  
default:  
- 80
- 443
info: Set Apache ports  
settings: array  

**name:** apache.shield  
default: mixed  
info: General mod_shield configuration  
settings: mixed  

**name:** apache.shield-deadline  
default: page-deadline curve from /etc/httpd/conf.d/shield.curves  
info: Set page response time deadlines  
settings: array  

**name:** apache.shield-static-bypass  
default: false  
info: Ignore mod_shield counters for static resources  
settings: bool  

**name:** apache.shield-status  
default: site-status-penalty curve from /etc/httpd/conf.d/shield.curves  
info: Set site status penalties  
settings: array  

**name:** apache.shield-whitelist  
default: '127.0.0.1'  
info: Add whitelist to mod_shield. Accepts CIDR notation  
settings: string  

**name:** apache.shield-wordpress-filter  
default: false  
info: Apply strict mod_shield counters on protected WordPress resources  
settings: bool  

**name:** apache.strict-directives  
default: true  
info: Encountering an unknown directive results in a fatal error  
settings: bool  

**name:** apache.system-directive  
default: ''  
info: Set Apache directive (-DNAME)  
settings: string  

**name:** argos.auth  
default:  

info: Set Argos backend credentials  
settings: string|array  

**name:** argos.backend  
default: pushover  
info: Change standard Argos notification relay  
settings:  
- default
- high

**name:** argos.backend-high  
default: pushover  
info: Change high priority Argos notification relay  
settings:  
- default
- high

**name:** argos.backends  
default:  
- default
- high
info: View Argos backends  
settings:  
- default
- high

**name:** argos.config  
default: mixed  
info: Set an Argos directive. Provide backend or "" to apply to all backends  
settings: mixed  

**name:** argos.init  
default: false  
info: Initialize Argos configuration  
settings: boolean  

**name:** argos.test  
default:  
- Test message from Argos
- default
info: Relay a test message through optionally named backend  
settings: string ?string  

**name:** auth.geoip-key  
default: null  
info: Manage GeoIP id and key  
settings: array  

**name:** backups.automatic-database-exports  
default: true  
info: Perform automatic database backups every night  
settings: bool  

**name:** build.linker  
default: gold  
info: Set default linker  
settings:  
- bfd
- gold
- lld
- mold

**name:** cgroup.version  
default: 1 on EL8, 2 on EL9+  
info: Control group type  
settings:  
- 1
- 2

**name:** cockpit.enabled  
default: null  
info: Enable integrated Cockpit management  
settings: bool  

**name:** cockpit.sso-enabled  
default: false  
info: Enable Cockpit SSO behavior  
settings: bool  

**name:** cp.api  
default: true  
info: Toggle apnscp SOAP API  
settings: bool  

**name:** cp.bootstrapper  
default: mixed  
info: Set Bootstrapper parameter  
settings: mixed  

**name:** cp.config  
default:  

info: Manipulate config.ini directly  
settings: array  

**name:** cp.debug  
default: false  
info: Enable developer diagnostics in ApisCP  
settings: bool  

**name:** cp.flare-check  
default: true  
info: Enable periodic emergency update checks  
settings: bool  

**name:** cp.headless  
default: false  
info: Disable apnscp frontend  
settings: bool  

**name:** cp.license-renew  
default: null  
info: Get license days-until-expire or force renewal of license  
settings: int  

**name:** cp.low-memory  
default: false  
info: Enable low memory mode for miserly installs  
settings: bool  

**name:** cp.nightly-updates  
default: true  
info: Enable ApisCP automatic updates  
settings: bool  

**name:** cp.restart  
default: false  
info: Restart apnscp  
settings: bool  

**name:** cp.role  
default: default  
info: Set server profile  
settings:  
- default
- data-center
- low-memory
- dns-only
- supervisor
- dev
- proxy

**name:** cp.screenshots  
default: true  
info: Enable Web App screenshots  
settings: bool  

**name:** cp.update-offset  
default: 0  
info: Set staggered update in hours  
settings: [0,8760]  

**name:** cp.update-policy  
default: major  
info: ApisCP update policy  
settings:  
- edge
- edge-major
- minor
- major
- all
- false

**name:** cp.update-schedule  
default: system  
info: Set cp update window  
settings:  
- system
- null
- calendar spec

**name:** cp.whitelist-access  
default: false  
info: Always permit panel access  
settings: bool  

**name:** cp.workers  
default:  
  min: 1  
  max: 5  
  start: 1  
info: Configure apnscp backend workers  
settings: array  

**name:** cron.notify  
default: root  
info: Set notification email for nightly cron tasks  
settings: string  

**name:** cron.start-range  
default: 3-22  
info: Run cronjobs during these hours. Timezone can be changed with system.timezone  
settings: int range  

**name:** dns.default-provider  
default: builtin  
info: Default DNS provider assigned to accounts  
settings:  
- aws
- builtin
- cloudflare
- cloudns
- digitalocean
- hetzner
- katapult
- linode
- null
- powerdns
- vultr

**name:** dns.default-provider-key  
default: ''  
info: Default DNS provider authentication token  
settings: string  

**name:** dns.ip4-pool  
default: detected public IPv4 address  
info: Set Ip4 namebased pool  
settings: array  

**name:** dns.ip4-proxy  
default: null  
info: Set public IP address. See docs/NAT.md  
settings: string  

**name:** dns.ip6-pool  
default: detected public IPv6 address  
info: Set Ip6 namebased pool  
settings: array  

**name:** dns.ip6-proxy  
default: null  
info: Set public IP address. See docs/NAT.md  
settings: string  

**name:** dns.powerdns-version  
default: '5.0'  
info: Installed PowerDNS server version  
settings:  
- '4.1'
- '4.2'
- '4.3'
- '4.4'
- '4.5'
- '4.6'
- '4.7'
- '4.8'
- '4.9'
- null

**name:** fs.tmp-mount  
default:  
  size: min(RAM in MB, 4096)  
  inodes: 5000000  
  attrs: mode=1777,strictatime,nosuid,nodev,noexec,noatime,nr_inodes=5000000,size=SIZEM  
info: Set /tmp mount parameters  
settings: array  

**name:** ftp.enabled  
default: true  
info: Enable FTP on server  
settings: bool  

**name:** ftp.insecure-ssl  
default: false  
info: Enable legacy TLS v1.0 and v1.1 support  
settings: bool  

**name:** kernel.crashguard  
default: false  
info: Enable kexec barrier  
settings: bool  

**name:** kernel.panic-asr  
default: 0  
info: Kernel panic automated system recovery timeout  
settings: int  

**name:** kernel.variant  
default: system  
info: Change default kernel  
settings:  
- system
- experimental
- stable

**name:** mail.default-provider  
default: builtin  
info: Default mail provider assigned to accounts  
settings:  
- builtin
- gmail
- mxroute
- null

**name:** mail.default-provider-key  
default: ''  
info: Default mail provider authentication token  
settings: string  

**name:** mail.dkim-signing  
default: false  
info: Enable rspamd DKIM signing  
settings: bool  

**name:** mail.enabled  
default: true  
info: Enable mail reception on server  
settings: bool  

**name:** mail.insecure-ssl  
default: false  
info: Enable legacy TLS v1.0 and v1.1 support  
settings: bool  

**name:** mail.rspamd-piggyback  
default: false  
info: Enable rspamd for passive learning from SpamAssassin  
settings: bool  

**name:** mail.smart-host  
default: false  
info: Set next hop for all outbound email  
settings: bool|hostname username password  

**name:** mail.spam-deletion-threshold  
default: 25  
info: Set score limitation for spam deletion  
settings: int  

**name:** mail.spam-filter  
default: spamassassin  
info: Mail spam filter  
settings:  
- spamassassin
- rspamd
- false

**name:** mail.spam-threshold  
default: 8  
info: Set score limitation for spam subject  
settings: int  

**name:** metrics.enabled  
default: true  
info: Enable long-term metrics storage  
settings: bool  

**name:** mongodb.enabled  
default: false  
info: Enable MongoDB support  
settings: bool  

**name:** mysql.big-selects  
default: false  
info: Enable unbounded records  
settings: bool  

**name:** mysql.connection-limit  
default: 151  
info: Set maximum concurrent connections  
settings: int  

**name:** mysql.listening-ips  
default: ''  
info: Bind MySQL to the named addresses  
settings: array|string  

**name:** mysql.remote-access  
default: false  
info: Enable remote MySQL connections  
settings: bool  

**name:** net.hostname  
default: current system hostname  
info: Change system hostname  
settings: string  

**name:** net.ip6-enabled  
default: true  
info: Set IPv6 support on server  
settings: bool  

**name:** net.nameservers  
default:  
- '1.0.0.1'
- '1.1.1.1'
info: Get nameservers for server  
settings: array  

**name:** net.ssl  
default: current system hostname  
info: Alias of ssl.request  
settings: string|array  

**name:** opcenter.account-cleanup  
default: true  
info: Periodically clean-up accounts on the server  
settings: string|false  

**name:** pagespeed.enabled  
default: true  
info: Enable Pagespeed support  
settings: bool  

**name:** pagespeed.storage-persite  
default: false  
info: Store Pagespeed optimized assets in account roots  
settings: bool  

**name:** pgsql.connection-limit  
default: 50  
info: Set maximum concurrent connections  
settings: int  

**name:** pgsql.listening-ips  
default: *  
info: Bind PostgreSQL to named addresses  
settings: array|string  

**name:** pgsql.postgis-version  
default: false  
info: Enable PostGIS support  
settings: bool|string  

**name:** pgsql.remote-access  
default: false  
info: Enable remote PostgreSQL connections  
settings: bool  

**name:** php.composer-autoupdate  
default: false  
info: Update Composer during platform scrubs  
settings: bool  

**name:** php.fpm  
default: true  
info: Toggle use of PHP-FPM  
settings: bool  

**name:** php.multi  
default:  
  '8.4': system  
info: Add native PHP builds  
settings: string|array  

**name:** php.version  
default: '8.2'  
info: Change system-wide PHP version. The Scope's fallback is 8.2; new installs use Bootstrapper's `system_php_version` (8.4).  
settings:  
- '5.6'
- '7.0'
- '7.1'
- '7.2'
- '7.3'
- '7.4'
- '8.0'
- '8.1'
- '8.2'
- '8.3'
- '8.4'
- '8.5'

**name:** rampart.blacklist  
default: ''  
info: Temporarily blacklist an IP address in Rampart  
settings: string  

**name:** rampart.fail2ban-whitelist  
default: 127.0.0.1/8  
info: Whitelist an IP address from Rampart. Pass "remove" as second argument to delete an entry  
settings: string [append|remove]  

**name:** rampart.whitelist  
default: 127.0.0.1/8  
info: Deprecated alias of rampart.fail2ban-whitelist. Use rampart:whitelist API command to manage global whitelist  
settings: string  

**name:** ssl.debug  
default: false  
info: Toggle Let's Encrypt debug mode  
settings: bool  

**name:** ssl.request  
default: current system hostname  
info: Request SSL certificates for the following hosts  
settings: string|array  

**name:** system.distro  
default: CentOS  
info: Change OS type  
settings:  
- CentOS
- AlmaLinux
- Rocky

**name:** system.integrity-check  
default: false  
info: Run a thorough platform integrity check  
settings: bool  

**name:** system.kernel  
default: system  
info: Deprecated alias of kernel.variant  
settings:  
- system
- experimental
- stable

**name:** system.monthly-integrity-check  
default: true  
info: Perform a full platform integrity check every month  
settings: bool  

**name:** system.process-limits  
default:  
  nofile:  
    soft: 4096  
  nproc:  
    hard: 2048  
  fsize:  
    soft: 4194304  
  priority:  
    soft: 19  
  maxlogins:  
    soft: 20  
    hard: 50  
  as:  
    soft: unlimited  
info: Set process limits within vfs  
settings: array  

**name:** system.sshd-port  
default: 22  
info: Set SSH ports  
settings: int|array  

**name:** system.sshd-pubkey-only  
default: false  
info: Restrict SSH access to public key  
settings: bool  

**name:** system.sshd-reverse-dns  
default: false  
info: Reverse DNS of connecting clients  
settings: bool  

**name:** system.timezone  
default: current system timezone  
info: Change system timezone  
settings: Any timezone  

**name:** system.update-policy  
default: default  
info: Yum update policy  
settings:  
- default
- security
- security-severity
- minimal
- minimal-security
- minimal-security-severity
- false

**name:** system.virus-scanner  
default: true  
info: Deprecated alias of virus-scanner.enabled  
settings: bool  

**name:** system.watchdog-load  
default: 50  
info: Set watchdog load threshold  
settings: int > 0  

**name:** virus-scanner.enabled  
default: true  
info: Enable system AV scanner (ClamAV)  
settings: bool  

**name:** virus-scanner.remote-scan  
default: false  
info: Remote scanner address  
settings: string  

**name:** virus-scanner.signature-whitelist  
default:  

info: Whitelist virus signatures (append-only)  
settings: array  
