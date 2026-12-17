# Resource enforcement

Before discussing resource enforcement, a preface on **load average** is necessary, or more pedantically: *run-queue size* (both are used interchangeably). Run-queue size is the total amount of work parcels enqueued across all logical processors at any given instance. For example, if there are 4 logical processors bound to a server it means - assuming equal assignment - that each logical processor is processing 1 parcel of work and 3/4 have another parcel of work immediately behind it. Parcels compute on the microsecond scale, so momentary spikes - what's reported as a 1-minute load average - only indicate there's a spike and nothing more. A 15-minute load average paints a better picture of the typical server load, which can potentially hint at deeper issues such as insufficient hardware.

Logical processors are the number of processors listed in `/proc/cpuinfo`. ApisCP precomputes this number on start and applies it to any CPU calculations (as well as user hz).

::: tip
This section covers per-site aggregate resources. For per-process see [Process limits](Limits.md).
:::

## Control groups

CPU, memory, IO, and process limits are enforced by control groups ("cgroups"). Each site with *cgroup*,*enabled*=1 is assigned a group named after its site identifier, `siteXX`. Both cgroup hierarchies are supported:

|                | cgroup v1                          | cgroup v2 (unified)                         |
| -------------- | ---------------------------------- | ------------------------------------------- |
| Platforms      | EL8                                | EL8, EL9, EL10 (EL9+ are v2 only)           |
| Group path     | `/sys/fs/cgroup/CONTROLLER/siteXX` | `/sys/fs/cgroup/siteXX`                     |
| IO controller  | blkio                              | io                                          |
| Freezer        | *freezer* controller               | `cgroup.freeze`, always available           |
| [Delegation](#delegative-authority) | —             | Supported                                   |

New installations on EL8 and newer use cgroup v2 (`cgroup_unified_hierarchy` Bootstrapper setting). EL8 servers provisioned under cgroup v1 retain v1 until switched. To check the active hierarchy:

```bash
cpcmd cgroup:version
# Reports "cgroup2fs" on v2, "tmpfs" on v1
stat -fc %T /sys/fs/cgroup
```

An EL8 server may be switched using the *cgroup.version* [Scope](Scopes.md). Group configuration in `/etc/cgconfig.d/` is removed, the `system/cgroup` role runs, and the server reboots to apply the `systemd.unified_cgroup_hierarchy` kernel argument. Once back online rebuild all groups:

```bash
cpcmd scope:set cgroup.version 2
# After reboot
EditDomain --reconfig --all
```

Group parameters are persisted in `/etc/cgconfig.d/siteXX.conf` and applied on boot by `cgconfig.service`. `cpcmd -d domain.com cgroup:get-limits` lists the limits for a site; `cgroup:get-usage CONTROLLER` reports usage for one of the controllers listed by `cgroup:get-controllers`.

::: tip Kernel requirements
cgroup v2 on 5.0 to 5.7 kernels lacks root-level `memory.stat` and `cpu.stat` counters; server-wide usage is approximated from procfs. Peak memory tracking (`memory.peak`) requires kernel 5.19 or newer and is unavailable on stock EL8 and EL9 kernels. See [Kernel](Kernel.md).
:::

### Service parameters

All limits reside in the *cgroup* [service class](Plans.md). Defaults below are from the *basic* plan.

| Parameter   | Units                     | Default | Remarks                                                       |
| ----------- | ------------------------- | ------- | ------------------------------------------------------------- |
| enabled     | 0 or 1                    | 1       | 0 exempts the site from all cgroup limits.                    |
| memory      | MB                        | 512     | Empty or 0 is unlimited. Capped at total system memory.       |
| cpuweight   | [1, 1000]                 | 100     | See [Weighting usage](#weighting-usage).                      |
| cpu         | seconds per 24 hours      | 2000    | Tracked, not enforced. See [Limiting cumulative usage](#limiting-cumulative-usage). |
| cpupin      | CPU index or list         | —       | Requires *cpuset* controller. See [Pinning](#pinning).        |
| proclimit   | tasks                     | 100     | Threads and processes. Values under 100 generate a warning.   |
| io          | MB per 24 hours           | 4096    | Informational, not enforced.                                  |
| ioweight    | [10, 1000]                | 100     | Requires BFQ. See [IO](#io).                                  |
| readbw, writebw | MB/s, [0, 4096]       | 100     | 0 is converted to unlimited.                                  |
| readiops, writeiops | IOPS, [0, 4096]   | —       | Optional.                                                     |
| delegator   | site or reseller group    | —       | cgroup v2 only. See [Delegative authority](#delegative-authority). |

## Storage

Storage is tracked using native quota facilities of the operating system. XFS and Ext4 [filesystems](Filesystem.md) are supported, which provide equivalent tracking abilities. This tracking facility is called a "quota". Quotas exist as **hard** and **soft**. 

An account may not exceed its **hard quota** whereas a **soft quota** disposition is at the discretion of the application: it may be simply advisory or fail.

File data is allocated in **blocks**. Each block is 4 KB. Files must always occupy the entire block size even if there is insufficient data to cover the 4 KB block. Thus a 7 KB file may appear as 7 KB on disk, but is charged for 8 KB of storage by the operating system.

::: details
`repquota -ua | sort -n --key=3` will show all files belonging to users ordered by size. Each number, with the exception of 0, is in KB and will always be perfectly divisible by the filesystem block size, 4 KB.
:::

::: tip
Storage quotas are controlled by *quota* service name in the *diskquota* [service class](Plans.md). Units are set by *diskquota*,*units* (default MB).
:::

### Storage amnesty

`diskquota:amnesty` temporarily raises a site's storage quota by *[quota]* => *storage_boost* (default 2x) for *[quota]* => *storage_duration* seconds (default 43200, 12 hours). Site Administrators may request amnesty once every *[quota]* => *storage_wait* seconds (default 2592000, 30 days); the last request is recorded in *diskquota*,*amnesty*. Administrators may grant amnesty to any site without the waiting period.

```bash
cpcmd diskquota:amnesty domain.com
```

### inode quotas

Before discussing inode quotas, let's talk about an inode. inodes provide metadata about files. They don't contain file data, but instead information about the file or directory or device. inodes have a fixed size, typically 256 or 512 bytes each. With XFS and cyclic redundancy checks - a blessing for ensuring data integrity - these inodes are always 512 bytes. Ext4 uses 256 byte inodes by default.

Large inode sizes means that more information about a file. File size, creation time, modification time, owner, group are mandatory attributes one would find in an inode. Additional attributes include access control lists, granular access rights to a file; extended attributes, arbitrary data about a file; and SELinux security contexts, used by a separate subsystem that defines unambiguous operational boundaries of a file. 

*File names are not included* in an inode, but instead a **dentry**, which is another storage block that contains information about what file names it contains as well as its inode structures. Each dentry is stored in multiples of 4 KB.

***Bringing this together:***

For a directory consisting of 2 files, a 4 KB and 7 KB file: the total size charged for these 3 storage items is 4 KB (directory) + 4 KB (file) + 8 KB (file). These would create 3 inodes that are not directly charged to the account's storage quota but are still stored in the filesystem responsible for approximately 1.5 KB of additional storage. These files would instead be charged to the **inode quota**.

:::tip
Inode quotas are controlled by *fquota* service name in the *diskquota* [service class](Plans.md).
:::

Doing some quick math, the maximum number of files a 40 GB would allow for is approximately 9,320,675 1 byte files - still quite a bit.  
![quota-inode minimums](./images/quota-inode-minimum.png)

::: details
A zero byte file doesn't generate a 4 KB block of file storage, but still generates an inode. This is why *1 byte* is intended instead of *0 bytes*.
:::

The maximum number of inodes on XFS is 2^64. The maximum number of Ext4 is 2^32. You could fill up an XFS server with 9.3 million 1 byte files every second for 62,000 years before reaching its limit!

Ext4 on the other hand wouldn't last 10 minutes, assuming you could find a process to generate 9.3 million files every second. 

In either situation you're liable to run out of storage before inodes. On XFS systems, 2^64 inodes would require 8,388,608 PB of storage. 

*If you're on XFS, don't worry counting inodes.* 

### Project quotas
**New in 3.2.44**  

XFS supports a third quota tier, project quotas, which combine multiple filesystem paths into a unified quota. Aggregate usage may not exceed the project quota, both in blocks and inodes, resulting in complete utilization of resources. Reseller-backed accounts implicitly create a project prefixed with `group` while accounts may be individually assigned to a project. 

When an account is under a project quota, the available space is either the space remaining within the quota group or quota project, whichever is less. Quotas in such situations are reported as "dynamic" in [`site:get-account-quota`](https://api.apiscp.com/Site_Module.html#_get_account_quota).

#### Assigning projects

A project is created using `diskquota:project-create NAME`. Once a project is defined, sites may be assigned by modifying `diskquota`,`group`. Quotas are set, in KB, with `diskquota:project-set NAME BHARD IHARD [BSOFT] [ISOFT]` for blocks, inodes. `diskquota:projects` lists all projects and `diskquota:project-delete NAME` removes one. Project quotas require XFS, which may be checked with `diskquota:project-supported`.

```bash
cpcmd diskquota:project-create devsites
# Limit storage to 10 GB, 10000 inodes
cpcmd diskquota:project-set devsites $((10*1024*1024)) 10000
cpcmd diskquota:project-get devsites
EditDomain -c diskquota,group=devsites wordpress.dev
# Quota usage of wordpress.dev included within quota
cpcmd diskquota:project-get devsites
```

### XFS/Ext4 idiosyncrasies

On Ext4/Ext3 platforms, CAP_SYS_RESOURCE allows bypass of quota enforcement. XFS does not honor quota bypass if a user or process has CAP_SYS_RESOURCE capability set. Thus it is possible for services that require creation of a file and are either root or CAP_SYS_RESOURCE to fail upon creation of these files. Do not sgid or suid a directory that may cause an essential service to fail on boot if quotas prohibit it, such as Apache.

It is possible to disable quota enforcement on xfs while counting usage using `xfs_quota`:

```bash
# findmnt just resolves which block device /home/virtual resides on
xfs_quota -xc 'disable -ugv' "$(findmnt -n -o source --target /home/virtual)"
```

This affects quota enforcement globally, so use wisely. Likewise don't forget to enable,

```bash
xfs_quota -xc 'enable -ugv' "$(findmnt -n -o source --target /home/virtual)"
```

### Quota ghosting

Deleting, then recreating a site may refer to the old usage figures for a brief time. Flushing the filesystem cache immediately will allow for these quota values to update.

```bash
echo 3 > /proc/sys/vm/drop_caches
```

## Bandwidth

Bandwidth is tallied every night during logrotation. Logrotation runs via `/etc/cron.daily/logrotate`. Its start time may be adjusted using *cron.start-range* [Scope](Scopes.md). A secondary task, `bwcron.service` runs every night at 12 AM server time (see *system.timezone* Scope). Enforcement is carried out during this window. Disposition is configured by the *[bandwidth]* [Tuneable](Tuneables.md). The following table summarizes several options.

| Parameter  | Description                                                  |
| ---------- | ------------------------------------------------------------ |
| resolution | For archiving; bandwidth is rounded down and binned every n seconds. Smaller resolutions increase storage requirements. Default 180. |
| stopgap    | Bandwidth stopgap expressed in percentage. 100 suspends a site when it's over allotted bandwidth. Default setting, 125, suspends the site when it has exceeded 125% its bandwidth. 95 would suspend a site when it's within 5% of its bandwidth quota. 0 disables enforcement. Sites suspended for overage are unsuspended automatically on bandwidth rollover. |
| notify     | Bandwidth notification threshold expressed in percentage. Default 90. As a sanity check, notify <= stopgap. Setting 0 would effectively notify every night. |

An email is sent to the customer every night informing them of overage. This template located in `resources/views/email/bandwidth` may be customized using typical ApisCP [customization](Customizing.md) rules. 

## Memory

Memory is a misunderstood and complex topic. [linuxatemyram.com](https://www.linuxatemyram.com/) addresses many surface complaints with free memory in a healthy system that are unfounded. cgroup memory accounting doesn't stray from this complexity. Before discussing technical challenges in accounting (and CoW semantics), let's start with some basics.

```bash
# Set ceiling of 512 MB for all processes
EditDomain -c cgroup,memory=512 domain.com
# Switch to domain.com account
su domain.com
# Generate up to 512 MB, some memory is reserved by the shell
yes | tr \\n x | head -c $((512*1024*1024)) | grep n
# Once memory has been reached, process terminates with "Killed"
```

A site may consume up to 512 MB of memory before the OOM killer is invoked. When an OOM condition is reached, further memory allocation fails, event logged in the memory controller, and offending application ends abruptly. Under cgroup v2 the limit is written to `memory.max` and OOM events are counted in `memory.events`:

```bash
cat /sys/fs/cgroup/site133/memory.max /sys/fs/cgroup/site133/memory.events
```

`dmesg` notes an OOM killer invocation on the process. The following is from a cgroup v1 system; v2 output is similar,

```txt{1,2,3}
[2486967.059804] grep invoked oom-killer: gfp_mask=0xd0, order=0, oom_score_adj=600
[2486967.059926] Task in /site133 killed as a result of limit of /site133
[2486967.059929] memory: usage 524288kB, limit 524288kB, failcnt 153
[2486967.059930] memory+swap: usage 525060kB, limit 9007199254740988kB, failcnt 0
[2486967.059932] kmem: usage 0kB, limit 9007199254740988kB, failcnt 0
[2486967.059933] Memory cgroup stats for /site133: cache:0KB rss:524288KB rss_huge:0KB mapped_file:0KB swap:772KB inactive_anon:31404KB active_anon:492884KB inactive_file:0KB active_file:0KB unevictable:0KB
[2486967.059957] [ pid ]   uid  tgid total_vm      rss nr_ptes swapents oom_score_adj name
[2486967.060381] [22040]     0 22040    51698     1729      57       10             0 su
[2486967.060384] [22041]  9730 22041    29616      971      14      322           600 bash
[2486967.060446] [25889]  9730 25889    27014       86      11        0           600 yes
[2486967.060449] [25890]  9730 25890    27020      154      11        0           600 tr
[2486967.060452] [25891]  9730 25891    27016      166      11        0           600 head
[2486967.060455] [25892]  9730 25892   224814   130523     268        0           600 grep
[2486967.060459] Memory cgroup out of memory: Kill process 25892 (grep) score 710 or sacrifice child
[2486967.067494] Killed process 25892 (grep), UID 9730, total-vm:899256kB, anon-rss:521228kB, file-rss:864kB, shmem-rss:0kB
```

::: tip
"OOM" is an initialism for "out of memory". Killer is... a killer. OOM killer is invoked by the kernel to judiciously terminate processes when it's out of memory either on the system or control group.
:::	

Using [Metrics](Metrics.md), OOM events can be easily tracked. `cpcmd -d domain.com telemetry:get c-memory-oom` reports the latest OOM value for a site. A free-form query is also available that provides similar information for all sites against the PostgreSQL database, normally `appldb`.

```sql
SELECT 
	domain, 
	value, 
	MAX(ts) 
FROM 
	metrics 
JOIN 
	siteinfo USING (site_id) 
JOIN 
	metric_attributes USING (attr_id) 
WHERE 
	name = 'c-memory-oom' 
	AND 
	value > 0 
	AND 
	ts > NOW() - INTERVAL '1 DAY' 
GROUP BY (domain, value);

```

As an alternative, range can be used to examine the sum over a window.

`cpcmd telemetry:range c-memory-oom -86400 null 12`

::: details
`c-memory-oom` attribute is summed over the last day (86400 seconds) for site ID 12. `false` may be specified after site ID to list per record.
:::

When [telemetry](Metrics.md) is enabled, cgroup metrics are named `c-CONTROLLER-ATTRIBUTE` and are collected each cron cycle for every site plus the server as a whole (no site ID): `c-memory-used`, `c-memory-peak`, `c-memory-oom`, `c-cpuacct-usage`, `c-cpuacct-user`, `c-cpuacct-system`, `c-pids-used`, `c-blkio-bw-read`, `c-blkio-bw-write`, `c-blkio-bk-read`, and `c-blkio-bk-write`. Names are identical under cgroup v2 for continuity, although v2 uses the *cpu* and *io* controllers.

### Peak memory

Peak memory counters are reset every *[cgroup]* => *reset_peak* seconds (default 86400). A value of 0 retains peak usage until reboot. A Site Administrator may reset the counter for their site with `cgroup:reset-peak-memory`. Resetting under cgroup v2 requires kernel 5.19 or newer.

## CPU

CPU utilization comes in two forms: **user** and **system** (*real time* is the sum of user + system). User time is spent incrementing over a loop, adding numbers, or templating a theme. System time is when a process communicates with the kernel directly to perform a privileged function, such as opening a file, forking a process, or communicating over a network socket.

**User time** is raw processing, number crunching. In typical operation, user will always be an order of magnitude higher than system. 

`strace` (short for system trace) helps break down the **system calls** during a program's execution. Don't worry if it doesn't make sense yet, we'll walk through it. `time` allows us to see the proportion of user to system time during execution.

Let's look at a trivial example that checks filesystem attributes on / and increments a variable.

```bash
strace -c -- /bin/sh -c 'time  (let SUM=0; for i in $(seq 1 1000) ; do SUM+=$i ; stat / > /dev/null; done)'

real    0m2.231s
user    0m0.777s
sys     0m1.336s
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ----------------
 99.96    1.335815      667908         2         1 wait4
  0.01    0.000152          11        14           mmap
  0.01    0.000080          10         8           mprotect
  0.01    0.000073           9         8           open
  0.00    0.000049          12         4           read
  0.00    0.000031           4         8           close
  0.00    0.000029           2        16           rt_sigprocmask
  0.00    0.000024           3         7           fstat
  0.00    0.000024           2        10           rt_sigaction
  0.00    0.000022          11         2           munmap
  0.00    0.000016           3         5           brk
  0.00    0.000016          16         1           execve
  0.00    0.000011           6         2           stat
  0.00    0.000007           7         1         1 access
  0.00    0.000004           4         1           getrlimit
  0.00    0.000004           4         1           getpgrp
  0.00    0.000003           3         1           getpid
  0.00    0.000003           3         1           uname
  0.00    0.000003           3         1           getuid
  0.00    0.000003           3         1           getgid
  0.00    0.000003           3         1           geteuid
  0.00    0.000003           3         1           getegid
  0.00    0.000003           3         1           getppid
  0.00    0.000003           3         1           arch_prctl
  0.00    0.000000           0         1           rt_sigreturn
  0.00    0.000000           0         1           clone
------ ----------- ----------- --------- --------- ----------------
100.00    1.336381                   100         2 total
```
Each **system call** corresponds to an escalation in code that interacts with the kernel. `wait4` for example asks the kernel to wait until a process exits then return its exit code. `mmap` maps a text file into memory preferring to read it from memory instead of disk if possible. `fstat` asks the kernel to ask the hard drive to return what metadata it knows about a file and so on. The remaining *user* time is spent incrementing SUM by 1 and the loop counter.

### Weighting usage

Usage may be apportioned based on demand using `cgroup`,`cpuweight`. Weighting works on a scale from [1, 1000] with the default value 100 representing equal value. A legacy cgroup v1 *cpu.shares* value of 1024 is converted automatically to 100. CPU scheduling works on time slices with  *1 unit of time* split n ways between all competing tasks. Higher valued processes are given scheduling priority during this *unit of time*. A unit of time is completely arbitrary and dependent how quickly the CPU can process work.

![Sample CPU scheduling](./images/cpu-scheduling.svg)

*Given 1 unit of time, we see TASK A has a 1.5x weighting to TASK B + TASK C (independent). TASK D is weighted 0.5x. TASK A is weighted 3x more to TASK D.*

Let's convert this to `cgroup`,`cpuweight` parameters. TASK A comes from site1, TASK B from site2, TASK C from site3, and TASK D from site4:

```bash
EditDomain -c cgroup,cpuweight=150 site1
EditDomain -c cgroup,cpuweight=100 site2
EditDomain -c cgroup,cpuweight=100 site3
EditDomain -c cgroup,cpuweight=50 site4
```

That's it!

Impact can be evaluated real-time too. Take for example a pair of computationally intense processes. Its default cpuweight is 100. Evaluate the accumulated CPU time over 30 seconds. Decrease CPU weight, then re-evaluate.

![CPU example before cpuweight treatment](./images/cpu-top-before.png)

Assuming these tasks are from `site1`. You can get the cgroup group by checking `/proc/PID/cgroup`. The following example is from a cgroup v1 system, which reports usage in nanoseconds.

```bash
cat /proc/18446/cgroup 
# Note the cpuacct,cpu group is /site1
let x1=$(cat /sys/fs/cgroup/cpuacct/site1/cpuacct.usage)
sleep 30
echo $(($(cat /sys/fs/cgroup/cpuacct/site1/cpuacct.usage) - $x1))
# Reports 58993202755

# Apply CPU weighting treatment to give it 0.5x weighting
let x1=$(cat /sys/fs/cgroup/cpuacct/site1/cpuacct.usage)
sleep 30
echo $(($(cat /sys/fs/cgroup/cpuacct/site1/cpuacct.usage) - $x1))
# Reports 57876992031, 1.89% reduction in CPU usage over 30 seconds
```

On cgroup v2, `/proc/PID/cgroup` reports a single entry, `0::/site1`. CPU weight is written to `cpu.weight` and cumulative usage, in microseconds, is the `usage_usec` field of `cpu.stat`:

```bash
cat /sys/fs/cgroup/site1/cpu.weight
let x1=$(awk '/^usage_usec/ {print $2}' /sys/fs/cgroup/site1/cpu.stat)
sleep 30
echo $(($(awk '/^usage_usec/ {print $2}' /sys/fs/cgroup/site1/cpu.stat) - $x1))
```

*Weighting doesn't always produce a proportional reduction in CPU usage* because there is still idle CPU that can be utilized by the process (cf. **load average** in the introduction). `cpuweight` does make a difference under heavy utilization with significant resource contention where multiple processes are vying for CPU timeslices by prioritizing cgroup tasks with heavier weighting. For cumulative usage, use `cgroup`,`cpu` to limit the maximal 24 hour consumption.

![top after CPU weighting](./images/cpu-top-after.png)

:::tip Bandwidth control
CPU bandwidth controls allow throttling as well as burstability, but is not yet a feature of ApisCP. These can be controlled manually via `/sys/fs/cgroup/siteXX/cpu.max` on cgroup v2 or `/sys/fs/cgroup/cpu/siteXX/cpu.cfs_{period,quota}_us` on cgroup v1. Manual changes are not persisted in `/etc/cgconfig.d` and are lost on reboot.
:::

### Limiting cumulative usage

`cgroup`,`cpuweight` balances CPU usage among a variety of tasks. If we want to restrict how much CPU can be used in a 24-hour period, then `cgroup`,`cpu` establishes this limit. [Metrics](./Metrics.md) must be enabled to accumulate this data over a rolling 24 hour window. Overages are not actively patrolled or enforced at this time. Periodic usage can be queried using `admin:get-usage`.

```bash
cpcmd admin:get-usage cgroup
# Or to restrict to a few sites
cpcmd admin:get-usage cgroup '[site1,site2,site3]'
```

Aggregating 24 hours of data is expensive on large servers, so results are cached for *[cgroup]* => *prefetch_ttl* seconds (default 3600). When *[cgroup]* => *show_usage* is enabled (default), cron keeps this cache warm and Nexus displays per-site cgroup usage. `admin:get-usage` also accepts `storage` and `bandwidth`.

#### Site Administrator glance

When [telemetry](Metrics.md) is enabled, Site Administrators have a 24-hour glance of both "user" and "system" time available in the Dashboard and **Account** > **Summary** > **CPU Usage**. As there are 86,400 seconds in a day per logical core, in theory the maximal CPU value would approach 86,400 seconds * \<n processors>, but as several hundred processes run on a server it would be impossible for any one task group to ever reach this total.

### Pinning

**New in 3.2.28**

In multi-core systems it may be desirable to segregate site tiers. For example tier 1 is allocated to CPU #0 whereas tier 2 sites are allocated to CPUs #1 and #2. `cgroup`,`cpupin` sets CPU affinity for all processes by a site.

```bash
# Set domain.com to use only CPU #0
EditDomain -c cgroup,cpupin=0 domain.com
# Set domain.com to use CPUs 0 + 1
EditDomain -c cgroup,cpupin='[0,1]' domain.com
```

CPU indexes beyond the logical processor count wrap around using modulus, e.g. `cpupin=5` on a 4 CPU server pins to CPU #1. Pinning requires the *cpuset* controller. Clearing *cgroup*,*cpupin* releases the site to all CPUs.

Groups that are not explicitly pinned to processors will be balanced among cores as needed, including system processes.

## Process

A PID is a process ID. A process ID is any *thread*. A single-threaded application creates 1 process ID. A multithreaded application creates up to *n* process IDs. The nuance is important because **process enforcement affects thread counts, not process counts**. In the below example, MySQL is charged with 37 processes. In a typical view with `ps`, this may only appear as 1 process on the surface.

![Threaded vs non-threaded PID view of MySQL](./images/resource-enforcement-pids.png)

Let's set process limit to 100 and induce a [fork bomb](https://en.wikipedia.org/wiki/Fork_bomb), which rapidly spawns up to 100 processes before summarily exiting:

```bash
EditDomain -c cgroup,proclimit=100 site1
su site1
# Uncomment following line to run a fork bomb
# :(){ :|:& };:

# Output:
# bash: fork: retry: No child processes
# bash: fork: retry: No child processes
# bash: fork: retry: No child processes
```

And confirm the PID counter maxed out by comparing the limit, `pids.max`, to the current task count, `pids.current`, in the pids controller. `pids.events` counts the number of times a fork was denied.

```bash
# cgroup v2
cat /sys/fs/cgroup/site1/pids.{max,current,events}
# cgroup v1
cat /sys/fs/cgroup/pids/site1/pids.{max,current}
```

Likewise if 100 threads were created using a tool such as [GNU Parallel](https://www.gnu.org/software/parallel/) a similar result would be seen once the thread count hits 100.

::: tip One of many layers
A secondary defense, in the event no such cgroup protection is applied, exists in `FST/siteinfo/etc/security/limits.d/10-apnscp-user.conf` that sets a generous hard limit of 2,048 processes per user. This can be adjusted with the *system.process-limits* [Scope](Scopes.md), e.g. `cpcmd scope:set system.process-limits '[nproc.hard: 4096]'`. See [Process limits](Limits.md#scope-usage).
:::

::: warning
Program behavior is often unspecified when it can no longer create additional threads or processes. proclimit should be used judiciously to prevent abuse, not act as a prod for users to upgrade to a more profitable package type.
:::

## IO

IO restrictions are classified by read and write operations. 

```bash
# Default weight is 100
# Halve IO priority, double CPU priority
EditDomain -c cgroup,ioweight=50 -c cgroup,cpuweight=200 domain.com
# Set a write bandwidth of 2 MB/s
EditDomain -c cgroup,writebw=2 domain.com
# Apply the minimum of cgroup,writebw/cgroup,writeiops
# Both are equivalent assuming 4 KB blocks and uniform throughput
EditDomain -c cgroup,writebw=2 -c cgroup,writeiops=512 domain.com
```

`ioweight` requires a proportional IO elevator: [BFQ](https://www.kernel.org/doc/html/latest/block/bfq-iosched.html) on multiqueue kernels (EL8+), or CFQ on legacy single-queue kernels. ApisCP will ignore this value if the [IO elevator](https://access.redhat.com/documentation/en-us/red_hat_enterprise_linux/8/html/monitoring_and_managing_system_status_and_performance/setting-the-disk-scheduler_monitoring-and-managing-system-status-and-performance) does not support proportional queueing (i.e. none, mq-deadline, kyber). EL8+ default to *none* or *mq-deadline*, so `ioweight` is inactive unless BFQ is selected. Under cgroup v2 the weight is written to `io.bfq.weight`. `writebw` and `writeiops` are two means of quantifying IO activity. 

::: tip IO elevator
To find the current IO elevator in use query `/sys/block/DEVICE/queue/scheduler`. The following command will query all block devices on the server and will typically coincide to a single IO scheduler.

```bash
cat /sys/block/*/queue/scheduler
# [none] mq-deadline kyber bfq
```

The bracketed elevator is active. Writing `bfq` to the scheduler file switches the elevator until reboot; use a udev rule to persist it.
:::

Bandwidth and IOPS throttles are applied to the physical block device backing the site's shadow layer, normally the device holding `/home/virtual`. Under cgroup v2 these are combined into a single `io.max` entry, e.g. `8:0 wbps=104857600 rbps=104857600 wiops=max riops=max`. IO performed on other devices is not throttled.

`writebw` is a throughput limit whereas `writeiops` is an interval throughput limit measured every second. IOPS will fill up to the filesystem [block size](#storage), 4 KB. `writebw` is better suited for bursts and `writeiops` works better to sustain fairness. These two values may cooperate to provide quick bursts while shaping IO for a site.

```bash
# Allow for a quick burst in throughput up to 5 MB/s within 1,000 ms 
# but no more than 2 MB data sustained over 1,000 ms
EditDomain -c cgroup,writebw=5 -c cgroup,writeiops=512 domain.com
```

Then to confirm the changes work as intended.

```bash
su myadmin@domain.com -c 'dd if=/dev/zero of=/tmp/foo bs=4k count=1024 oflag=direct'
# 1024+0 records in
# 1024+0 records out
# 4194304 bytes (4.2 MB, 4.0 MiB) copied, 2.00011 s, 2.1 MB/s

su myadmin@domain.com -c 'dd if=/dev/zero of=/tmp/foo bs=1M count=1 oflag=direct'
# 1+0 records in
# 1+0 records out
# 1048576 bytes (1.0 MB, 1.0 MiB) copied, 0.209713 s, 5.0 MB/s
```

Note that the throughput in the second command matches `cgroup`,`writebw` because the sustained payload (1 MB) is less than the IOPS limit (2 MB/s).

## Freezer

All CPU processing may be suspended (frozen) when a site is enrolled into the freezer controller. A frozen site suspends all CPU cycles and will not process additional CPU until thawed. **Freezing a site is a temporary, emergency process** as suspended CPU processing can easily create jams: Apache (hot) → PHP-FPM (frozen) or MySQL (hot) → PHP-FPM (frozen).

Use `cgroup:freeze` to freeze a site and `cgroup:thaw` to unfreeze (thaw) the site. `cgroup:frozen` reports whether a site is frozen. Each command accepts a site, site ID, domain, or invoice; an invoice shared by multiple sites applies to all of them. Editing a site with `EditDomain` thaws it as well.

```bash
cpcmd cgroup:freeze domain.com
cpcmd cgroup:frozen domain.com
cpcmd cgroup:thaw domain.com
```

On cgroup v1, *freezer* must be listed in *[cgroup]* => *controllers*. cgroup v2 provides freezing natively through `cgroup.freeze`.

![Freezing and thawing a site](./images/cgroup-freezer.png)

## Delegative authority
**New in 3.2.42**

Resources may be subdivided and reallocated infinitely using delegative authorities, which are sites or groups of resources assigned on a server. Delegative authorities are useful when a site needs to remain separate from its parent but its resource limits must remain accounted for.

This feature requires cgroup v2 and is enabled by assigning *cgroup*,*delegator* to a child where the delegator is its parent. A delegator may be another site or a reseller group; it must have cgroups enabled. The child will inherit its parents resource limits as well as any ancestors that parent may inherit from. Resource utilization may never exceed the top-level limits. Likewise, resource counters for the parent will reflect children of all successive generations. 

Consider 3 sites: site1, site2, and site3. **site1** has a memory limit of 1024 MB and read/write IOPS limit of 100/10; **site2** a limit of 512 MB and IOPS limit of 5/1; and **site3** a limit of 384 MB and IOPS limit of 100/10.

- site1 may have 1024 MB - 512 MB - 384 MB = 128 MB allocated to itself if both site2 and site3 max out memory usage.
- site2 may have 512 - 384 MB = 128 MB allocated to it if site3 maxes out memory usage.
- site3 may never exceed 384 MB memory.
- site1 IOPS may peak at 100/10, *[IOPS](#IO) are typically 4096 bytes each*.
- site2 IOPS may peak at 5/1.
- site3 - constrained by site2 - may never exceed 5/1 despite having a value of 100/10.

Any tasks frozen in a delegative authority freezes any descendant groups within the tree.

```bash
# site2 draws from site1's resources
EditDomain -c cgroup,delegator=site1 site2
# Release site2 back to a top-level group
EditDomain -c cgroup,delegator=None site2
```

Dependency cycles are rejected, and a delegator may not be deleted or have its cgroups disabled while it has descendants. Delegated groups are nested beneath the parent, e.g. `/sys/fs/cgroup/site1/site2`, and relationships are recorded in `/etc/virtualhosting/mappings/cgroup.parentmap` (see [Maps](Maps.md)). Usage reported for a delegated site is marked "dynamic" as its effective limit depends upon its ancestors.

::: tip Circular resource groups
When a site resource group becomes a parent, its direct utilization is relocated to `/sys/fs/cgroup/siteXX/self`. `siteXX` counters refer to the aggregate of the site and its descendants whereas `siteXX/self` refers to the resources utilized exclusively by the site.
:::

### See also

- [Control Group v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#) (kernel.org)


## Troubleshooting

### Memory reported is different than application memory

cgroup reports all memory consumed within the OS by applications, which includes filesystem caches + network buffers. Cache can be automatically expunged when needed by the OS. To expunge the cache forcefully, write "1" to `/proc/sys/vm/drop_caches`. For example, working with "site1" or the first site created on the server:

```bash
# cgroup v2; use /sys/fs/cgroup/memory/site1/memory.usage_in_bytes on v1
cat /sys/fs/cgroup/site1/memory.current
# Value is total RSS + TCP buffer + FS cache
echo 1 > /proc/sys/vm/drop_caches
# Value is now RSS
cat /sys/fs/cgroup/site1/memory.current
```

This can be confirmed by examining `memory.stat` in the cgroup home. Likewise memory reported by a process may be higher than memory reported by cgroup, this is because cgroup only accounts for memory uniquely reserved by the application. A fork shares its parent's memory pages and copies-on-write at which point the newly claimed memory is charged to the cgroup.

## CloudLinux equivalences

Both ApisCP and CloudLinux utilize cgroups for resource enforcement. The table below summarizes the relationships between CloudLinux limit variables and ApisCP's equivalent settings.

| CloudLinux                                                   | ApisCP                                                       | Remarks                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------ |
| [SPEED](https://docs.cloudlinux.com/limits/#speed-limit)     | [cgroup,cpuweight](#weighting-usage)                         |                                                              |
| —                                                            | [cgroup,cpupin](#pinning)                                    | Assign work to logical CPU(s).                               |
| —                                                            | [cgroup,cpu](#limiting-cumulative-usage)                     | 24 hour CPU limit (wall time, seconds). *Overage not presently enforced.* |
| [PMEM](https://docs.cloudlinux.com/limits/#physical-memory-limit) | [cgroup,memory](#memory)                                     |                                                              |
| [VMEM](https://docs.cloudlinux.com/limits/#virtual-memory-limit) | [system.process-limits](Limits.md#scope-usage) `as` | Per-process, not per-site. Does not affect active memory usage, results in undefined behavior in complex software such as [v8](https://github.com/nodejs/node/issues/25933). |
| [IO](https://docs.cloudlinux.com/limits/#io)                 | [cgroup,writebw](#io) + [cgroup,readbw](#io)                 | Write/read bandwidth separated to facilitate resource tracking on limited endurance disks. |
| [IOPS](https://docs.cloudlinux.com/limits/#iops)             | [cgroup,writeiops](#io) + [cgroup,readiops](#io)             | Write/read IOPS separated to facilitate resource tracking on limited endurance disks. |
| —                                                            | [cgroup,ioweight](#io)                                       | Controls IO priority similar to CPU weight. Requires BFQ IO elevator (auto-detection). |
| [NPROC](https://docs.cloudlinux.com/limits/#number-of-processes) | [cgroup,proclimit](#process)                                 |                                                              |
| [EP](https://docs.cloudlinux.com/limits/#entry-processes)    | [workers](PHP-FPM.md#policy-maps)                            | Requires policy map usage.                                   |
| —                                                            | [cgroup:freeze](#freezer), cgroup:thaw                       | Immediately suspends all activity. Use cgroup:freeze, cgroup:thaw API commands. |
| —                                                            | [cgroup,delegator](#delegative-authority)                    | Nest a site's resources within another site or reseller. cgroup v2 only. |



## See also

- [Linux Performance Tools](https://www.brendangregg.com/Slides/Velocity2015_LinuxPerfTools.pdf) by Brendan Gregg