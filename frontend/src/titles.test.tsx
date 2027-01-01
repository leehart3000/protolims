import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { TestProviders } from './test/TestProviders'

const HOME = 'ProtoLIMS | Laboratory information management system'

// One made-up record, with every field any kind of record's page reads.
const record = {
  id: 'one',
  code: 'P1',
  name: 'Alpha',
  title: 'Beta',
  description: null,
  project_code: 'P1',
  study_code: 'S1',
  external_id: null,
  source_repository: null,
  licence: null,
  citation: null,
  design_factors: [],
  subject_id: null,
  subject_name: null,
  subject_type: 'person',
  species: null,
  attributes: {},
  parent_sample_id: 'two',
  parent_sample_name: 'Parent',
  material_type: 'tissue',
  status: 'registered',
  collected_at: null,
  characteristics: {},
  factor_values: {},
  measurement_type: 'transcription profiling',
  technology_type: 'sequencing',
  platform: null,
  performed_at: null,
  parameters: {},
  assay_id: null,
  assay_name: null,
  level: 'raw',
  format: 'TSV',
  uri: 'https://example.org/a.tsv',
  size_bytes: null,
  sha256: null,
  summary: {},
  created_at: '2026-10-24T12:00:00Z',
  updated_at: '2026-10-24T12:00:00Z',
  created_by: null,
}

// Lists that answer with everything at once, and lists that answer a page at a time.
const WHOLE =
  /\/(members|inputs|outputs)$|\/(subjects|samples)\/[^/]+\/(assays|data-files)$|\/tokens$/
const PAGED =
  /\/(projects|studies|subjects|samples|assays|data-files|users|activity)$|\/(assays|data-files)\/[^/]+\/samples$/

// Records with the ID or code "missing" aren't there, "broken" ones fail, and "two" and "slow"
// ones never arrive.
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) => {
      const { pathname } = new URL(request.url)
      if (/\/(two|slow)$/.test(pathname)) {
        return new Promise<Response>(() => undefined)
      }
      if (pathname.endsWith('/missing')) {
        return Promise.resolve(Response.json({}, { status: 404 }))
      }
      if (pathname.endsWith('/broken')) {
        return Promise.resolve(Response.json({}, { status: 500 }))
      }
      if (WHOLE.test(pathname)) {
        return Promise.resolve(Response.json([]))
      }
      return Promise.resolve(Response.json(PAGED.test(pathname) ? { items: [], total: 0 } : record))
    }),
  )
  document.title = HOME
})

function open(route: string) {
  render(
    <TestProviders route={route}>
      <App />
    </TestProviders>,
  )
}

const noindex = () => document.head.querySelector('meta[name="robots"][content="noindex"]')

async function expectTitle(title: string) {
  await vi.waitFor(() => {
    expect(document.title).toBe(title)
  })
}

describe("the browser's title", () => {
  it.each([
    ['/about', 'About ProtoLIMS | ProtoLIMS'],
    ['/privacy', 'Privacy notice | ProtoLIMS'],
    ['/projects', 'Projects | ProtoLIMS'],
    ['/studies', 'Studies | ProtoLIMS'],
    ['/subjects', 'Subjects | ProtoLIMS'],
    ['/samples', 'Samples | ProtoLIMS'],
    ['/assays', 'Assays | ProtoLIMS'],
    ['/data-files', 'Data files | ProtoLIMS'],
    ['/users', 'Users | ProtoLIMS'],
    ['/profile', 'Your profile | ProtoLIMS'],
    ['/projects/P1', 'Project: Alpha | ProtoLIMS'],
    ['/projects/P1/studies/S1', 'Study: Beta | ProtoLIMS'],
    ['/subjects/one', 'Subject: Alpha | ProtoLIMS'],
    ['/samples/one', 'Sample: Alpha | ProtoLIMS'],
    ['/assays/one', 'Assay: Alpha | ProtoLIMS'],
    ['/data-files/one', 'Data file: Alpha | ProtoLIMS'],
    ['/projects/P1/edit', 'Edit project: Alpha | ProtoLIMS'],
    ['/projects/P1/studies/S1/edit', 'Edit study: Beta | ProtoLIMS'],
    ['/subjects/one/edit', 'Edit subject: Alpha | ProtoLIMS'],
    ['/samples/one/edit', 'Edit sample: Alpha | ProtoLIMS'],
    ['/assays/one/edit', 'Edit assay: Alpha | ProtoLIMS'],
    ['/data-files/one/edit', 'Edit data file: Alpha | ProtoLIMS'],
    ['/projects/new', 'New project | ProtoLIMS'],
    ['/studies/new', 'New study | ProtoLIMS'],
    ['/projects/P1/studies/new', 'New study | ProtoLIMS'],
    ['/projects/P1/studies/S1/subjects/new', 'New subject | ProtoLIMS'],
    ['/projects/P1/studies/S1/samples/new', 'New sample | ProtoLIMS'],
    ['/projects/P1/studies/S1/assays/new', 'New assay | ProtoLIMS'],
    ['/projects/P1/studies/S1/data-files/new', 'New data file | ProtoLIMS'],
  ])('at %s is "%s"', async (route, title) => {
    open(route)

    await expectTitle(title)
    expect(noindex()).not.toBeInTheDocument()
  })

  it("is the home page's own there", async () => {
    document.title = 'ProtoLIMS'
    open('/')

    await expectTitle(HOME)
  })

  it.each([
    ['/no-such-page', 'Page'],
    ['/projects/missing', 'Project'],
    ['/projects/missing/edit', 'Project'],
    ['/projects/P1/studies/missing', 'Study'],
    ['/projects/P1/studies/missing/edit', 'Study'],
    ['/subjects/missing', 'Subject'],
    ['/subjects/missing/edit', 'Subject'],
    ['/samples/missing', 'Sample'],
    ['/samples/missing/edit', 'Sample'],
    ['/assays/missing', 'Assay'],
    ['/assays/missing/edit', 'Assay'],
    ['/data-files/missing', 'Data file'],
    ['/data-files/missing/edit', 'Data file'],
  ])('at %s says it was not found, and asks not to be listed', async (route, kind) => {
    open(route)

    await expectTitle(`${kind} not found | ProtoLIMS`)
    expect(noindex()).toBeInTheDocument()
  })

  it('stops asking not to be listed on the next page', async () => {
    const user = userEvent.setup()
    open('/no-such-page')
    expect(noindex()).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Go to the home page' }))

    await expectTitle(HOME)
    expect(noindex()).not.toBeInTheDocument()
  })

  it.each(['/samples/slow', '/samples/slow/edit', '/projects/slow'])(
    'is just the name while %s loads',
    (route) => {
      open(route)

      expect(document.title).toBe('ProtoLIMS')
    },
  )

  it("is just the name when a record can't be loaded", async () => {
    open('/samples/broken')

    await screen.findByRole('alert')
    expect(document.title).toBe('ProtoLIMS')
  })

  it("doesn't keep one record's title while the next loads", async () => {
    const user = userEvent.setup()
    open('/samples/one')
    await expectTitle('Sample: Alpha | ProtoLIMS')

    await user.click(screen.getByRole('link', { name: 'Parent' }))

    expect(screen.getByText('Loading sample…')).toBeInTheDocument()
    expect(document.title).toBe('ProtoLIMS')
  })
})
