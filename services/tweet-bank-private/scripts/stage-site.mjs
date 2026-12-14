// Package only the compiled public client, Worker sources and schema. No credentials or runtime data.
import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const target=resolve(process.argv[2]||'.')
const id=process.argv[3]
assert(/^appgprj_[0-9a-f]{32}$/.test(id),'Pass the target project ID explicitly')
const manifest=JSON.parse(readFileSync(join(target,'.openai/hosting.json')))
assert.equal(manifest.project_id,id)
assert.equal(manifest.d1,'DB')
assert.notEqual(root,target+'/')
assert.equal(execFileSync('git',['rev-parse','--show-toplevel'],{cwd:target,encoding:'utf8'}).trim(),target)
execFileSync('git',['diff','--quiet'],{cwd:target})
execFileSync('git',['diff','--cached','--quiet'],{cwd:target})
const journal='drizzle/meta/_journal.json'
if (existsSync(join(target,journal))) {
  const prior=JSON.parse(readFileSync(join(target,journal)))
  const next=JSON.parse(readFileSync(join(root,journal)))
  assert.deepEqual(next.entries.slice(0,prior.entries.length),prior.entries)
  for(const entry of prior.entries) {
    const file='drizzle/'+entry.tag+'.sql'
    assert(readFileSync(join(target,file)).equals(readFileSync(join(root,file))), 'Existing migration differs')
  }
}
const sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()
execFileSync('git',['diff','--quiet','HEAD','--','.', '../../src'],{cwd:root})
execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root,stdio:'inherit'})
const source=readFileSync(join(root,'dist/server/index.js'),'utf8')
const pos=source.lastIndexOf('\nconst CLIENT=')
assert(pos>0)
const client=source.slice(pos+'\nconst CLIENT='.length,source.indexOf(';\n',pos))
assert(JSON.parse(client)['/vault.js'])
function put(path,text) {
  const file=join(target,path)
  mkdirSync(dirname(file),{recursive:true})
  if(text===undefined) copyFileSync(join(root,path),file)
  else writeFileSync(file,text)
}
for (const name of readdirSync(join(root,'drizzle')).filter(f=>f.endsWith('.sql'))) put('drizzle/'+name)
for (const path of ['drizzle/meta/_journal.json','worker/index.js','worker/vault.js','worker/shell.js',
  'worker/catalog.js','worker/discovery.js','worker/page.js','scripts/validate-artifact.mjs','scripts/build.sh','scripts/preview.mjs','tests/api.mjs']) put(path)
put('worker/client.json',client)
put('source-revision.txt',sha+'\n')
put('.gitignore','dist/\nsite.tar.gz\nnode_modules/\n')
const pkg=JSON.parse(readFileSync(join(root,'package.json')))
pkg.scripts.test='node tests/api.mjs'
put('package.json',JSON.stringify(pkg,null,2)+'\n')
const build=readFileSync(join(root,'scripts/build.mjs'),'utf8')
put('scripts/build.mjs',build.slice(0,build.indexOf('const {build}'))+
  "const client=JSON.parse(read('worker/client.json'))\n"+build.slice(build.indexOf('fs.appendFileSync')))
execFileSync('npm',['run','build'],{cwd:target,stdio:'inherit'})
assert.equal(readFileSync(join(target,'dist/server/index.js'),'utf8')===source,true,'Worker changed while packaging')
console.log('Reproducible Sites Worker',sha)
