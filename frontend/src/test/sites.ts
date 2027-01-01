import { vi } from 'vitest'

import type { SiteDetails } from '../siteDetails'

// As if the website had been built with these details (or, with null, with none). Undone after
// each test (see setup.ts); until then, tests run as a build with none.
export function buildWith(site: SiteDetails | null) {
  vi.stubEnv('VITE_SITE_DETAILS', site ? JSON.stringify(site) : '')
}
