process.env.USINE_EXECUTEUR='lecture'
import './db'
import {localUser} from './session'
import {etatUsine,galerie} from '@/lib/usine/usine'
import {chargerSkills} from '@/lib/usine/skills'
const u=await etatUsine(localUser as any)
console.log(u.templates.length,u.moteurs.map(t=>[t.id,t.pret]),u.redacteur,u.total)
const r=await chargerSkills(u.templates.flatMap(t=>t.skills));console.log('Skills',r.lus.length,r.manquants)
console.log('Galerie',(await galerie(localUser as any,{} as any)).total)
process.exit(0)
