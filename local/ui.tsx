import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Toaster} from 'sonner'
import {PanelLeft,KeyRound} from 'lucide-react'
import {Usine} from '@/components/usine/Usine'
import {VoletUsine} from '@/components/usine/VoletUsine'
import {Marques} from '@/components/usine/Marques'
import {useSearchParams} from 'next/navigation'
const replace=history.replaceState.bind(history)
history.replaceState=(...args)=>{replace(...args);window.dispatchEvent(new Event('popstate'))}
function App(){
 const [side,toggle]=useState(window.innerWidth>900)
 const [cles,set]=useState<{vidlab:boolean;kie:boolean}|null>(null)
 const params=useSearchParams(),vue=params.get('vue')
 useEffect(()=>{fetch('/etat-local').then(r=>r.json()).then(set).catch(()=>{})},[])
 const manque=cles&&!cles.vidlab&&!cles.kie?'VidLab':null
 return <div data-os="" className="os-app">
 {side&&<aside id="rail"><div className="os-nav">
 <div className="os-nav-top"><b>Usine créative</b><button aria-label="Fermer le volet" className="os-nav-search" onClick={()=>toggle(false)}><PanelLeft/></button></div>
 <div onClick={e=>{if(window.innerWidth<=900&&(e.target as HTMLElement).closest('a'))toggle(false)}} style={{display:'contents'}}><VoletUsine/></div>
 <div className="localNav"><a className="os-nav-item" href="/connexion"><KeyRound/>{manque?`Relier ${manque}`:'Connexions'}</a></div>
 </div></aside>}
 <div className="os-main">{!side&&<div className="localTop"><button className="os-nav-search" aria-label="Ouvrir le volet" onClick={()=>toggle(true)}><PanelLeft/></button>Usine créative</div>}
 <main data-plein="">{vue==='marque'?<Marques marque={params.get('ref')}/>:<Usine/>}</main></div>
 <Toaster theme="dark" position="top-center" closeButton/>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
