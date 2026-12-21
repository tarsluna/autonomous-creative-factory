import http from 'node:http'
import fs from 'node:fs'
import {Readable} from 'node:stream'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
process.umask(0o077)
const port=Number(process.env.PORT_USINE||4870),host='127.0.0.1:'+port,base='http://'+host
import {cle,garder,ESSAIS,ENV} from './local/cles.mjs'
const account=Symbol.for('usine.kie')
globalThis[account]=await cle('kie')
const annexes={vidlab:ENV.vidlab,elevenlabs:ENV.elevenlabs,fal:ENV.fal,pexels:ENV.pexels}
for(const [nom,env] of Object.entries(annexes)){const v=await cle(nom);if(v)process.env[env]=v}
delete process.env.KIE_API_KEY
const NOMS={
 vidlab:['VidLab','Conseillée : une seule clé fait tout. Images (GPT Image 2.6, 0,02 $), vidéos et plans des dramas (Muse Video, Seedance, Kling, Veo…), voix, musique et textes (Claude). vidlab.ai, menu API.'],
 kie:['Kie','L’autre fournisseur, en secours ou à la place de VidLab : images, vidéos (Seedance, Kling), voix, musique et textes. kie.ai, menu API Key.'],
 elevenlabs:['ElevenLabs','Facultatif : ta propre voix off, avec l’instant exact de chaque mot. Sans elle, la voix passe par VidLab, sinon par Kie.'],
 pexels:['Pexels','Facultatif et gratuit : les plans d’illustration des vidéos en voix off. pexels.com/api.'],
}
const executable=nom=>(process.env.PATH??'').split(':').concat(process.env.HOME+'/.local/bin','/opt/homebrew/bin','/usr/local/bin').some(d=>fs.existsSync(d+'/'+nom))
function connexion(message){
 const pose={vidlab:!!process.env.VIDLAB_API_KEY,kie:!!globalThis[account],pexels:!!process.env.PEXELS_API_KEY,elevenlabs:!!process.env.ELEVENLABS_API_KEY}
 return fs.readFileSync('local/connexion.html','utf8').replace('MESSAGE',message?'<strong>'+message+'</strong>':'').replace('FORMULAIRES',Object.entries(NOMS).map(([id,[nom,aide]])=>`<form method="post" action="/connexion" autocomplete="off"><h2>${nom} <i class="${pose[id]?'ok':''}">${pose[id]?'reliée':'à relier'}</i></h2><p>${aide}</p><div><input type="hidden" name="service" value="${id}"><input name="cle" type="password" aria-label="Clé ${nom}" placeholder="${pose[id]?'Remplacer la clé':'Colle ta clé ici'}" autocomplete="new-password" required><button>Relier</button></div></form>`).join('')).replace('CLAUDE',executable('claude')?'Claude Code est installé : il écrit, relit et contrôle avec ton forfait Claude.':'Claude Code n’est pas installé : les textes passent par VidLab ou Kie (payant).').replace('CODEX',executable('codex')?'Codex est installé : il dessine les images avec ton forfait ChatGPT, à 0 crédit.':'Codex n’est pas installé : les images passent par VidLab ou Kie (payant).')
}
for(const k of Object.keys(process.env))if(/^(DATABASE_|BUCKET_|POSTGRES_|PGHOST|PGPASSWORD|OS_USINE_)/.test(k))delete process.env[k]
Object.assign(process.env,{USINE_EXECUTEUR:'local',USINE_CODEX:'poste',USINE_BASE:'postgres',USINE_FICHIERS:process.cwd()+'/donnees/fichiers',NODE_ENV:'development'})
let app
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','no-referrer')
 function reply(status,body,type='text/plain; charset=utf-8'){res.writeHead(status,{'content-type':type});res.end(body)}
 try{
  if(req.headers.host!==host||!req.url.startsWith('/')||req.url.startsWith('//')||(req.headers.origin&&req.headers.origin!==base)||(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==base))return reply(403,'Origine refusée')
  const url=new URL(req.url,base), p=url.pathname
  if(p==='/connexion'&&req.method==='GET'){
   res.setHeader('Content-Security-Policy',"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'")
   return reply(200,connexion(url.searchParams.has('erreur')?'Cette clé est refusée. Vérifie-la et réessaie.':''),'text/html; charset=utf-8')
  }
  if(p==='/connexion'&&req.method==='POST'){
   let body=''
   for await (const part of req){body+=part;if(body.length>2048)return reply(413,'Requête trop longue')}
   const form=new URLSearchParams(body),service=form.get('service'),valeur=form.get('cle')?.trim()
   let target='/connexion?erreur=1'
   if(NOMS[service]&&valeur&&await ESSAIS[service](valeur)){
    garder(service,valeur)
    if(service==='kie')globalThis[account]=valeur; else process.env[annexes[service]]=valeur
    target='/connexion'
   }
   res.writeHead(303,{location:target});return res.end()
  }
  if(p==='/etat-local')return reply(200,JSON.stringify({usine:'locale',vidlab:!!process.env.VIDLAB_API_KEY,kie:!!globalThis[account],ready:fs.existsSync('local/backend.ts')}),'application/json')
  if(!fs.existsSync('local/backend.ts'))return reply(503,'Connexion enregistrée pour cette session. Le chargement de l’éditeur est en cours.')
  if(!app)app=import('./local/backend.ts').then(mod=>mod.boot()).catch(e=>{app=null;throw e})
  const handle=await app
  const response=await handle(new Request(url,{method:req.method,headers:req.headers,...(['GET','HEAD'].includes(req.method)?{}:{body:Readable.toWeb(req),duplex:'half'})}))
  res.writeHead(response.status,Object.fromEntries(response.headers))
  if(!response.body||req.method==='HEAD')return res.end()
  const stream=Readable.fromWeb(response.body)
  stream.on('error',()=>res.destroy()); res.on('close',()=>stream.destroy());stream.pipe(res)
 }catch(e){console.error(String(e.message).slice(0,200),e.stack?.split('\n').slice(1,4).join('\n'));if(!res.headersSent)reply(500,'Le studio ne peut pas traiter cette demande.');else res.destroy()}
})
server.listen(port,'127.0.0.1',()=>{console.log(base);fetch(base+'/api/admin/os/usine').then(r=>r.body?.cancel()).catch(()=>{})})
