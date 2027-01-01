// Browser titles, shared with the build, which writes the home page's into the link preview.
export const APP_NAME = 'ProtoLIMS'
export const HOME_TITLE = `${APP_NAME} | Laboratory information management system`

export function pageTitle(heading: string): string {
  return `${heading} | ${APP_NAME}`
}
