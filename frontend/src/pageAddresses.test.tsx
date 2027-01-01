import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { isPageAddress, PAGE_ADDRESSES, type PageAddress } from './pageAddresses'
import { TestProviders } from './test/TestProviders'

const EXAMPLES: Record<PageAddress, string> = {
  '/': '/',
  '/about': '/about',
  '/privacy': '/privacy',
  '/projects': '/projects',
  '/projects/new': '/projects/new',
  '/projects/:code': '/projects/P1',
  '/projects/:code/edit': '/projects/P1/edit',
  '/projects/:code/studies/new': '/projects/P1/studies/new',
  '/projects/:code/studies/:studyCode': '/projects/P1/studies/S1',
  '/projects/:code/studies/:studyCode/edit': '/projects/P1/studies/S1/edit',
  '/projects/:code/studies/:studyCode/subjects/new': '/projects/P1/studies/S1/subjects/new',
  '/projects/:code/studies/:studyCode/samples/new': '/projects/P1/studies/S1/samples/new',
  '/projects/:code/studies/:studyCode/assays/new': '/projects/P1/studies/S1/assays/new',
  '/projects/:code/studies/:studyCode/data-files/new': '/projects/P1/studies/S1/data-files/new',
  '/subjects/:subjectId': '/subjects/one',
  '/subjects/:subjectId/edit': '/subjects/one/edit',
  '/samples/:sampleId': '/samples/one',
  '/samples/:sampleId/edit': '/samples/one/edit',
  '/assays/:assayId': '/assays/one',
  '/assays/:assayId/edit': '/assays/one/edit',
  '/data-files/:dataFileId': '/data-files/one',
  '/data-files/:dataFileId/edit': '/data-files/one/edit',
  '/studies': '/studies',
  '/studies/new': '/studies/new',
  '/subjects': '/subjects',
  '/samples': '/samples',
  '/assays': '/assays',
  '/data-files': '/data-files',
  '/users': '/users',
  '/profile': '/profile',
}

const PAGES = [
  ...PAGE_ADDRESSES.map((address) => EXAMPLES[address]),
  // Capital letters, slashes at the end and encoded characters.
  '/About',
  '/PROJECTS/P1/Studies/S1/EDIT',
  '/about/',
  '/projects/P1//',
  '/projects/a%20b',
  '/projects/a%2Fb',
  '/projects/%zz',
  '/%61bout',
  // The home page with a slash at the end, as React Router sees it.
  '//',
]

const NOT_PAGES = [
  '/no-such-page',
  '/api',
  '/apis',
  '/wp-login.php',
  '/projects/P1/nope',
  '/samples/one/edit/more',
  '/assets/x.js',
  '//about',
  '/projects//edit',
  '/%61bout/%zz',
]

const CASES: [string, boolean][] = [
  ...PAGES.map((path): [string, boolean] => [path, true]),
  ...NOT_PAGES.map((path): [string, boolean] => [path, false]),
]

beforeEach(() => {
  // The pages' data never arrives: only which page is shown matters here.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>(() => undefined)),
  )
  // React Router warns of an address it can't decode.
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

describe('isPageAddress', () => {
  it.each(CASES)('says whether %s is a page: %s', (path, expected) => {
    expect(isPageAddress(path)).toBe(expected)
  })

  it.each(CASES)("agrees with the app's routes about %s", (path) => {
    render(
      <TestProviders route={path}>
        <App />
      </TestProviders>,
    )

    const found = screen.queryByRole('heading', { name: 'Page not found' }) === null
    expect(isPageAddress(path)).toBe(found)
  })
})
