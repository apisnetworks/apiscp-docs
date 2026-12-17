---
title: Dovecot
---

Dovecot is a combined IMAP, POP3, LDA, and sieve platform. ApisCP uses Dovecot for its IMAP and POP3 features with limited sieve support for training mail on IMAP folder transfer.

Dovecot may be enabled or disabled using the `mail.enabled` [Scope](Scopes.md). This Scope toggles the entire builtin mail stack, including inbound SMTP, webmail, and firewall ports, not just Dovecot. See [Mail.md](Mail.md#providers).

```bash
cpcmd scope:set mail.enabled true
```

## Access

IMAP and POP3 access is governed by PAM. listfile authorization in siteXX/fst/etc/<SERVICE\>.pamlist requires that the named user to be listed to permit access. A user **must be listed** in its respective service file, i.e. `imap.pamlist` and `pop3.pamlist`.

Passwords are sourced from siteXX/fst/etc/shadow as with all services. When SSL is enabled for an account, use port 993 or 995 for IMAPS/POP3S respectively. Any domain attached to an SSL certificate may be used as the mail server name. See [Accessing e-mail](https://kb.apnscp.com/email/accessing-e-mail/) in the client KB.

## Enabling compression

Dovecot supports reading compressed mail by default. Dovecot can additionally be configured to compress mail it generates, such as sent messages by setting `dovecot_enable_zlib_storage=true`.

```bash
cpcmd scope:set cp.bootstrapper dovecot_enable_zlib_storage true
upcp -sb mail/configure-dovecot
```

Note, in doing so, it is no longer possible for `sa-learn` or `rspamc` to read these messages without decompressing. Moreover, [maildrop](LDA.md) does not perform compression prior to delivery. A separate filter rule to compress mail on delivery can be added to [siteXX/fst/etc/maildroprc](../CONVENTIONS.md) for existing accounts as well as `/usr/local/apnscp/storage/opcenter/filelists/siteinfo/etc/maildroprc`, the template copied into new accounts, with the following rule:

```
xfilter "gzip -c"
```

## Training email

Removing messages from the **Spam** folder automatically learns as ham (non-spam). Sending messages to the **Spam** folder automatically learns as spam. Learning is triggered by IMAP COPY/MOVE through Dovecot's imapsieve plugin and is handled by:

- rspamd: `rspamc learn_spam` or `rspamc learn_ham` against the rspamd controller (127.0.0.1:11334)
- SpamAssassin: `sa-learn --spam` or `sa-learn --ham`. When `spamassassin_global` is true (default), all accounts train a single "global" Bayes database.

![IMAP spam training](./images/imap-spam-training.svg)

A few behaviors to note:

- Moving a message from **Spam** to **Trash** is *not* learned as ham.
- When learned as ham, the "[SPAM] (score)" subject prefix is removed (`dovecot_strip_spam_rewrite`).
- Learning is skipped while the 1-minute load average is at or above `dovecot_learn_load_limit`, which defaults to 2x the CPU count.

These mailbox names may be reconfigured using `dovecot_learn_spam_folder` and `dovecot_learn_ham_folder`. Both default to `INBOX.Spam`.

```bash
# Messages moved into this folder are learned as spam
cpcmd scope:set cp.bootstrapper dovecot_learn_spam_folder "{{ dovecot_imap_root }}Junk"
# Messages removed from this folder are learned as ham
cpcmd scope:set cp.bootstrapper dovecot_learn_ham_folder "{{ dovecot_imap_root }}Junk"
# Rebuild configuration
upcp -sb mail/configure-dovecot
```

::: v-pre
`{{ dovecot_imap_root }}` is required when setting either variable. It corresponds to the IMAP default namespace, `INBOX.`.
:::

## Tuneables

The following [Bootstrapper](Bootstrapper.md) variables are set with `cpcmd scope:set cp.bootstrapper VAR VALUE` followed by `upcp -sb mail/configure-dovecot`.

| Variable                       | Default | Purpose |
| ------------------------------ | ------- | ------- |
| `dovecot_imap_max_connections` | 25      | Maximum concurrent IMAP connections per username + IP address |
| `dovecot_per_process_limit`    | 512M    | Memory limit per Dovecot process. Raise for very large mailboxes |
| `dovecot_strict_ssl`           | false   | Refuse logins over unencrypted connections |
| `dovecot_secure_mode`          | true unless `has_low_memory` | Run each IMAP connection in its own process |
| `dovecot_use_hibernate`        | true    | Hibernate IDLE connections after `dovecot_hibernation_timeout` (10s) |
| `dovecot_quota_warnings`       | none    | List of storage percentages, e.g. `[85,95]`, that trigger a quota warning email. Do not use 100 |
| `dovecot_remote_archive`       | false   | Create a server-side **Archive** folder (`dovecot_folder_archive`) |
| `dovecot_utf8_mailboxes`       | false   | Store folder names as UTF-8 instead of modified UTF-7 |
| `dovecot_enable_compress`      | false   | Enable IMAP COMPRESS=DEFLATE. Breaks IDLE in Dovecot 2.3 |

Default folders, **Drafts**, **Sent**, **Spam**, and **Trash**, are created and subscribed automatically. `dovecot_mailbox_template` controls this layout.

TLSv1.0 and TLSv1.1 are disabled by default. Enable them for legacy clients with `cpcmd scope:set mail.insecure-ssl true`.
