---
title: Metrics
---

Metrics periodically log a variety of attributes about your server that can be used by ApisCP to support decision making. This system forms the distributed analytics portion of DAPHNIE: the Distributed Analytics and Predictive Hot, Naive Isostatic Economizer that performs transient server optimizations to help you squeeze the most out of your server.

## Enabling metrics

Metrics are enabled by default beginning in v3.1.40. Toggle collection with the *metrics.enabled* [Scope](Scopes.md), which sets *[telemetry]* => *enabled*, installs or removes the `metricscron` timer, and restarts ApisCP.

```bash
cpcmd scope:set metrics.enabled true
```

::: danger
Disabling metrics with `cpcmd scope:set metrics.enabled false` deletes **all** recorded metrics.
:::

Collection may be disabled for an individual site by setting *metrics*,*enabled*=0 on the account. `telemetry:enabled` reports whether collection is active for the current context.

TimescaleDB resource usage is controlled by *[telemetry]* => *memory_consumption* and *max_wal*, autodetected when empty. When *[telemetry]* => *autotune* is enabled (default), `timescaledb-tune` adjusts PostgreSQL memory and WAL on each TimescaleDB package update. `telemetry:version` reports the installed TimescaleDB version.

Metrics will begin collecting every cron cycle (*[cron]* => *resolution*) with the first collection occuring immediately. Data is stored in PostgreSQL using [TimescaleDB](https://timescale.com) in an efficient format. Data is periodically collapsed as it ages to reduce storage requirements.

Two metric types are logged: **value** and **monotonic**. Value can be any integer value. Monotonic must always be increasing or decreasing but not both. Uptime and network traffic are excellent examples of monotonic sequences.

## Querying

Built-in metrics cover Apache, system memory, MySQL, PHP, Rampart, and per-site cgroup usage (see [Resource enforcement](Resource%20enforcement.md#memory)). A few API commands are exposed to fetch metrics.

`telemetry:metrics(bool $extended = false)`: list all known metrics by attribute. *$extended* includes metric metadata.

`telemetry:has(string $metric)`: metric is registered.

`telemetry:get(string|array $attr, ?int $siteid)`: get the last recorded value for a metric. The metric must have been logged within the last 12 hours.

`telemetry:range(string|array $attr, int $beginTs, ?int $endTs, ?int $siteid, bool|string $sum = true)`: fetches all recorded values between *$beginTS* and *$endTS*. Specifying 0 for *$beginTS* will fetch all records since recording began. A negative *$beginTS* is relative to now, e.g. -86400 for the last day. *$sum* controls whether records are rolled up into a sum/average (monotonic/value).

`telemetry:interval(string|array $attr, int $beginTs, ?int $endTs, ?int $siteid, int $size = 86400)`: aggregate values into *$size* second buckets. Value metrics are averaged; monotonic metrics are summed as deltas. *$size* should not be smaller than *[cron]* => *resolution*.

`telemetry:histogram(string|array $attr, int $beginTs, ?int $endTs, ?int $siteid, int $buckets = 5, int $min = 0, int $max = 1024)`: distribute values between *$min* and *$max* into [2, 50] buckets.

Site Administrators may call `metrics`, `has`, `get`, `range`, `interval`, and `histogram`; *$siteid* is implied by the account. All remaining commands are restricted to the Appliance Administrator.

```bash
# Average memory used by site 12 in hourly windows over the last day
cpcmd telemetry:interval c-memory-used -86400 null 12 3600
```

## Storage

Metrics are periodically collapsed by `metricscron.service`, triggered daily by `metricscron.timer`. Each metric type is compressed differently:

**Monotonic**: when collapsed, the *most recent* value is used.  
**Value**: when collapsed, the value is averaged over the collapse window.  

::: warning
Using the most recent value for monotonic series causes the oldest timestamp to shift on collapse. Zero-valued samples are discarded when collapsed.
:::

Collapse windows are tiered. *[telemetry]* => *compression_threshold* lists age thresholds and *[telemetry]* => *compression_chunk* the corresponding window applied to data older than each threshold. Both lists must have the same number of entries. Larger windows require less storage but lose details. Once compressed, all data points in that window are replaced by a single data point.

| Data older than | Collapsed into |
| --------------- | -------------- |
| 2 days          | 5 minutes      |
| 7 days          | 1 hour         |
| 1 month         | 4 hours        |

Metrics older than *[telemetry]* => *retention_ttl* (default "1 year") are deleted. *[telemetry]* => *merge_duplicates*, disabled by default, additionally drops consecutive collapsed records that repeat the previous value.

Additionally, **archival compression** may be enabled for data older than 48 hours via *[telemetry]* => *archival_compression*. Archival compression formats data as a contiguous segments in PostgreSQL that *may not* be altered (INSERT, DELETE, UPDATE) without first decompressing all data. Data may be removed while in archival compression. `telemetry:decompress-all` synchronously inflates all archived chunks. Once updated, enable compression once again using `telemetry:reinitialize-compression`. Chunks are archived in batches of *[telemetry]* => *archival_chunk_size* (default 100); lower this value if metricscron reports "too many range table entries".

```bash
# Show metric storage usage
cpcmd telemetry:db-usage
# Show metric archival compression usage
cpcmd telemetry:db-compression-usage
# TimescaleDB chunk statistics
cpcmd telemetry:chunks
# Remove all records for a metric
cpcmd telemetry:drop-metric mymetric
```

::: tip
Archival compression is useful when hosting hundreds of sites, but also requires decompression before a site may be safely removed. This can add several seconds to a `DeleteDomain` task, which is unacceptable overhead when invoked manually. If enabling archival compression, be sure to configure periodic account removals via **opcenter.account-cleanup** [Scope](Scopes.md) that automatically removes suspended accounts in batch suspended more than *n* days ago.
:::

## Adding metrics

Use `config/custom/boot.php` to add anonymous metrics on the fly. First, ApisCP needs to be made aware of the metric namespace through preloading.

```php
<?php declare(strict_types=1);
    // config/custom/boot.php
    apnscpFunctionInterceptor::register(
        Mymetric::class,
        '@custom/Mymetric.php'
    );
    \Daphnie\MetricBroker::register(Mymetric::class, 'mymetric');
```

:::tip
**@custom** is a path alias to config/custom/
:::

::: warning
Metric attributes are named automatically from the class. 'mymetric' may be safely omitted from this example as it is the implied name. If you intend on using a different attribute name, this metric must be explicitly referenced.
:::

```php
<?php declare(strict_types=1);
	// config/custom/Mymetric.php
    class Mymetric extends \Daphnie\Metric
    {
        public function getLabel(): string
        {
            return 'Accumulated time';
        }

        public function getType(): string
        {
            return \Daphnie\Metric::TYPE_MONOTONIC;
        }
        
        public function metricAsAttribute(): string {
            // if metric attr were named anything other than 'mymetric'
            // this would need to return that name
            return parent::metricAsAttribute();
        }
    }
```

"mymetric" is now a registered metric, but it needs to collect data to be useful. Two approaches exist to log data, explicitly or implicitly. 

### Explicit metric logging

Let's say we have a custom [surrogate module](../PROGRAMMING.md#extending-modules-with-surrogates). Create a new API method called logit(), being mindful to add module permissions in the `$exportedFunctions` property.

```php
public function logit(): void
{
    if (!TELEMETRY_ENABLED) {
        return;
    }

    $attr = (new Mymetric())->metricAsAttribute();
    $collector = new \Daphnie\Collector(PostgreSQL::pdo());
    // add parameters: attribute name, optional site ID, integer value
    $collector->add($attr, null, time());
}
```

:::tip
Placing collection inside `_cron()` allows it to periodically collect data (see *[cron]* => *resolution* [Tuneable](Tuneables.md)).
:::

```bash
cpcmd mymodule:logit
# Now get the last recorded metric value
cpcmd telemetry:get mymetric
# Add a 10 second wait...
sleep 10
cpcmd mymodule:logit
# Get accumulated time in seconds, ~10
cpcmd telemetry:range mymetric 0
```

### Implicit metric logging

The `AnonymousLogging` interface can be bolted onto the metric to run whenever `telemetry::_cron()` runs. This provides a less invasive means of logging data. Let's adapt the previous examples by altering `boot.php` and `Mymetric`:

```php
// config/custom/boot.php
\Daphnie\Collector::registerCollection(Mymetric::class, 'mymetric');
```

```php
<?php declare(strict_types=1);
	// config/custom/Mymetric.php
	class Mymetric extends \Daphnie\Metric implements \Daphnie\Contracts\AnonymousLogging
	{
		public function getLabel(): string
		{
			return 'Accumulated time';
		}

		public function getType(): string
		{
			return \Daphnie\Metric::TYPE_MONOTONIC;
		}

		public function metricAsAttribute(): string
		{
			// if metric attr were named anything other than 'mymetric'
			// this would need to return that name
			return parent::metricAsAttribute();
		}

		public function log(\Daphnie\Collector $collector): bool
		{
			$collector->add($this->metricAsAttribute(), null, time());

			return $collector->sync();
		}
	}
```

Check back after 10 minutes and the sum will change,

```bash
cpcmd telemetry:range mymetric 0
```

