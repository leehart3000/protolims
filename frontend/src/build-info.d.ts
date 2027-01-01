// Set by vite.config.ts (see buildInfo there).
interface ImportMetaEnv {
  readonly VITE_APP_VERSION: string
  readonly VITE_APP_COMMIT: string
  readonly VITE_APP_ENVIRONMENT: string
  // The site's details as JSON, or empty for none (see siteBuild.ts).
  readonly VITE_SITE_DETAILS: string
}
