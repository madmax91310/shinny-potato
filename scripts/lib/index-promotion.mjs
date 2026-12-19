import {createHash,randomUUID} from 'node:crypto'
import {readFileSync,writeFileSync,renameSync,rmSync} from 'node:fs'

export function fingerprint(paths) {
  const hash = createHash('sha256')
  for (const path of paths) hash.update(String(path)).update(createHash('sha256').update(readFileSync(path)).digest())
  return hash.digest('hex')
}

// The qualified registry is the only durable promotion unit. The render
// projection is disposable and regenerated from the registry on each build.
export function promote(path, contents, unchanged) {
  const temporary = new URL(path.href + '.' + randomUUID())
  try {
    writeFileSync(temporary,contents,{flag:'wx'})
    if (!unchanged()) throw Error('Entrées modifiées pendant la qualification, promotion reportée')
    renameSync(temporary,path)
  } finally { rmSync(temporary,{force:true}) }
}
