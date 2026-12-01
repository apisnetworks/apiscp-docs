# rspamd

rspamd can operate in a few flavors depending upon the number of servers you have, how much memory you can set aside, and whether you can trust the data fed into the system.

All commands use `cpcmd`  to interact with ApisCP's API. All commands assume you're up-to-date with ApisCP via `upcp`. After running the sequence of commands, run `upcp -b` to run [Bootstrapper](Bootstrapper.md).

For the less attentive variety `cpcmd scope:set system.integrity-check 1` performs the same operation as `upcp -b` but sends an email digest to the [admin email](https://hq.apiscp.com/apnscp-3-0-beta-released/#bootstrapper-job-support) upon completion.

## Single-server scanning with local Redis

This is the default mode that unlocks all capabilities including greylisting, conversational whitelisting, fuzzy matches, user settings and neural learning.

```bash
cpcmd scope:set cp.bootstrapper rspamd_enabled true
```

## Centralized scanning

A server can be designated to scan mail exclusively. Additional configuration should be taken to open the firewall ports and restrict trusted network traffic as well on the host machine.

```bash
cpcmd scope:set cp.bootstrapper rspamd_enabled true
cpcmd scope:set cp.bootstrapper rspamd_worker_socket somehost:someport
```

## Local scanning with centralized Redis

**New in 3.2.32**

Servers may be configured to use a local Redis instance in standalone (default), offload processing to a central unit in "[centralized scanning](#centralized-scanning)" or process locally but store data in a single Redis instance.

To configure this behavior a few changes are necessary. Assume the rspamd Redis server runs on **1.2.3.4** and a client machine runs on **5.6.7.8**.

On server:

```bash
cpcmd scope:set cp.bootstrapper rspamd_redis_custom_config '[bind:"*",port:6780]'
PASSWORD="$(openssl rand -base64 32)"
cpcmd scope:set cp.bootstrapper rspamd_redis_password "$PASSWORD"
upcp -sb mail/rspamd
```
Grab the Redis password from the master:

```bash
# Whitelist client machine
cpcmd rampart:whitelist 5.6.7.8
# Get password
cpcmd scope:get cp.bootstrapper rspamd_redis_password
```

Next, on the client, reconfigure it to send results to 1.2.3.4.
```bash
cpcmd scope:set cp.bootstrapper rspamd_redis_server "1.2.3.4:6780"
cpcmd scope:set cp.bootstrapper rspamd_redis_password "PASSWORD-FROM-ABOVE-COMMAND"
upcp -sb mail/rspamd
```

ApisCP will attempt to detect if the Redis IP is local or remote. If ApisCP cannot properly detect this, it may be forced by setting `rspamd_redis_local` to `True` or `False`.


## Low memory without Redis

Setting `has_low_memory` will put ApisCP  into a miserly mode stripping many auxiliary features, including Redis (backend becomes SQLite), neural learning, conversational whitelisting, and greylisting.

```bash
cpcmd scope:set cp.bootstrapper has_low_memory true
cpcmd scope:set cp.bootstrapper rspamd_enabled true
```

## Training rspamd

By default rspamd piggybacks SpamAssassin. Depending upon mail volume this may take a few hours to a few weeks to develop a healthy model. You can jumpstart this by feeding your existing mail or by using readily available corpuses... corpii... [Corp Por](https://uo.stratics.com/content/basics/spells_archive.shtml)?

`rspamc learn_ham` and `rspamc learn_spam` will snarf the mailboxes it's fed learning all messages as ham (non-spam) or spam respectively.

### Corpus list

- [Enron corpus](https://www.cs.cmu.edu/~./enron/) (ham)
- [Enron spam corpus](http://nlp.cs.aueb.gr/software_and_datasets/Enron-Spam/index.html) (spam)

### Mailbox method

apnscp supports automatic learning by dragging email into and out of your "Spam" IMAP folder. Mail dragged out is automatically learned as ham. Mail dragged in is learned as spam. By default the Trash folder *is not* used to designate spam as some users have a tendency to delete read messages; this would greatly pollute its learned data.

You can enable learning mail sent to Trash as spam with the following:

```bash
cpcmd scope:set cp.bootstrapper dovecot_learn_spam_folder '{{ dovecot_imap_root }}Trash'
```

::: details Jinja templates
::: v-pre
"{{ ... }}" is a Jinja construct used for denote variable expansion in Bootstrapper and must be included. By default the IMAP prefix is "INBOX.".
:::

## DKIM signing
**New in 3.2.20**

DKIM provides envelope and sender integrity by supplying a cryptographic fingerprint of the message that is easy to verify but difficult to reproduce without knowing the private key. DKIM works similarly to SSL/TLS used to encrypt web traffic.

![DKIM process](./images/dkim-overview.svg)

Two components are required for DKIM:
- valid DNS TXT record named as `<SELECTOR>._domainkey`
- `DKIM-Signature` header that stores a signature of one or more headers in their original form

A **selector** is the name of a key. It appears in the `DKIM-Signature` header as `s=` and in DNS as the first part of the record name. Any alphanumeric name of 1 to 16 characters works. The default is `dkim`; `s202612` below is only an example. One key signs mail for every site on the server, so every domain publishes the same record under its own name:

| Name | Type | Value |
| ---- | ---- | ----- |
| `<SELECTOR>._domainkey.<DOMAIN>` | TXT | `v=DKIM1; k=rsa; p=<PUBLIC KEY>` |

### Enabling DKIM

DKIM requires rspamd, which can work cooperatively with [SpamAssassin](SpamAssassin.md) or independently.

```bash
# Switch exclusively to rspamd
cpcmd scope:set mail.spam-filter rspamd
# or enable rspamd in piggyback mode
cpcmd scope:set mail.rspamd-piggyback true
```

Then turn on signing. This creates a key under the default selector, but does not publish it in DNS yet.

```bash
cpcmd scope:set mail.dkim-signing true
sleep 5
# Wait for ansible-playbook to complete
while pgrep -f ansible-playbook ; do sleep 1 ; done
```

Turning on signing does not add any DNS records. Publish them one of two ways.

Roll to a selector of your choosing. This creates its key, switches signing to it and adds its record to every domain that receives mail on the server and whose DNS ApisCP manages, through its own DNS or a [DNS provider](DNS.md) such as Cloudflare. The work happens in the background and takes a minute or two.

```bash
# Enabling debug shows batch operation
env DEBUG=1 cpcmd dkim:roll s202612
```

Or keep the default selector `dkim` and publish its record site by site with `dkim:enable`:

```bash
cpcmd -d example.com dkim:enable
```

To do every site at once, see [Publishing in bulk](#publishing-in-bulk).

Domains added later get the record when their mail records are created, the same as MX and SPF.

### Checking it works

`dkim:selector` prints the selector rspamd signs with right now. It should be the name you rolled to; `dkim` means no roll has finished yet.

```bash
cpcmd dkim:selector
s202612
```

`dkim:key` prints the public half of that selector's key as one line of base64. This is the part of the DNS record after `p=`. If it prints nothing, DKIM signing is off or the key has not been created yet.

```bash
cpcmd dkim:key
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAv22/cfp6wRsy8fQXVyDHyvcfsmr8bstn6N0pwyqrNvXK52UUI/M6y/YcBSFzjZobCTvXuwamx+DPpUqySiyGf5P9cfLqI+3SOPoZ/iWVtdZIOkpR/XFJ34SWwqct9Q8JUXGEbkD/SXQkGFxCB02mD8FIM0Oybz5B4oR1uR4Eei2PzAYz3SjBhLXyja6Leaf7lgBB97UHLZNpfTnK/ruluP1asR+D1CyIYtka2AR8nXtsuMrbSm/4v3yEjUi6Q30OTZCuxV+HE2GOEGCug9cU2HFgXMpQhlCiMssO03gCacR1lYc2iYorRypKoViFsfw0FOHVGYdnqvNKqQa+d/yI1wIDAQAB
```

Look the record up for one of your domains. It should print `v=DKIM1; k=rsa; p=` followed by the same key:

```bash
dig +short TXT s202612._domainkey.example.com
```

Then send a message to an outside mailbox and look for `dkim=pass` in its `Authentication-Results` header.

`cpcmd -d example.com dkim:enable` publishes the record for a single site, for example one whose record was removed by hand.

### Domains on third-party DNS

When a domain's DNS is hosted somewhere ApisCP does not manage, such as the registrar or the owner's own Cloudflare account, ApisCP cannot add the record. Ask the domain's owner to add it with their DNS provider.

For example, with the selector `s202612`, the domain `example.com` and the key printed above, the owner adds a TXT record named `s202612._domainkey` (some providers want the full name, `s202612._domainkey.example.com`) with this value, entered as one string:

```
v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAv22/cfp6wRsy8fQXVyDHyvcfsmr8bstn6N0pwyqrNvXK52UUI/M6y/YcBSFzjZobCTvXuwamx+DPpUqySiyGf5P9cfLqI+3SOPoZ/iWVtdZIOkpR/XFJ34SWwqct9Q8JUXGEbkD/SXQkGFxCB02mD8FIM0Oybz5B4oR1uR4Eei2PzAYz3SjBhLXyja6Leaf7lgBB97UHLZNpfTnK/ruluP1asR+D1CyIYtka2AR8nXtsuMrbSm/4v3yEjUi6Q30OTZCuxV+HE2GOEGCug9cU2HFgXMpQhlCiMssO03gCacR1lYc2iYorRypKoViFsfw0FOHVGYdnqvNKqQa+d/yI1wIDAQAB
```

Once it is added, `dig +short TXT s202612._domainkey.example.com` from any machine returns the value.

### Rotating keys

Roll to a new selector at least every 6 months. `cpcmd dkim:roll` without a name adds one to the number at the end of the current selector, so `s202612` becomes `s202613`. The previous selector stays in DNS so mail signed before the roll still verifies; remove it a week later:

```bash
cpcmd dkim:roll
# a week later
cpcmd dkim:expire s202612
```

After every roll, owners of domains on third-party DNS need the new record. Until they add it, their mail fails DKIM.

### Publishing in bulk

First confirm the selector and key. `dkim:selector` should print the selector you expect and `dkim:key` should print a long key. If the key is empty, the record would publish an empty key, which receivers treat as revoked: turn on signing and wait for Bootstrapper to finish before going on.

```bash
cpcmd dkim:selector
cpcmd dkim:key
```

Then create `dkim.php` in `/usr/local/apnscp`. It adds the active selector's record to every domain that receives mail on the server and does not have the record yet, and stops if there is no key:

```php
<?php
    include __DIR__ . '/lib/CLI/cmd.php';

    $afi = \apnscpFunctionInterceptor::factory(\Auth::context(\Auth::get_admin_login()));
    $selector = $afi->dkim_selector();
    $key = $afi->dkim_key();
    if (!$key) {
        fatal("No key for selector %s. Enable DKIM signing and wait for Bootstrapper.", $selector);
    }

    (new \Opcenter\Dns\Bulk)->add(new \Opcenter\Dns\Record('_dummy_zone.com', [
        'name'      => "$selector._domainkey",
        'rr'        => 'TXT',
        'parameter' => "v=DKIM1; k=rsa; p=$key"
    ]), function (\apnscpFunctionInterceptor $afi, \Opcenter\Dns\Record $r) {
        // only domains that receive mail here and lack the record
        return $afi->email_transport_exists($r->getZone()) &&
            !$afi->dns_record_exists($r->getZone(), $r['name'], 'TXT');
    });
```

Run it with `env DEBUG=1 apnscp_php dkim.php`. Sites whose DNS ApisCP does not manage are skipped and need the record added by hand; see [Domains on third-party DNS](#domains-on-third-party-dns).

If something goes wrong, this script removes the selector's record from every mail domain:

```php
<?php
    include __DIR__ . '/lib/CLI/cmd.php';

    $afi = \apnscpFunctionInterceptor::factory(\Auth::context(\Auth::get_admin_login()));
    $selector = $afi->dkim_selector();

    (new \Opcenter\Dns\Bulk)->remove(new \Opcenter\Dns\Record('_dummy_zone.com', [
        'name'      => "$selector._domainkey",
        'rr'        => 'TXT',
        'parameter' => ''
    ]), function (\apnscpFunctionInterceptor $afi, \Opcenter\Dns\Record $r) {
        return $afi->email_transport_exists($r->getZone());
    });
```

::: tip Bulk DNS modifications
DNS records may be updated en masse, such as DMARC updates, using a simple PHP script. See [Bulk record management](DNS.md#bulk-record-management) in DNS.md.
:::
