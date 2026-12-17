# Maps

Maps provide a primary means for quick lookup on important account metadata. Maps reside under `/etc/virtualhosting/mappings`. `domainmap.tch` for example is used with domain => site ID translation and is crucial to operation of ApisCP. Some maps, such as `domainmap`, also have a compiled `.tch` counterpart generated from the plain-text map.

Maps are derived from service parameters and are updated automatically when an account is created, edited, or deleted.

| Map               | Service parameter       |
| ----------------- | ----------------------- |
| domainmap         | siteinfo,domain         |
| apache.domainmap  | apache,webserver        |
| billing.domainmap | billing,invoice         |
| billing.parentmap | billing,parent_invoice  |
| cgroup.parentmap  | cgroup,delegator        |
| ipmap             | ipinfo,ipaddrs          |
| mysql.prefixmap   | mysql,dbaseprefix       |
| mysql.usermap     | mysql,dbaseadmin        |
| pgsql.prefixmap   | pgsql,dbaseprefix       |
| pgsql.usermap     | pgsql,dbaseadmin        |
| ssh.portmap       | ssh,port_index          |
| reseller          | reseller,id             |
| whitelist         | rampart,whitelist       |

## Recovering maps

If at any point a map becomes corrupted or for integrity checks, run `scripts/mapCheck.php`. `check`, the default mode, reports inconsistencies without making changes.

```bash
cd /usr/local/apnscp/bin/
# Look for missing records
./scripts/mapCheck.php check
# Add missing records
./scripts/mapCheck.php rebuild
```

In addition to repairing maps, `rebuild` recompiles `domainmap.tch`, removes dangling site links in `/home/virtual` and orphaned HTTP configuration, reconciles the *siteinfo* records in PostgreSQL, recreates missing account groups and administrative users, and deletes partially created sites that lack account metadata.

A recovered map will provide the minimal environment to successfully delete a failed site addition, should it fail to delete entirely.

::: danger
Additional issues may persist after rebuilding your map. It is strongly encouraged then to validate HTTP configuration reloads without incident using `htrebuild` as well as configuring service alerts in [Argos](Monitoring.md).
:::
