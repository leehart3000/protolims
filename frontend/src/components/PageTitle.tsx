import type { LucideIcon } from 'lucide-react'
import { useLayoutEffect } from 'react'

import { pageTitle } from '../titles'
import { useDocumentTitle } from '../useDocumentTitle'

// Asks search engines not to list a page, while it's shown.
function NoIndex() {
  useLayoutEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.append(meta)
    return () => {
      meta.remove()
    }
  }, [])
  return null
}

// A page heading in the wordmark's style: an optional "Label:" like "Proto",
// then the title like "LIMS". With `icon`, the kind of record the page is about (from
// icons.ts) comes first, so it's clear at a glance what sort of page this is. The browser's
// title follows the heading. With `notFound`, search engines are asked not to list the page.
export function PageTitle({
  label,
  icon: Icon,
  notFound = false,
  children,
}: {
  label?: string
  icon?: LucideIcon
  notFound?: boolean
  children: string
}) {
  useDocumentTitle(pageTitle(label ? `${label}: ${children}` : children))
  return (
    <h1 className="flex items-start gap-2.5 font-brand text-2xl tracking-tight sm:text-3xl">
      {notFound && <NoIndex />}
      {Icon && (
        <Icon
          aria-hidden="true"
          className="mt-0.5 size-6 shrink-0 text-primary sm:mt-1 sm:size-7"
        />
      )}
      {/* Long names with no spaces (such as plex names) wrap rather than overflow. */}
      <span className="min-w-0 wrap-anywhere">
        {label && (
          <>
            <span className="font-normal text-fg">{label}:</span>{' '}
          </>
        )}
        <span className="font-bold">{children}</span>
      </span>
    </h1>
  )
}
