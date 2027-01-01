// The address of every page of the site, as React Router patterns. App.tsx makes its routes from
// this list, and the Worker uses it to answer 404 to any other address, so this file must import
// nothing.
export const PAGE_ADDRESSES = [
  '/',
  '/about',
  '/privacy',
  '/projects',
  '/projects/new',
  '/projects/:code',
  '/projects/:code/edit',
  '/projects/:code/studies/new',
  '/projects/:code/studies/:studyCode',
  '/projects/:code/studies/:studyCode/edit',
  '/projects/:code/studies/:studyCode/subjects/new',
  '/projects/:code/studies/:studyCode/samples/new',
  '/projects/:code/studies/:studyCode/assays/new',
  '/projects/:code/studies/:studyCode/data-files/new',
  '/subjects/:subjectId',
  '/subjects/:subjectId/edit',
  '/samples/:sampleId',
  '/samples/:sampleId/edit',
  '/assays/:assayId',
  '/assays/:assayId/edit',
  '/data-files/:dataFileId',
  '/data-files/:dataFileId/edit',
  '/studies',
  '/studies/new',
  '/subjects',
  '/samples',
  '/assays',
  '/data-files',
  '/users',
  '/profile',
] as const

export type PageAddress = (typeof PAGE_ADDRESSES)[number]

// A ":name" stands for one or more characters other than "/". As in React Router, letter case
// doesn't matter and slashes at the end are allowed.
const PATTERNS = PAGE_ADDRESSES.map((address) => {
  const pattern = (address === '/' ? '' : address).replace(/:\w+/g, '[^/]+')
  return new RegExp(`^${pattern}/*$`, 'i')
})

// React Router decodes an address before matching it (so "/%61bout" is the About page), keeping
// an encoded slash as it is, and leaves the whole address alone if any of it can't be decoded.
function decoded(pathname: string): string {
  try {
    return pathname
      .split('/')
      .map((part) => decodeURIComponent(part).replace(/\//g, '%2F'))
      .join('/')
  } catch {
    return pathname
  }
}

// Whether the site has a page at this path. Only the shape of the address is checked: one for a
// record that doesn't exist, such as /projects/NOPE, counts too. Knowing better would mean asking
// the API, and so waking the database, for every page. Those pages already ask search engines not
// to list them.
export function isPageAddress(pathname: string): boolean {
  const path = decoded(pathname)
  return PATTERNS.some((pattern) => pattern.test(path))
}
