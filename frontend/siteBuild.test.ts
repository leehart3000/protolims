// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { checkSite, linkPreviewTags, loadSite } from './siteBuild.ts'
import protolims from './src/sites/protolims.org.ts'
import { HOME_TITLE } from './src/titles.ts'

// The link preview's tags as name (or property) and content.
function tags(site: Parameters<typeof linkPreviewTags>[0]) {
  return Object.fromEntries(
    linkPreviewTags(site).map(({ attrs }) => [
      String(attrs?.name ?? attrs?.property),
      String(attrs?.content),
    ]),
  )
}

describe("the build's choice of site", () => {
  it.each([undefined, ''])('has no details when VITE_SITE is %j', async (name) => {
    await expect(loadSite(name)).resolves.toBeNull()
  })

  it("has protolims.org's, complete, when it names it", async () => {
    await expect(loadSite('protolims.org')).resolves.toEqual(protolims)
  })

  it.each(['example.org', '../site', 'protolims.org.ts'])(
    'stops at %s, which has no file',
    async (name) => {
      await expect(loadSite(name)).rejects.toThrow(`VITE_SITE=${name}: there's no file`)
    },
  )

  it('stops at the template, naming its blank fields', async () => {
    await expect(loadSite('template')).rejects.toThrow(
      /blank fields: addresses, description, operator, .*researchData\.about, .*privacyUpdated/,
    )
  })

  it.each([
    [{ operator: ' ' }, 'operator'],
    [{ contactEmail: undefined }, 'contactEmail'],
    [{ sessionDays: 0 }, 'sessionDays'],
    [{ addresses: [] }, 'addresses'],
    [{ processors: [{ name: 'Host', role: '' }] }, 'processors[0].role'],
    [{ regulator: { name: 'R', description: 'D', url: '' } }, 'regulator.url'],
    [{ researchData: { about: 'A', lawfulBasis: '' } }, 'researchData.lawfulBasis'],
    [{ operatorDetail: null }, 'operatorDetail'],
  ])('stops at a blank field (%j), naming it', async (change, field) => {
    await expect(checkSite({ ...protolims, ...change }, 'mine')).rejects.toThrow(
      `VITE_SITE=mine: fill in these blank fields: ${field}`,
    )
  })

  it('accepts null where "none" is a real answer', async () => {
    const none = { researchData: null, internationalTransfers: null, hostsOwnRecords: null }

    await expect(checkSite({ ...protolims, ...none }, 'mine')).resolves.toMatchObject(none)
  })

  it.each(['https://lims.example.org/', 'lims.example.org'])(
    'stops at an address written as %s',
    async (address) => {
      await expect(checkSite({ ...protolims, addresses: [address] }, 'mine')).rejects.toThrow(
        'each of addresses must be like',
      )
    },
  )
})

describe('the link preview', () => {
  it("describes the software, with no picture, when there's no site", () => {
    const description =
      'A prototype open-source laboratory information management system (LIMS) for multi-omics research.'

    expect(tags(null)).toEqual({
      description,
      'og:type': 'website',
      'og:site_name': 'ProtoLIMS',
      'og:title': HOME_TITLE,
      'og:description': description,
    })
  })

  it("has the site's description, and the picture at its first address", () => {
    const shown = tags(protolims)

    expect(shown.description).toBe(
      'A prototype laboratory information management system for multi-omics research. This demo is read-only, and shows openly published research data.',
    )
    expect(shown['og:description']).toBe(shown.description)
    expect(shown).toMatchObject({
      'og:image': 'https://protolims.org/brand/link-preview.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'twitter:card': 'summary_large_image',
    })
    expect(shown['og:image:alt']).toContain('ProtoLIMS')
    expect(shown).not.toHaveProperty('og:url')
  })

  it('goes with an index.html titled as the home page', () => {
    const html = readFileSync(join(import.meta.dirname, 'index.html'), 'utf8')

    expect(html).toContain(`<title>${HOME_TITLE}</title>`)
  })

  it('has its picture, at the size it says', () => {
    const png = readFileSync(join(import.meta.dirname, 'public', 'brand', 'link-preview.png'))

    // A PNG's width and height are the first two numbers of its header.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  })
})
