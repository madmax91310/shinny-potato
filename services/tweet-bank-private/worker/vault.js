// The identity header is set by Sites dispatch only. Never accept an owner from the caller.
export async function vaultApi(request, env, user, json, readJsonBody) {
  if (!user) return json({},401)
  const account = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode('bank-v1:'+user))), b=>b.toString(16).padStart(2,'0')).join('')
  if (request.method==='GET') return json({account})
  if (request.method!=='POST' || request.headers.get('Origin')!==new URL(request.url).origin ||
      request.headers.get('Content-Type')!=='application/json') return json({},403)
  const parsed=await readJsonBody(request,1510000)
  if (parsed.error) return parsed.error
  const body=parsed.value
  if (body?.account!==account) return json({},403)
  const {profile,revision,operation,envelope}=body
  if (typeof profile!=='string' || !/^[a-f0-9]{64}$/.test(profile) ||
      !Number.isSafeInteger(revision) || revision<0) return json({},400)
  const row=()=>env.DB.prepare('SELECT revision,operation,envelope FROM vaults WHERE owner=? AND profile=?').bind(user,profile).first()
  if (body.action==='read') {
    // Avoid returning the large encrypted blob from D1 on unchanged polls.
    const current=await env.DB.prepare('SELECT revision,operation,CASE WHEN revision<>? THEN envelope END AS envelope FROM vaults WHERE owner=? AND profile=?').bind(revision,user,profile).first()
    if (!current) return json({revision:0})
    return json(current.revision===revision ? {revision,operation:current.operation} : current)
  }
  if (body.action!=='write' || typeof operation!=='string' || !/^[a-f0-9-]{36}$/.test(operation) ||
      typeof envelope!=='string' || envelope.length>1500000 ||
      !/^[A-Za-z0-9+/]{22}==\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{24,}={0,2}$/.test(envelope))
    return json({},400)
  // One conditional statement. Never recreate a disappeared row from a stale revision.
  const saved=revision===0
    ? await env.DB.prepare('INSERT INTO vaults VALUES (?,?,1,?,?) ON CONFLICT(owner,profile) DO NOTHING RETURNING revision')
      .bind(user,profile,operation,envelope).first()
    : await env.DB.prepare('UPDATE vaults SET revision=revision+1,operation=?,envelope=? WHERE owner=? AND profile=? AND revision=? RETURNING revision')
      .bind(operation,envelope,user,profile,revision).first()
  if (!saved) {
    const current=await row()
    if (current?.operation!==operation || current.envelope!==envelope || current.revision!==revision+1)
      return json({},409)
  }
  return json({operation,revision:revision+1})
}
