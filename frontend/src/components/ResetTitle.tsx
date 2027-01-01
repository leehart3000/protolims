import { useLayoutEffect } from 'react'

import { APP_NAME } from '../titles'

// index.html carries the home page's title, which mustn't stay on another page while it loads.
// This comes before the pages in App, so that it runs before they set their own.
export function ResetTitle() {
  useLayoutEffect(() => {
    document.title = APP_NAME
  }, [])
  return null
}
