// The build's side of each site's details: loading the file VITE_SITE names, refusing one with
// blanks, and writing the link preview into index.html (the services that make previews mostly
// don't run a page's scripts).
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { HtmlTagDescriptor } from 'vite'

import type { SiteDetails } from './src/siteDetails.ts'
import { APP_NAME, HOME_TITLE } from './src/titles.ts'

const SITES = join(import.meta.dirname, 'src', 'sites')

const SOFTWARE_DESCRIPTION =
  'A prototype open-source laboratory information management system (LIMS) for multi-omics research.'

// Fields where "none" is a real answer, said with null.
const MAY_BE_NULL = ['researchData', 'internationalTransfers', 'hostsOwnRecords']

// The names of the fields in `value` that are blank or missing, going by the shape of the
// template's.
function blankFields(value: unknown, shape: unknown, name: string): string[] {
  if (value === null && MAY_BE_NULL.includes(name)) {
    return []
  }
  if (Array.isArray(shape)) {
    return Array.isArray(value) && value.length > 0
      ? value.flatMap((item, i) => blankFields(item, shape[0] ?? '', `${name}[${String(i)}]`))
      : [name]
  }
  if (typeof shape === 'object' && shape !== null) {
    if (typeof value !== 'object' || value === null) {
      return [name]
    }
    const fields = value as Record<string, unknown>
    return Object.entries(shape).flatMap(([key, inner]) =>
      blankFields(fields[key], inner, name ? `${name}.${key}` : key),
    )
  }
  if (typeof shape === 'number') {
    return typeof value === 'number' && value > 0 ? [] : [name]
  }
  return typeof value === 'string' && value.trim() !== '' ? [] : [name]
}

async function importSite(path: string): Promise<unknown> {
  const module = (await import(pathToFileURL(path).href)) as { default: unknown }
  return module.default
}

export async function checkSite(site: unknown, name: string): Promise<SiteDetails> {
  const template = await importSite(join(SITES, 'template.ts'))
  const blank = blankFields(site, template, '')
  if (blank.length > 0) {
    throw new Error(`VITE_SITE=${name}: fill in these blank fields: ${blank.join(', ')}`)
  }
  const details = site as SiteDetails
  for (const address of details.addresses) {
    // Anything more (such as a slash at the end) would never match where the site is.
    if (!URL.canParse(address) || new URL(address).origin !== address) {
      throw new Error(
        `VITE_SITE=${name}: each of addresses must be like https://lims.example.org, not ${address}`,
      )
    }
  }
  return details
}

// The details for VITE_SITE, or null without it.
export async function loadSite(name: string | undefined): Promise<SiteDetails | null> {
  if (!name) {
    return null
  }
  const path = join(SITES, `${name}.ts`)
  if (!/^[a-z0-9.-]+$/i.test(name) || !existsSync(path)) {
    throw new Error(`VITE_SITE=${name}: there's no file src/sites/${name}.ts`)
  }
  return checkSite(await importSite(path), name)
}

// The tags for a shared link's preview. There's no og:url or canonical link: every page is
// served the same index.html, so either would say that every page is the home page.
export function linkPreviewTags(site: SiteDetails | null): HtmlTagDescriptor[] {
  const description = site?.description ?? SOFTWARE_DESCRIPTION
  const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({
    tag: 'meta',
    attrs,
    injectTo: 'head',
  })
  const property = (name: string, content: string) => meta({ property: name, content })
  const tags = [
    meta({ name: 'description', content: description }),
    property('og:type', 'website'),
    property('og:site_name', APP_NAME),
    property('og:title', HOME_TITLE),
    property('og:description', description),
  ]
  // A preview's picture needs a full address, which only a site's details give.
  const address = site?.addresses[0]
  if (address) {
    tags.push(
      property('og:image', `${address}/brand/link-preview.png`),
      property('og:image:width', '1200'),
      property('og:image:height', '630'),
      property(
        'og:image:alt',
        'The ProtoLIMS mark and name, above the words "A prototype open-source LIMS for multi-omics research"',
      ),
      meta({ name: 'twitter:card', content: 'summary_large_image' }),
    )
  }
  return tags
}
