// The details of the site this website was built for, for its About and Privacy pages. The
// build puts them in VITE_SITE_DETAILS (see siteBuild.ts): empty unless VITE_SITE named one.
import type { SiteDetails } from './siteDetails'

// Where the software itself comes from, whoever runs it.
export const SOFTWARE_REPO = 'https://github.com/leehart3000/protolims'

export function builtSite(): SiteDetails | null {
  const details = import.meta.env.VITE_SITE_DETAILS
  return details ? (JSON.parse(details) as SiteDetails) : null
}

// The details to show at this address: only at one of the site's own, or on a developer's own
// machine, so that the same build served elsewhere names nobody.
export function siteDetails(address: string = window.location.href): SiteDetails | null {
  const site = builtSite()
  if (!site) {
    return null
  }
  const { origin, hostname } = new URL(address)
  const own =
    site.addresses.includes(origin) || hostname === 'localhost' || hostname === '127.0.0.1'
  return own ? site : null
}
