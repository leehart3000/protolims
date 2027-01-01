import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import protolims from './sites/protolims.org'
import { buildWith } from './test/sites'
import { TestProviders } from './test/TestProviders'

// Answers as the API would with nobody signed in and nothing recorded yet.
function stubEmptyApi(publicRead = true, siteAdmin = false) {
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      if (new URL(request.url).pathname === '/api/v1/auth/me') {
        return Promise.resolve(
          Response.json({ user: null, site_admin: siteAdmin, public_read: publicRead, roles: [] }),
        )
      }
      return Promise.resolve(Response.json({ items: [], total: 0 }))
    }),
  )
}

beforeEach(() => {
  stubEmptyApi()
  buildWith(protolims)
})

function renderApp(route = '/') {
  render(
    <TestProviders route={route} me="fetch">
      <App />
    </TestProviders>,
  )
}

describe('App', () => {
  it('shows the ProtoLIMS name as a link to the home page', () => {
    renderApp()

    expect(screen.getByRole('link', { name: 'ProtoLIMS' })).toHaveAttribute('href', '/')
  })

  it('links to the source code and shows the version', () => {
    renderApp()

    const source = screen.getByRole('link', { name: 'free software (opens in a new tab)' })
    expect(source).toHaveAttribute('href', 'https://github.com/leehart3000/protolims')
    expect(source).toHaveAttribute('target', '_blank')
    expect(screen.getByText(/^Version .+\/[0-9a-f]{7}$/)).toBeInTheDocument()
  })

  it('goes to the projects page from the main navigation', async () => {
    const user = userEvent.setup()
    renderApp()

    const nav = screen.getByRole('navigation', { name: 'Main' })
    await user.click(within(nav).getByRole('link', { name: 'Projects' }))

    expect(screen.getByRole('heading', { name: 'Projects' })).toBeInTheDocument()
  })

  it('goes to the studies page from the main navigation', async () => {
    const user = userEvent.setup()
    renderApp()

    const nav = screen.getByRole('navigation', { name: 'Main' })
    await user.click(within(nav).getByRole('link', { name: 'Studies' }))

    expect(screen.getByRole('heading', { name: 'Studies' })).toBeInTheDocument()
  })

  it('links to every kind of record from the main navigation, by name', async () => {
    const user = userEvent.setup()
    renderApp()

    const nav = screen.getByRole('navigation', { name: 'Main' })
    for (const [name, href] of [
      ['Subjects', '/subjects'],
      ['Samples', '/samples'],
      ['Assays', '/assays'],
      ['Data files', '/data-files'],
    ] as const) {
      expect(within(nav).getByRole('link', { name })).toHaveAttribute('href', href)
    }

    await user.click(within(nav).getByRole('link', { name: 'Data files' }))

    expect(screen.getByRole('heading', { name: 'Data files' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Data files' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('offers to sign in when nobody is signed in', async () => {
    renderApp('/studies')

    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/api/v1/auth/orcid/login?return_to=%2Fstudies',
    )
  })

  it('asks people to sign in first on a private site', async () => {
    stubEmptyApi(false)
    renderApp('/projects?q=brca')

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in with ORCID' })).toHaveAttribute(
      'href',
      '/api/v1/auth/orcid/login?return_to=%2Fprojects%3Fq%3Dbrca',
    )
    expect(screen.queryByRole('link', { name: 'Projects' })).not.toBeInTheDocument()
  })

  it('links to the users page for site administrators', async () => {
    stubEmptyApi(true, true)
    renderApp()

    expect(await screen.findByRole('link', { name: 'Users' })).toHaveAttribute('href', '/users')
  })

  it('marks the staging site, but not the real one', () => {
    vi.stubEnv('VITE_APP_ENVIRONMENT', 'Staging')
    renderApp()
    expect(screen.getByText('Staging')).toBeInTheDocument()
    cleanup()

    vi.stubEnv('VITE_APP_ENVIRONMENT', '')
    renderApp()
    expect(screen.queryByText('Staging')).not.toBeInTheDocument()
  })

  it('links to the About and Privacy pages from every page', async () => {
    const user = userEvent.setup()
    renderApp()

    const footer = within(screen.getByRole('navigation', { name: 'About this site' }))
    await user.click(footer.getByRole('link', { name: 'Privacy' }))
    expect(screen.getByRole('heading', { name: 'Privacy notice' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'privacy@protolims.org' })[0]).toHaveAttribute(
      'href',
      'mailto:privacy@protolims.org',
    )

    await user.click(footer.getByRole('link', { name: 'About' }))
    expect(screen.getByRole('heading', { name: 'About ProtoLIMS' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'privacy notice' })).toHaveAttribute('href', '/privacy')
  })

  it('lets the About and Privacy pages be read before signing in on a private site', async () => {
    stubEmptyApi(false)
    renderApp('/privacy')

    expect(await screen.findByRole('heading', { name: 'Privacy notice' })).toBeInTheDocument()
    expect(screen.getByText(/run by Lee Hart, personally/)).toBeInTheDocument()
    cleanup()

    renderApp('/about')
    expect(await screen.findByRole('heading', { name: 'About ProtoLIMS' })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown addresses', () => {
    renderApp('/no-such-page')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
