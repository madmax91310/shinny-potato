export function vaultPage(path, user) {
  const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' https://madmax91310.github.io; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}
  if (!user) return new Response('<a href="/signin-with-chatgpt?returnTo=%2Fvault" target="_top">Se connecter avec ChatGPT</a>',
    {status:401,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
  if (path==='/vault') return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Banque privée</title><link rel="stylesheet" href="/vault.css"><body><a href="/">Mes tweets</a> · <a href="/signout-with-chatgpt?returnTo=%2Fvault" target="_top">Déconnexion</a> · <a href="https://madmax91310.github.io/shinny-potato/banque-tweets?local=1">Banque locale</a><main id="bank"></main><script src="/vault.js"></script></body></html>`,
    {headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
  return new Response(CLIENT[path],{headers:{...headers,'Content-Type':path.endsWith('.js')?'text/javascript':'text/css'}})
}
