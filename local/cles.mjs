import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
/** Les clés vivent hors du projet, lisibles par toi seul : ~/.config/usine-creative/<nom>. Le dépôt n'en contient jamais. */
export const DOSSIER_CLES=process.env.USINE_CLES?.trim()||path.join(os.homedir(),'.config','usine-creative')
export const ENV={vidlab:'VIDLAB_API_KEY',kie:'KIE_API_KEY',elevenlabs:'ELEVENLABS_API_KEY',fal:'FAL_KEY',pexels:'PEXELS_API_KEY'}
const lire=f=>{try{return fs.readFileSync(f,'utf8').trim()}catch{return ''}}
/** La clé d'un service : la variable d'environnement d'abord, sinon le fichier du dossier des clés. */
export async function cle(nom){
 return process.env[ENV[nom]]?.trim()||lire(path.join(DOSSIER_CLES,nom))
}
export function garder(nom,valeur){const f=path.join(DOSSIER_CLES,nom);if(!valeur){fs.rmSync(f,{force:true});return}fs.mkdirSync(DOSSIER_CLES,{recursive:true,mode:0o700});fs.writeFileSync(f,valeur,{mode:0o600})}
const essai=(url,tete)=>fetch(url,{headers:tete,redirect:'error',signal:AbortSignal.timeout(15000)}).then(r=>r.ok).catch(()=>false)
/** Une clé n'est gardée qu'après un appel gratuit qui la reconnaît. */
export const ESSAIS={
 vidlab:async k=>essai('https://vidlab.ai/v1/balance',{authorization:'Bearer '+k}),
 kie:async k=>{const r=await fetch('https://api.kie.ai/api/v1/chat/credit',{headers:{authorization:'Bearer '+k},redirect:'error',signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null).catch(()=>null);return r?.code===200&&typeof r.data==='number'},
 pexels:async k=>essai('https://api.pexels.com/videos/search?query=kitchen&per_page=1',{authorization:k}),
 elevenlabs:async k=>essai('https://api.elevenlabs.io/v1/user',{'xi-api-key':k}),
 fal:async k=>essai('https://queue.fal.run/fal-ai/fast-sdxl/requests/0/status',{authorization:'Key '+k}).then(()=>true),
}
