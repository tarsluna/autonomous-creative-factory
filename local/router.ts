import './db'
import fs from 'node:fs'
import path from 'node:path'
import {MIME_POLICES} from './mime'
const racine='src/app/api/admin/os/usine'
const header=()=>'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Usine créative</title><link rel="icon" href="/local/icone.svg"><link rel="stylesheet" href="/local/style.css?'+fs.statSync('local/style.css').mtimeMs+'"></head><body><div id="root"></div><script src="/local/ui.js?'+fs.statSync('local/ui.js').mtimeMs+'" defer></script></body></html>'
/** Les routes de l'app, lues dans le dossier : ajouter un fichier route.ts suffit. Les morceaux fixes passent avant les [variables]. */
async function routes(){
 const fichiers=(fs.readdirSync(racine,{recursive:true}) as string[]).filter(f=>f.endsWith('route.ts'))
 const liste=[]
 for(const f of fichiers){
  const morceaux=path.dirname(f)==='.'?[]:path.dirname(f).split(path.sep)
  liste.push({morceaux,mod:await import('../'+racine+'/'+f)})
 }
 return liste.sort((a,b)=>a.morceaux.filter(m=>m.startsWith('[')).length-b.morceaux.filter(m=>m.startsWith('[')).length)
}
export async function boot(){
 const liste=await routes()
 const {reveiller}=await import('@/lib/usine/file')
 const {reveiller:atelier}=await import('@/lib/usine/drama/travaux')
 reveiller();atelier()
 setInterval(()=>{reveiller();atelier()},60000).unref()
 return async (req:Request)=>{
  const u=new URL(req.url),p=u.pathname.replace(/\/$/,'')||'/'
  if(p==='/')return Response.redirect(new URL('/admin/usine',u),302)
  if(p==='/admin/usine')return new Response(header(),{headers:{'Content-Type':'text/html; charset=utf-8'}})
  const files=new Map([['/local/ui.js','text/javascript'],['/local/style.css','text/css'],['/local/work.woff2','font/woff2'],['/local/icone.svg','image/svg+xml'],...MIME_POLICES])
  if(files.has(p))return new Response(fs.readFileSync(p.slice(1)),{headers:{'Content-Type':files.get(p)!}})
  const base='/api/admin/os/usine'
  if(p===base||p.startsWith(base+'/')){
   const m=p.slice(base.length).split('/').filter(Boolean).map(x=>{try{return decodeURIComponent(x)}catch{return x}})
   for(const r of liste){
    if(r.morceaux.length!==m.length)continue
    const params:Record<string,string>={}
    if(!r.morceaux.every((x,i)=>{const v=/^\[(.+)\]$/.exec(x);if(v){params[v[1]!]=m[i]!;return true}return x===m[i]}))continue
    const f=(r.mod as any)[req.method==='HEAD'?'GET':req.method]
    if(f)return f(req,{params:Promise.resolve(params)})
   }
  }
  return Response.json({error:'Fonction indisponible dans cet espace local.'},{status:404})
 }
}
