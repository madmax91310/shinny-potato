// Legacy local exports retain their original salt, envelope and authenticated profile name.
const encode = value => new TextEncoder().encode(value)
const random = size => crypto.getRandomValues(new Uint8Array(size))
const pack = bytes => {
  let s = ''
  for (let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(s)
}
const unpack = str => Uint8Array.from(atob(str),ch=>ch.charCodeAt(0))
export async function cipherFor(name,secret) {
  if (!name.trim() || secret.length<10) throw Error('Indiquez un profil et une phrase secrète de 10 caractères minimum.')
  const id='tb-vault-1-'+pack(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(name.trim()))))
  const material=await crypto.subtle.importKey('raw',encode(secret),'PBKDF2',false,['deriveKey'])
  const keys=new Map()
  async function key(salt) {
    if (!keys.has(salt)) keys.set(salt,crypto.subtle.deriveKey({name:'PBKDF2',salt:unpack(salt),iterations:600000,hash:'SHA-256'},material,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']))
    return keys.get(salt)
  }
  const algorithm=(iv,scope)=>({name:'AES-GCM',iv,additionalData:encode(id+scope)})
  return {id,
    async seal(value,scope='',salt=pack(random(16))) {
      const iv=random(12)
      const bytes=await crypto.subtle.encrypt(algorithm(iv,scope),await key(salt),encode(JSON.stringify(value)))
      return {salt,iv:pack(iv),cipher:pack(new Uint8Array(bytes))}
    },
    async read({iv,salt,cipher},scope='') {
      if (unpack(iv).length!==12 || unpack(salt).length!==16) throw Error('Sauvegarde invalide.')
      const bytes=await crypto.subtle.decrypt(algorithm(unpack(iv),scope),await key(salt),unpack(cipher))
      return JSON.parse(new TextDecoder().decode(bytes))
    },
    clear(){ keys.clear() }
  }
}

export async function openProfile(name, secret, create, storage=localStorage, backup=null) {
  const codec=await cipherFor(name,secret)
  const {id}=codec
  let previous=storage.getItem(id)
  if ((create || backup) && previous!==null) throw Error('Ce profil existe déjà.')
  if (!create && !backup && previous===null) throw Error('Profil introuvable sur ce navigateur.')
  const source=JSON.parse(backup || previous)
  let salt=source?.salt
  async function commit(value) {
    const data=await codec.seal(value,'',salt)
    salt=data.salt
    const raw=JSON.stringify(data)
    function write() {
      if (storage.getItem(id)!==previous) throw Error('Profil modifié dans un autre onglet. Exportez votre travail avant de rouvrir le profil.')
      storage.setItem(id,raw)
      previous=raw
    }
    if (typeof window !== 'undefined' && globalThis.navigator?.locks) await navigator.locks.request(id,write)
    else write()
  }
  const value=create ? {items:[],drafts:{},dates:{}} : await codec.read(source)
  if (create || backup) await commit(value)
  let queue=Promise.resolve()
  return {id,value,exportRaw:()=>previous,save(next) {
    queue=queue.catch(()=>{}).then(()=>commit(next))
    return queue
  }}
}
