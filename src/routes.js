// Routes outside the TOOLS catalogue, shared by React and the Pages build.
export const DAILY = 'ma-journee'
export const TWEET_MIDI = 'tweet-midi'
export const REDIRECTS = {
  'impact-frais/*': '/',
  'simulateur-patrimoine/*': '/',
  'portefeuilles-ia/*': '/',
  'presentation-assurance-vie': '/presentations?famille=insurance',
  'presentation-scpi': '/presentations?famille=scpi',
}

// Pages serves directories with a trailing slash. Keep the existing catalogue
// and localStorage keys for both direct visits and in-app navigation.
export function toolPath(pathname) {
  return pathname === '/' ? pathname : pathname.replace(/\/$/, '')
}
