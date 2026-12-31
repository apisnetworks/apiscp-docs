import { defineConfig, type DefaultTheme } from 'vitepress'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import deflist from 'markdown-it-deflist'

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Resolve a page title the same way VuePress did: frontmatter "title",
 * then first H1, then the filename.
 */
function pageTitle(page: string): string {
  const file = resolve(SRC, page + '.md')
  if (!existsSync(file)) {
    return page.split('/').pop() as string
  }
  const contents = readFileSync(file, 'utf8')
  const fm = contents.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (fm) {
    const title = fm[1].match(/^title:\s*["']?(.+?)["']?\s*$/m)
    if (title) {
      return title[1]
    }
  }
  const h1 = contents.replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, '').match(/^#\s+(.+)$/m)
  return h1 ? h1[1].trim() : (page.split('/').pop() as string)
}

type Entry = string | [string, string] | Group
interface Group {
  title: string
  collapsed?: boolean
  children: Entry[]
}

function toItem(entry: Entry): DefaultTheme.SidebarItem {
  if (typeof entry === 'string') {
    return { text: pageTitle(entry), link: '/' + entry }
  }
  if (Array.isArray(entry)) {
    const [link, text] = entry
    return { text, link: /^https?:/.test(link) ? link : '/' + link }
  }
  return {
    text: entry.title,
    collapsed: entry.collapsed,
    items: entry.children.map(toItem),
  }
}

const sidebar: Group[] = [
  {
    title: 'Preface',
    collapsed: true,
    children: ['CONVENTIONS', 'SECURITY', 'admin/Mass hosting'],
  },
  {
    title: 'Getting Started',
    collapsed: false,
    children: ['ARCHITECTURE', 'INSTALL', 'UPGRADING', 'LICENSE', 'FIREWALL', 'admin/NAT'],
  },
  {
    title: 'Administration',
    collapsed: false,
    children: [
      {
        title: 'Command-line',
        children: ['admin/CLI', 'admin/Plans', 'admin/Scopes', 'admin/Bootstrapper'],
      },
      'admin/Cockpit',
      {
        title: 'Migrations',
        children: ['admin/Migrations - cPanel', 'admin/Migrations - server'],
      },
      'admin/Authentication',
      'admin/SSH',
      'admin/Filesystem',
      {
        title: 'DNS',
        children: [
          ['admin/DNS', 'Overview'],
          {
            title: 'Providers',
            children: [
              'admin/dns/AWS',
              'admin/dns/Cloudflare',
              'admin/dns/Digitalocean',
              'admin/dns/Hetzner',
              'admin/dns/Katapult',
              'admin/dns/Linode',
              'admin/dns/PowerDNS',
              'admin/dns/Vultr',
            ],
          },
        ],
      },
      'admin/SSL',
      {
        title: 'HTTP',
        children: [
          'admin/Apache',
          'admin/PHP-FPM',
          'admin/Shield',
          'admin/ModSecurity',
          'admin/Fortification',
          'admin/Audit',
        ],
      },
      {
        title: 'Databases',
        children: ['admin/MySQL', 'admin/phpMyAdmin', 'admin/PostgreSQL'],
      },
      {
        title: 'Web Apps',
        children: [
          ['admin/WebApps', 'Overview'],
          'admin/webapps/Passenger',
          ['admin/webapps/Custom', 'Third-party apps'],
          {
            title: 'Apps',
            children: [
              'admin/webapps/Discourse',
              'admin/webapps/Ghost',
              'admin/webapps/Laravel',
              'admin/webapps/Nextcloud',
              'admin/webapps/WordPress',
              'admin/webapps/Go',
              'admin/webapps/Node',
              'admin/webapps/Perl',
              'admin/webapps/Python',
              'admin/webapps/Ruby',
            ],
          },
        ],
      },
      'admin/Docker',
      {
        title: 'Mail',
        children: [
          'admin/Mail',
          {
            title: 'Services',
            children: [
              'admin/Smtp',
              'admin/Dovecot',
              'admin/rspamd',
              'admin/SpamAssassin',
              'admin/LDA',
              'admin/Authlib',
              'admin/Majordomo',
            ],
          },
          {
            title: 'Providers',
            children: ['admin/mail/Gmail', 'admin/mail/Mxroute'],
          },
        ],
      },
      'admin/FTP',
      'admin/Monitoring',
      'admin/Limits',
      'admin/Resource enforcement',
      'admin/Metrics',
      'admin/Kernel',
      {
        title: 'Backups',
        children: [['admin/Backups', 'Overview'], 'admin/backups/Bacula'],
      },
      'admin/Maps',
      'admin/Benchmarking',
      {
        title: 'Panel proxy',
        children: [
          ['admin/Panel proxy', 'Overview'],
          ['admin/proxy/Collector', 'Collector'],
          ['admin/proxy/API', 'API'],
          ['admin/proxy/Proxy', 'Proxy'],
        ],
      },
      ['https://notes.apiscp.com', 'Task hacks'],
      'DEBUGGING',
    ],
  },
  {
    title: 'Extending',
    collapsed: false,
    children: [
      'admin/Customizing',
      'admin/Billing integration',
      'VENDORS',
      'admin/Hooks',
      'PROGRAMMING',
      'admin/Hydration',
    ],
  },
  {
    title: 'Appendix',
    collapsed: true,
    children: [
      'AUTHORS',
      'admin/Tuneables',
      'admin/Scopes-list',
      'admin/cpcmd-examples',
      {
        title: 'Release notes',
        collapsed: true,
        children: ['RELEASE-3.2', 'RELEASE-3.1', 'RELEASE-3.0'],
      },
      ['https://api.ara.apiscp.com', 'Build log'],
      ['https://gitlab.com/apisnetworks/apnscp', 'Source code'],
      'GLOSSARY',
    ],
  },
]

export default defineConfig({
  lang: 'en-US',
  title: 'ApisCP Docs',
  description: 'ApisCP · A modern hosting platform',
  cleanUrls: true,
  lastUpdated: true,
  // knowledgebase submodule is published separately
  srcExclude: ['site/**', '**/*.md.in'],
  // README.md doubles as the GitHub landing page
  rewrites: {
    'README.md': 'index.md',
  },
  ignoreDeadLinks: [/^https?:\/\/(localhost|127\.0\.0\.1)/],
  head: [
    ['link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/icon?family=Material+Icons' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#169a84' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black' }],
    ['link', { rel: 'apple-touch-icon', href: '/images/touch/home152.png' }],
    ['meta', { name: 'msapplication-TileImage', content: '/images/touch/home144.png' }],
    ['meta', { name: 'msapplication-TileColor', content: '#2c3035' }],
    ['link', { rel: 'manifest', href: '/manifest.json' }],
  ],
  markdown: {
    config: (md) => {
      md.use(deflist)
    },
  },
  themeConfig: {
    logo: { src: '/logo.svg', alt: 'ApisCP' },
    siteTitle: 'ApisCP Docs',
    outline: { level: [2, 4] },
    editLink: {
      pattern: 'https://github.com/apisnetworks/apnscp-docs/edit/master/docs/:path',
      text: 'Help us improve this article!',
    },
    lastUpdated: { text: 'Last updated' },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/apisnetworks/apnscp-docs' },
      { icon: 'gitlab', link: 'https://gitlab.com/apisnetworks/apnscp' },
    ],
    search: {
      provider: 'algolia',
      options: {
        appId: 'MWBLB1RG0W',
        apiKey: 'e9c55447b26c9154e50775ecd4a1e5cc',
        indexName: 'apiscp',
      },
    },
    nav: [
      { text: 'Home', link: '/' },
      { text: 'Getting Started', link: '/INSTALL' },
      { text: 'Administration', link: '/admin/CLI' },
      { text: 'Customizing', link: '/admin/Customizing' },
      {
        text: 'Learn More',
        items: [
          { text: 'Changelog', link: 'https://gitlab.com/apisnetworks/apnscp/-/commits/master' },
          { text: 'Buy Now', link: 'https://my.apiscp.com' },
        ],
      },
    ],
    sidebar: { '/': sidebar.map(toItem) },
    footer: {
      copyright: 'Copyright © Apis Networks',
    },
  },
})
