import { useLayoutEffect } from 'react'

import { APP_NAME } from './titles'

// Sets the browser's title while a page is shown, and puts the plain name back when it goes,
// so that a page still loading never has the title of the one before.
export function useDocumentTitle(title: string) {
  useLayoutEffect(() => {
    document.title = title
    return () => {
      document.title = APP_NAME
    }
  }, [title])
}
