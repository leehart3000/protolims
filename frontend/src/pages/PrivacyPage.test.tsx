import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../App'
import { siteDetails } from '../site'
import protolims from '../sites/protolims.org'
import { nobody } from '../test/people'
import { buildWith } from '../test/sites'
import { TestProviders } from '../test/TestProviders'
import AboutPage from './AboutPage'
import PrivacyPage from './PrivacyPage'

function show(page: 'about' | 'privacy', me = nobody) {
  return render(
    <TestProviders me={me}>{page === 'about' ? <AboutPage /> : <PrivacyPage />}</TestProviders>,
  )
}

// The whole text of the page, with each run of spaces as one.
function text(container: HTMLElement): string {
  return container.textContent.replace(/\s+/g, ' ')
}

function visitFrom(address: string) {
  vi.stubGlobal('location', new URL(address))
}

// As the website is built for protolims.org, unless a test says otherwise.
beforeEach(() => {
  buildWith(protolims)
})

describe("where the site's details apply", () => {
  it.each([
    'https://protolims.org/privacy',
    'https://staging.protolims.org/about',
    'http://localhost:5173/privacy',
    'http://127.0.0.1:5173/privacy',
  ])('is at %s', (address) => {
    expect(siteDetails(address)).toEqual(protolims)
  })

  it.each([
    'https://protolims.org.example.com',
    'http://protolims.org',
    'https://www.protolims.org',
    'https://protolims.org:8443',
    'https://example.org/https://protolims.org',
    'http://copy.localhost:5173',
    'http://127.0.0.1.example.com',
  ])("isn't at %s", (address) => {
    expect(siteDetails(address)).toBeNull()
  })
})

describe('a copy of the site at another address', () => {
  it.each(['about', 'privacy'] as const)('shows nothing of ours on the %s page', (page) => {
    visitFrom(`https://lims.example.org/${page}`)
    const { container } = show(page, { ...nobody, read_only: true })

    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
    const shown = `${text(container)} ${links.join(' ')}`
    for (const ours of [
      protolims.operator,
      protolims.operatorDetail,
      protolims.contactEmail,
      'mailto:',
      'Gmail',
      'Neon',
      'ico.org.uk',
      protolims.privacyUpdated,
    ]) {
      expect(shown).not.toContain(ours)
    }
  })

  it('says there is no privacy notice yet, and where its details go', () => {
    visitFrom('https://lims.example.org/privacy')
    const { container } = show('privacy')

    expect(text(container)).toContain(
      "The people who run this copy of ProtoLIMS haven't added their privacy notice yet. Please ask them how your personal data is used here.",
    )
    expect(text(container)).toContain(
      "The authors of ProtoLIMS don't run this site, and don't hold its data.",
    )
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', {
        name: 'the guide to running your own site (opens in a new tab)',
      }),
    ).toHaveAttribute(
      'href',
      'https://github.com/leehart3000/protolims/blob/main/docs/your-own-site.md',
    )
  })

  it("says its operators haven't said who they are, keeping the other links", () => {
    visitFrom('https://lims.example.org/about')
    const { container } = show('about')

    expect(text(container)).toContain(
      "The people who run this copy of ProtoLIMS haven't said who they are yet.",
    )
    expect(screen.getByRole('link', { name: 'privacy notice' })).toHaveAttribute('href', '/privacy')
    expect(
      screen.getByRole('link', { name: 'source code (opens in a new tab)' }),
    ).toBeInTheDocument()
  })
})

describe('a website built with no details', () => {
  beforeEach(() => {
    buildWith(null)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => undefined)),
    )
  })

  it.each(['/about', '/privacy'])(
    'shows nothing of ours at %s, even at protolims.org, and links to the source',
    (path) => {
      visitFrom(`https://protolims.org${path}`)
      const { container } = render(
        <TestProviders route={path} me={nobody}>
          <App />
        </TestProviders>,
      )

      const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
      const shown = `${text(container)} ${links.join(' ')}`
      for (const ours of [
        protolims.operator,
        'protolims.org',
        'mailto:',
        'Gmail',
        'Neon',
        'ico.org.uk',
        'National Cancer Institute',
        'international transfers',
        protolims.privacyUpdated,
      ]) {
        expect(shown).not.toContain(ours)
      }
      expect(
        screen.getByRole('link', { name: 'free software (opens in a new tab)' }),
      ).toHaveAttribute('href', 'https://github.com/leehart3000/protolims')
    },
  )
})

describe("a site's own source code", () => {
  it("is what the About page links to, while the footer links to ProtoLIMS's", () => {
    buildWith({ ...protolims, sourceUrl: 'https://example.org/changed-copy' })
    show('about')

    expect(screen.getByRole('link', { name: 'source code (opens in a new tab)' })).toHaveAttribute(
      'href',
      'https://example.org/changed-copy',
    )
  })
})

describe('the privacy notice', () => {
  it('leaves out what a site says it has none of', () => {
    buildWith({ ...protolims, internationalTransfers: null, hostsOwnRecords: null })
    const shown = text(show('privacy').container)

    expect(shown).not.toContain('international transfers')
    expect(shown).not.toContain('Cloudflare also keeps some records')
  })

  it("takes how long a session lasts from the site's settings", () => {
    buildWith({ ...protolims, sessionDays: 30 })
    const shown = text(show('privacy').container)

    expect(shown).toContain('your session, lasting up to 30 days.')
    expect(shown).toContain('they stop working after 30 days')
    expect(shown).not.toContain('14 days')
  })

  it.each([
    'until you sign out, or for a while after it expires (see "How long it\'s kept");',
    'your session, lasting up to 14 days.',
    "Anyone who can see a record can also see the ORCID iD of whoever added it, through the site's API.",
    'Email to privacy@protolims.org is forwarded to a Gmail mailbox, so Cloudflare and Google handle it too.',
    "It's used only to deal with what you've written about.",
    'Cloudflare also keeps some records of traffic for its own purposes, such as protecting its network, under its own privacy policy.',
    'Legitimate interests, which are:running the site and keeping it secure;',
    'answering emails.',
    'ORCID confirms who you are when you sign in, and Google provides the mailbox for email. Each also uses data under its own privacy policy.',
    'Sign-ins in progress: they work for 10 minutes, and are deleted the next time anyone signs in.',
    'Sessions: until you sign out. Otherwise they stop working after 14 days, and are deleted the next time anyone signs in.',
    'API tokens: until you revoke them. Otherwise they stop working on the date you chose, and are deleted the first time anyone signs in more than 30 days after that.',
    'Emails: up to a year after the matter is settled.',
    'Backups: up to 37 days.',
    "Where data leaves the country, it's under those providers' published safeguards for international transfers.",
    "The data was published openly by the US National Cancer Institute's Genomic Data Commons and Proteomic Data Commons, which had removed names and other identifying details first.",
    'You can object at any time to how your personal data is used here.',
    "You can also ask to see the personal data held about you, have it corrected or deleted, or have its use limited while a question about it is settled. Email privacy@protolims.org. You'll have an answer within a month.",
    'your name stays attached to the changes you made',
    "If you're unhappy with how your personal data has been handled, email privacy@protolims.org. Your complaint will be acknowledged within 30 days, looked into, and you'll be told the outcome.",
    "You can also complain to the Information Commission (ICO), the UK's data protection regulator, at https://ico.org.uk.",
    'Last updated: 1 January 2027.',
  ])('says "%s"', (wording) => {
    const { container } = show('privacy')

    expect(text(container)).toContain(wording)
  })

  it('links to the regulator', () => {
    show('privacy')

    expect(
      screen.getByRole('link', { name: 'https://ico.org.uk (opens in a new tab)' }),
    ).toHaveAttribute('href', 'https://ico.org.uk')
  })

  it("doesn't list ORCID among those processing data for the site", () => {
    show('privacy')

    const listed = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(listed.filter((item) => item.startsWith('ORCID confirms'))).toEqual([])
  })

  it.each([
    'The records here describe samples from people who took part in cancer research.',
    'The site holds codes in place of names, with details such as sex, age at diagnosis and diagnosis.',
    "The site doesn't try to identify anyone, and asks that nobody else does.",
    'If you have a question about it, email privacy@protolims.org.',
    'showing how the software works with real, openly published research data;',
  ])('says "%s" only when the site holds open research data', (wording) => {
    const { container, unmount } = show('privacy')
    expect(text(container)).toContain(wording)
    unmount()

    buildWith({ ...protolims, researchData: null })
    expect(text(show('privacy').container)).not.toContain(wording)
  })

  it.each([
    { public_read: true, read_only: true, said: true },
    { public_read: true, read_only: false, said: false },
    { public_read: false, read_only: true, said: false },
    { public_read: false, read_only: false, said: false },
  ])(
    'mentions kept copies only on a public, read-only site (public $public_read, read-only $read_only)',
    ({ public_read, read_only, said }) => {
      const { container } = show('privacy', { ...nobody, public_read, read_only })

      expect(
        text(container).includes(
          "While this site is public and read-only, Cloudflare also keeps copies of its public pages' data for up to an hour, to answer faster. They hold only what anyone can see here.",
        ),
      ).toBe(said)
    },
  )
})
