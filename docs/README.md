---
layout: home
hero:
  name: ApisCP
  text: Documentation
  tagline: Install, tune, and operate a self-hosted, self-healing hosting platform.
  image:
    light: /logo-hero.svg
    dark: /logo.svg
    alt: ApisCP
  actions:
    - theme: brand
      text: Get Started
      link: /INSTALL
    - theme: alt
      text: Administration
      link: /admin/CLI
    - theme: alt
      text: Architecture
      link: /ARCHITECTURE
features:
- icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2-5 4 10 2-5h6"/></svg>'
  title: Self-healing
  details: >-
   Periodic integrity checks ensure your platform configuration never deviates from optimal.
  link: /admin/Bootstrapper
  linkText: Bootstrapper
- icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5"/><path d="M12 12v9"/></svg>'
  title: Batteries included
  details: >-
   ApisCP bundles 1-click installs, anti-spam, malware, and firewall protection through an in-house architecture.
  link: /admin/WebApps
  linkText: Web Apps
- icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3"/><path d="M13 15h4"/></svg>'
  title: API driven design
  details: >-
   Everything in ApisCP revolves around its API, which can be called from the panel, command-line, or remotely.
  link: /admin/CLI
  linkText: Command-line
- icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>'
  title: Defense in depth
  details: >-
   Rampart firewall, mod_shield brute-force scoring, ModSecurity, and Fortification privilege separation work together.
  link: /FIREWALL
  linkText: Rampart
- icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-5"/></svg>'
  title: Resource enforcement
  details: >-
   cgroup CPU, memory, and IO limits per site alongside storage quotas keep one account from starving another.
  link: /admin/Resource%20enforcement
  linkText: Limits
- icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>'
  title: Isolated filesystems
  details: >-
   Each site runs in its own layered filesystem built over a shared system image, updated once for every account.
  link: /admin/Filesystem
  linkText: BoxFS
---

# Introduction

ApisCP is a modern hosting panel + platform that began in 2002 as a panel for Apis Networks. ApisCP runs agentless and is 100% self-hosted. Licenses can be purchased from [my.apiscp.com](https://my.apiscp.com).

## Requirements

- 2 GB RAM
- [Forward-confirmed reverse DNS](https://en.wikipedia.org/wiki/Forward-confirmed_reverse_DNS), i.e. 64.22.68.1 <-> apnscp.com
- RHEL-based OS:
  - Rocky Linux 8.x / 9.x / 10.x
  - AlmaLinux 8.x / 9.x / 10.x
  - RHEL 8.x / 9.x / 10.x
- Containers are **not supported** (Virtuozzo, OpenVZ, LDC, Docker)

## Installation

See [docs.apiscp.com](INSTALL.md). Installation may be customized using the [utility](https://apiscp.com/#customize) on apnscp.com.

## Contributing

Use the [Issue Tracker](https://github.com/apisnetworks/apnscp) to post feature requests.

## License

ApisCP is (c) Apis Networks. All components except for third-party modules and [ApisCP modules](https://github.com/apisnetworks/apnscp-modules) are licensed under a [commercial license](https://bitbucket.org/apisnetworks/apnscp/raw/HEAD/LICENSE). Contact licensing@apisnetworks.com for licensing enquiries. Any dissemination of material herein is prohibited without expressed written consent of Apis Networks.
