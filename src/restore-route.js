// Restauration des liens directs GitHub Pages ; aucune redirection vers un domaine externe.
export function getRestoredRoute(href, baseUrl) {
  const current = new URL(href);
  const route = current.searchParams.get('__route');
  // The former France en cartes entry also accepted an explicit index.html.
  if (!route) {
    if (!current.pathname.startsWith(baseUrl) || !current.pathname.endsWith('/index.html')) return null;
    return current.pathname.slice(0, -'index.html'.length) + current.search + current.hash;
  }
  const target = new URL(route, current.origin);
  if (target.origin !== current.origin || !target.pathname.startsWith(baseUrl) || target.pathname === baseUrl) return null;
  return target.pathname + target.search + target.hash;
}
