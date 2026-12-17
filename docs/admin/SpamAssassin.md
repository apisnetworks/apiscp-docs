---
title: SpamAssassin
---

[SpamAssassin](https://spamassassin.apache.org) is a mature and accurate spam filter built on Perl. For low volume usage, SpamAssassin is recommended over rspamd as it demonstrates high accuracy in low volume, homogeneous scenarios.

SpamAssassin can be enabled by setting `mail.spam-filter` to `spamassassin`. This is the default filter on new installations (`spamfilter` in Bootstrapper).

```bash
cpcmd scope:set mail.spam-filter spamassassin
```

## SpamAssassin or rspamd?

|                      | SpamAssassin                                      | rspamd                                              |
| -------------------- | ------------------------------------------------- | --------------------------------------------------- |
| Filtering stage      | After queue, during local delivery by [maildrop](LDA.md) | Before queue, during the SMTP session         |
| Rejects spam at SMTP | No. Spam is filed or discarded silently           | Yes, at `rspamd_reject_score`                       |
| Scan time            | Seconds per message                               | Fraction of a second per message                   |
| Outbound filtering   | No                                                | Yes, including per-user rate limits                |
| DKIM signing         | No                                                | Yes                                                 |
| Memory               | spamd children                                    | rspamd + Redis (~75-100 MB additional)             |
| Learning             | Bayes, per-user or global                         | Bayes, neural, fuzzy hashes (Redis-backed)         |

The two may be combined: with SpamAssassin as the spam filter, [rspamd piggyback mode](Mail.md#selection) adds DKIM signing, outbound filtering, and passive learning from SpamAssassin's verdicts. See [Mail.md](Mail.md#spam-filters) for a more detailed comparison.

## Delivery pipeline

SpamAssassin runs as the `spamassassin` systemd service (spamd), which is monitored by [Argos](Monitoring.md). Messages are handed to it by each account's maildrop filter, siteXX/fst/etc/maildroprc, through `spamc -u $LOGNAME`. Only messages smaller than `spamassassin_scan_threshold` (524288 bytes) are scanned.

After scanning, flagged messages at or above the deletion threshold (`mail.spam-deletion-threshold`, default 7) are discarded. Flagged messages below it are delivered to the account's **Spam** folder. See [LDA.md](LDA.md#default-maildrop-filter).

Changing the scan size requires rewriting each account's filter:

```bash
cpcmd scope:set cp.bootstrapper spamassassin_scan_threshold 1048576
env BSARGS="--extra-vars=force=yes" upcp -sb mail/maildir
```

SpamAssassin has a limited number of scanning slots. To keep one inundated mailbox from monopolizing them, Postfix waits `postfix_local_delivery_delay` (3s) between deliveries to the same recipient when SpamAssassin is active.

## Configuration

System-wide configuration resides in /etc/mail/spamassassin/local.cf. Bootstrapper manages `required_score` in this file, the score at which a message is flagged as spam and its subject rewritten. Change it with the `mail.spam-threshold` Scope (default 5), which sets `spamassassin_rewrite_subject_score`.

```bash
cpcmd scope:set mail.spam-threshold 6
```

Rules are updated periodically by the `sa-update.timer` systemd timer and compiled with `sa-compile` during installation. Users may adjust their own preferences, which are stored in ~/.spamassassin/user_prefs, from **Mail** > **Spam Filter** in the panel.

| Variable                          | Default | Purpose |
| --------------------------------- | ------- | ------- |
| `spamassassin_rewrite_subject_score` | 5   | `required_score` in local.cf |
| `spamassassin_scan_threshold`     | 524288  | Maximum message size in bytes to scan |
| `spamassassin_global`             | true    | IMAP training learns as user "global" (`sa-learn -u global`) instead of the mailbox owner |
| `spamassassin_enable_spamd_tell`  | true    | Start spamd with `--allow-tell` (`-l`) |

## Training

Messages moved into or out of the **Spam** folder over IMAP are learned as spam or ham with `sa-learn`. See [Dovecot.md](Dovecot.md#training-email). Bayes requires a minimum of 200 spam and 200 ham messages before it contributes to scores. A spam trap address may be fed to SpamAssassin as described in [LDA.md](LDA.md#creating-a-spam-trap).
