# Kernel

ApisCP supports RHEL-compatible platforms (Rocky Linux, AlmaLinux, RHEL) 8 through 10, which ship 4.18, 5.14, and 6.12 kernel families respectively. These are stock kernels vetted and delivered by Red Hat. In addition to the OS kernel, ApisCP may install package-based kernels from [ELRepo](http://elrepo.org/tiki/HomePage). Long-term (`kernel-lt`) and mainline (`kernel-ml`) are offered where ELRepo publishes them for the platform.

## Changing kernels

Mainline kernels offer newer features at the expense of potential kernel panics. Long-term kernels track an upstream LTS branch and provide greater stability than mainline. Kernels are configured using the `kernel.variant` [Scope](Scopes.md); `system.kernel` is retained as an alias. ApisCP may be configured to reboot automatically whenever a new kernel is installed with `kernel_automated_reboot`.

| Value        | Kernel                         |
| ------------ | ------------------------------ |
| system       | OS kernel (default)            |
| stable       | ELRepo long-term, `kernel-lt`  |
| experimental | ELRepo mainline, `kernel-ml`   |

```bash
# Switch to long-term kernel from ELRepo
cpcmd scope:set kernel.variant stable
# Revert back to OS kernel
cpcmd scope:set kernel.variant system
# Reboot whenever a kernel upgrade occurs
cpcmd scope:set cp.bootstrapper kernel_automated_reboot true
# Switch to mainline kernel from ELRepo
cpcmd scope:set kernel.variant experimental
# A kernel reboot will now occur when the kernel is upgraded...
```

Selecting an ELRepo kernel sets the Bootstrapper variables `prefer_experimental_kernel` and `custom_kernel_rpm`, then runs the `system/kernel` role. The new kernel is made the GRUB default (`always_update_kernel`). When an ELRepo kernel is active, older `kernel-lt`/`kernel-ml` packages are removed automatically (`custom_kernel_remove_additional`). Without automated reboots, reboot manually to bring up the new kernel.

::: warning
ELRepo kernels are not covered by Red Hat's kABI and may be incompatible with third-party kernel modules. Reverting to `system` likewise requires a reboot.
:::

### Kernel requirements

Some features depend upon kernel version. Stock kernels on all supported platforms satisfy ApisCP's baseline requirements.

| Feature | Requirement |
| ------- | ----------- |
| cgroup v2 [resource enforcement](Resource%20enforcement.md#control-groups) | EL8+. EL9+ support cgroup v2 only. |
| cgroup v2 root-level CPU/memory counters | Absent on 5.0 to 5.7 kernels, e.g. older ELRepo mainline kernels; server-wide usage is then approximated from procfs. |
| cgroup v2 peak memory (`memory.peak`) | 5.19+ |
| [Delegative authority](Resource%20enforcement.md#delegative-authority) | cgroup v2 |

## Crash handling

**kernel.crashguard** enables kdump, reserving memory with the `crashkernel` boot argument so that a crash dump may be captured after a kernel panic. Expect to reserve roughly 160 MB; a warning is issued on servers with less than 1.6 GB of memory. A reboot is required after changing this value.

**kernel.panic-asr** sets the number of seconds after a kernel panic before the server reboots itself (`kernel.panic` sysctl). 0, the default, waits indefinitely.

```bash
# Reboot 30 seconds after a kernel panic
cpcmd scope:set kernel.panic-asr 30
# Capture crash dumps
cpcmd scope:set kernel.crashguard true
```

## Troubleshooting

### Bugged kernel warning

3.10 kernels from CentOS 7, no longer supported by ApisCP, include a preview version of OverlayFS that requires additional workarounds for dangling file descriptors that won't release until the driver is fully removed from the OS, which requires a reboot.

```bash
WARNING : ListenerServiceCommon::start(): You are running a bugged version of the Linux kernel. Workarounds in place. Upgrade to a kernel newer than 3.10.1
```

While such workarounds are in place, if a process such as PM2 retains an open file handle on /proc, then moving to a newer kernel is necessary *or terminating the offending process before a new site is added*. EL8+ use a newer kernel with a more stable version of OverlayFS that does not require the same workarounds. Migrate to a supported platform.
