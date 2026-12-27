import assert from 'node:assert/strict'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {copyFile,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises'

const slug = 'wakeplot'
const root = fileURLToPath(new URL('../', import.meta.url))
const src = path.join(root, 'projects', slug)
const out = path.join(root, 'dist')
const dest = path.join(out, slug)
const live = 'https://winterlabs.srv1165436.hstgr.cloud'
const meta = JSON.parse(await readFile(path.join(src, 'project.json'), 'utf8'))
const esc = s => String(s).replace(/[<>"&']/g, c => ({'<':'&lt;', '>':'&gt;', '"':'&quot;', '&':'&amp;', "'":'&#39;'}[c]))

async function copyWeb(from,to){
  await mkdir(to,{recursive:true})
  for(const f of await readdir(from,{withFileTypes:true})){
    if(f.name.startsWith('.')||f.isSymbolicLink())continue
    const src=path.join(from,f.name),dest=path.join(to,f.name)
    if(f.isDirectory() && ['assets','public','data'].includes(f.name))await copyWeb(src,dest)
    if(f.isFile() && /^OFL-[a-z0-9-]+\.txt$/.test(f.name))await copyFile(src,dest)
    if(f.isFile() && /\.(?:html|m?js|css|webmanifest|json|wasm|svg|webp|png|jpe?g|woff2|vtt|csv|pdf)$/i.test(f.name) &&
       !/\.test\.|\.local\.|^project\.json|^package/.test(f.name))await copyFile(src,dest)
  }
}
assert.equal(path.dirname(out), path.resolve(root))
await rm(out, {recursive:true, force:true})
await copyWeb(src,dest)

const name=esc(meta.name)
const film=live+'/films/'+slug+'.mp4'
const captions=meta.captions?'<track default kind="captions" srclang="en" label="English" src="captions.vtt">':''
const page=(title,body)=>'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{max-width:72rem;margin:0 auto;background:#131516;color:#f4f5f6;padding:5vw;font:1.1rem/1.6 system-ui}a{color:#ffc364}video{display:block;width:100%;aspect-ratio:16/9}</style><main>'+body+'</main></html>'
await writeFile(path.join(dest,'watch.html'),page(name+' | Demo','<h1>'+name+'</h1><video controls playsinline preload="metadata" poster="poster.jpg" src="'+film+'">'+captions+'</video><p>'+esc(meta.pitch)+'</p><a href="./">Open '+name+'</a> · <a href="'+film+'">Download film</a>'))
await writeFile(path.join(out,'index.html'),page(name,'<meta http-equiv="refresh" content="0;url=./'+slug+'/"><a href="./'+slug+'/">Open '+name+'</a>'))
await writeFile(path.join(out,'catalog.json'),JSON.stringify([{slug,...meta}]))
console.log('Built '+meta.name+' in dist/'+slug+'/')
