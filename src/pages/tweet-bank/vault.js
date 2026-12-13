// Device-only, authenticated profiles. Keys stay in memory until lock or navigation.
const encode = value => new TextEncoder().encode(value)
const random = size => crypto.getRandomValues(new Uint8Array(size))
const pack = bytes => {
  let s = ''
  for (let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(s)
}
const unpack = str => Uint8Array.from(atob(str),ch=>ch.charCodeAt(0))

export async function openProfile(name, secret, create, storage=localStorage, backup=null) {
  if (!name.trim() || secret.length<10) throw Error('Indiquez un profil et une phrase secrète de 10 caractères minimum.')
  const id = 'tb-vault-1-'+pack(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(name.trim()))))
  let previous = storage.getItem(id)
  if ((create || backup) && previous!==null) throw Error('Ce profil existe déjà.')
  if (!create && !backup && previous===null) throw Error('Profil introuvable sur ce navigateur.')
  const source = backup || previous
  const salt = create ? random(16) : unpack(JSON.parse(source).salt)
  const material = await crypto.subtle.importKey('raw',encode(secret),'PBKDF2',false,['deriveKey'])
  const key = await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  const algorithm = iv=>({name:'AES-GCM',iv,additionalData:encode(id)})
  async function decode(data) {
    const bytes=await crypto.subtle.decrypt(algorithm(unpack(data.iv)),key,unpack(data.cipher))
    return JSON.parse(new TextDecoder().decode(bytes))
  }
  async function commit(value) {
    const iv=random(12)
    const bytes=await crypto.subtle.encrypt(algorithm(iv),key,encode(JSON.stringify(value)))
    const raw=JSON.stringify({salt:pack(salt),iv:pack(iv),cipher:pack(new Uint8Array(bytes))})
    function write() {
      if (storage.getItem(id)!==previous) throw Error('Profil modifié dans un autre onglet. Exportez votre travail avant de rouvrir le profil.')
      storage.setItem(id,raw)
      previous=raw
    }
    if (typeof window !== 'undefined' && globalThis.navigator?.locks) await navigator.locks.request(id,write)
    else write()
  }
  const value=create ? {items:[],drafts:{},dates:{}} : await decode(JSON.parse(source))
  if (create || backup) await commit(value)
  let queue=Promise.resolve()
  return {id,value,exportRaw:()=>previous,save(next) {
    queue=queue.then(()=>commit(next))
    return queue
  }}
}
