# Perl apps

## Install CPAN packages

[CPAN](http://www.cpan.org/modules/index.html) is a comprehensive module repository for Perl. CPAN packages may be installed from command-line using the CPAN shell.

```bash
perl -MCPAN -e shell
install ACL::Lite
```

`ACL::Lite` package will be installed in `/usr/local/lib/perl5`. 

This is the recommend approach for Site Administrators. Packages installed as the Appliance Administrator will not be accessible by sites. We'll need to install packages system-wide using a relocated directory under `/.socket` to accomplish this in the next section.

### Installing system-wide

Modify CPAN to install into "vendor".

```bash
perl -MCPAN -e shell
o conf makepl_arg INSTALLDIRS=vendor
o conf commit
```

Perl modules will install under `/usr/share/perl5`, which is a symbolic link to `/.socket/perl/share`, a special [shared path](../Filesystem.md) for system files. Architecture-dependent (XS) modules install under `/usr/lib64/perl5`, likewise linked to `/.socket/perl/lib64`.

## API

`perl:get-modules` lists installed Perl modules visible to the account, `perl:get-pod MODULE` returns a module's documentation, and `perl:version` reports the system Perl version.
