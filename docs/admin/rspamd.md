# rspamd

rspamd can operate in a few flavors depending upon the number of servers you have, how much memory you can set aside, and whether you can trust the data fed into the system.

All commands use `cpcmd`  to interact with ApisCP's API. All commands assume you're up-to-date with ApisCP via `upcp`. After running the sequence of commands, run `upcp -b` to run [Bootstrapper](Bootstrapper.md).

For the less attentive variety `cpcmd scope:set system.integrity-check 1` performs the same operation as `upcp -b` but sends an email digest to the [admin email](https://hq.apiscp.com/apnscp-3-0-beta-released/#bootstrapper-job-support) upon completion.

## Single-server scanning with local Redis

This is the default mode that unlocks all capabilities including greylisting, conversational whitelisting, fuzzy matches, user settings and neural learning. Redis runs as a separate service, `redis-rspamd`, listening on a UNIX socket in /var/lib/rspamd/redis (/var/lib/rspamd/valkey on RHEL 10, which ships Valkey). Its memory is capped at 50% of system memory (256 MB with `has_low_memory`).

```bash
cpcmd scope:set mail.spam-filter rspamd
```

Setting `rspamd_enabled` to true while SpamAssassin remains the spam filter instead runs rspamd in [piggyback mode](Mail.md#selection).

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

In piggyback mode, rspamd learns from SpamAssassin's verdict on each delivered message: messages scoring at least `rspamd_piggyback_learn_spam_threshold` (7.0) are learned as spam and those scoring at most `rspamd_piggyback_learn_ham_threshold` (-0.5) as ham. In standalone mode rspamd autolearns using `rspamd_autolearn_threshold` (`[-2.5, 10]`). Set it to `false` to disable autolearning. Depending upon mail volume this may take a few hours to a few weeks to develop a healthy model. You can jumpstart this by feeding your existing mail or by using readily available corpuses... corpii... [Corp Por](https://uo.stratics.com/content/basics/spells_archive.shtml)?

`rspamc learn_ham` and `rspamc learn_spam` will snarf the mailboxes it's fed learning all messages as ham (non-spam) or spam respectively.

```bash
# Learn every message in a Maildir folder as spam
find /home/virtual/site1/fst/home/user/Mail/.Spam/cur -type f -print0 | xargs -0 rspamc learn_spam
```

Mail delivered to the local aliases `learn_spam` and `learn_ham` is piped to `rspamc` as well. These aliases exist while rspamd is enabled, and the `site_blackhole` alias points to `learn_spam` when rspamd is the spam filter.

### Corpus list

- [Enron corpus](https://www.cs.cmu.edu/~./enron/) (ham)
- [Enron spam corpus](http://nlp.cs.aueb.gr/software_and_datasets/Enron-Spam/index.html) (spam)

### Mailbox method

apnscp supports automatic learning by dragging email into and out of your "Spam" IMAP folder. Mail dragged out is automatically learned as ham. Mail dragged in is learned as spam. By default the Trash folder *is not* used to designate spam as some users have a tendency to delete read messages; this would greatly pollute its learned data.

You can enable learning mail sent to Trash as spam with the following:

```bash
cpcmd scope:set cp.bootstrapper dovecot_learn_spam_folder '{{ dovecot_imap_root }}Trash'
```

:::: details Jinja templates
::: v-pre
`{{ ... }}` is a Jinja construct used to denote variable expansion in Bootstrapper and must be included. By default the IMAP prefix is "INBOX.".
:::
::::

See [Dovecot.md](Dovecot.md#training-email) for additional learning behavior.

## Action thresholds

Actions are evaluated in order of score. Values differ depending upon whether rspamd is the spam filter (standalone) or piggybacking SpamAssassin.

| Action          | Standalone | Piggyback | Variable                                                 |
| --------------- | ---------- | --------- | -------------------------------------------------------- |
| Greylist        | 4          | 10        | `rspamd_greylist_score`, `rspamd_greylist_piggyback_score` |
| Rewrite subject | 8          | not rewritten | `rspamd_rewrite_subject_score`, set by `mail.spam-threshold` when rspamd is the spam filter |
| Reject          | 20         | 25        | `rspamd_reject_score`, `rspamd_reject_piggyback_score`     |

![rspamd verdicts](./images/rspamd-verdicts.svg)

Rejected mail is refused during the SMTP session. Greylisted senders are asked to retry after `rspamd_greylist_timeout` (300 seconds). Once a sender retries, it is remembered for `rspamd_greylist_expire` (5 days). Senders that fail DMARC with a reject policy are rejected. Set `rspamd_dmarc_reject` to false to quarantine these messages instead. Greylisting requires Redis.

Messages that pass rspamd are delivered with `X-Spam-Flag` and `X-Spam-Score` headers. [maildrop](LDA.md) uses these headers to file mail into the Spam folder or discard it according to `mail.spam-deletion-threshold`.

## Outbound filtering

rspamd runs as a milter for both inbound SMTP and mail submitted locally through sendmail or PHP's `mail()` (`rspamd_filter_outbound`). Authenticated senders are rate-limited per username with a bucket of `rspamd_max_24h_email` (4000) messages that drains at `rspamd_max_1h_email` (1000) messages per hour. RBL checks are skipped for authenticated users.

```bash
cpcmd scope:set cp.bootstrapper rspamd_max_24h_email 10000
cpcmd scope:set cp.bootstrapper rspamd_max_1h_email 2500
upcp -sb mail/rspamd
```

## Web interface

rspamd's web interface is available to the administrator under **Mail** > **rspamd** in the panel. The controller listens on 127.0.0.1:11334. Its password is managed by ApisCP and may be changed with `cpcmd spamfilter:set-controller-password NEWPASSWORD`.

## Additional tuneables

| Variable                          | Default | Purpose |
| --------------------------------- | ------- | ------- |
| `rspamd_worker_process_count`     | 1       | Normal worker processes. Raise on servers with many CPUs |
| `rspamd_fuzzy_worker_process_count` | 1     | Fuzzy hash worker processes |
| `rspamd_logging_level`            | info    | Log verbosity |
| `rspamd_use_spamassassin_rules`   | false   | Load SpamAssassin rulesets into rspamd. Suitable for low volume |
| `rspamd_enable_neural_training`   | true with Redis | Neural network learning. CPU intensive |
| `rspamd_experimental`             | false   | Install from rspamd's experimental repository |

Additional rspamd module settings may be merged in with `rspamd_XXX_custom_config` dictionaries, where XXX is the name of the managed file in /etc/rspamd/local.d without ".conf", e.g. `rspamd_neural_custom_config` for neural.conf or `rspamd_actions_custom_config` for actions.conf.

## DKIM signing
**New in 3.2.20**

DKIM provides envelope and sender integrity by supplying a cryptographic fingerprint of the message that is easy to verify but difficult to reproduce without knowing the private key. DKIM works similarly to SSL/TLS used to encrypt web traffic.

![DKIM process](./images/dkim-overview.svg)

Two components are required for DKIM:
- valid DNS TXT record named as `<SELECTOR>._domainkey`
- `DKIM-Signature` header that stores a signature of one or more headers in their original form

A **selector** may be any alphanumeric sequence of 1 to 16 characters. Selector names are encoded in `DKIM-Signature` as the `s=` parameter. A default selector named `dkim` is used. A new selector may be created using `dkim:roll($selector = null)` *omitting selector adds a digit to the selector name*. Rolling a selector creates a new selector, but does not delete the previous selector. This previous selector may be expired (deleted from DNS) using `dkim:expire($selector)`. The active selector cannot be expired.

A single server-wide key signs mail for all domains; per-site keys are not supported. Only the administrator may roll or expire it. Sites may use `dkim:key` and `dkim:selector` to view the public key and active selector, and `dkim:enable` or `dkim:disable` to add or remove the DKIM record from their DNS zones.

Selectors should be rotated periodically - every 6 months at most and previous selectors should be expired after 7 days.

DKIM requires rspamd, which can work cooperatively with [SpamAssassin](SpamAssassin.md) or independently.

```bash
# Switch exclusively to rspamd
cpcmd scope:set mail.spam-filter rspamd
# or enable rspamd in piggyback mode
cpcmd scope:set mail.rspamd-piggyback true
```

Next, enable DKIM signing. Once DKIM is configured for the server, setup a DKIM key for all participating sites using `dkim:roll`.

```bash
cpcmd scope:set mail.dkim-signing true
sleep 5
# Wait for ansible-playbook to complete
while pgrep -f ansible-playbook ; do sleep 1 ; done
# Enabling debug shows batch operation
env DEBUG=1 cpcmd dkim:roll DKIM2021
```
A new key will be created under `/var/lib/rspamd/dkim/global.DKIM2021.key`. To note, `global` is the domain name (special usage) and `DKIM2021` selector name.

::: tip Bulk DNS modifications
DNS records may be updated en masse, such as DMARC updates, using a simple PHP script. See [Bulk record management](DNS.md#bulk-record-management) in DNS.md.
:::
