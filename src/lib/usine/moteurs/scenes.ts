import { taille, type Concept, type Format, type Message, type Paire } from "../types";
import { SCENES_VIDEO, type GenreVideo } from "./scenes-video";

/**
 * Les scènes du moteur Motion : une page HTML par vidéo, sans réseau, dont chaque image se calcule à partir du temps
 * (`window.aller(secondes)`). Les mots sont du vrai texte : jamais une faute, jamais une lettre déformée.
 * Règles du skill « videos-courtes » : deux mondes, une seule coupe franche, une idée = un geste, aucune 3D.
 */
export type GenreScene = "chiffre" | "photo" | "notifications" | "conversation" | "agenda" | "carton" | GenreVideo;
export type Polices = { sans: string };
/** `plus` : ce qu'un habillage reçoit en plus des champs (les repères des sous-titres, l'instant d'une bascule). */
export type DonneesScene = { genre: GenreScene; concept: Concept; format: Format; marque: string; /** La marque enregistrée : sa carte de fin. */ ref?: string | null; logo: string | null; fond: string | null; duree: number; plus?: unknown };

const txt = (v: unknown) => (typeof v === "string" ? v : Array.isArray(v) ? v.filter((x) => typeof x === "string").join(" ") : "");
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" ? [v] : []);
/** Le JSON posé dans la page : aucune balise ne peut en sortir. */
const sur = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/[\u2028\u2029]/g, " ");

const STYLE = (l: number, h: number, accent: string, police: string) => `
${police}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${l}px;height:${h}px;overflow:hidden;background:#F7F4EE;-webkit-font-smoothing:antialiased}
:root{--a:${accent};--i:#1C1A17;--p:#F7F4EE;--m:${Math.round(l * 0.085)}px;--serif:"Bodoni Moda",Didot,"Playfair Display","Times New Roman",serif;--sans:Jost,"Avenir Next","Helvetica Neue",Arial,sans-serif;--sys:-apple-system,"SF Pro Text","Helvetica Neue",Arial,sans-serif}
.e{position:absolute;inset:0;overflow:hidden}
.serif{font-family:var(--serif);font-variation-settings:"opsz" 26;font-weight:400;letter-spacing:-.012em;line-height:1.06}
.cap{font-family:var(--sans);font-weight:400;letter-spacing:.26em;text-transform:uppercase;font-size:${Math.round(l * 0.0235)}px;line-height:1.4}
.ligne{display:block;overflow:hidden;padding:.08em 0 .3em;margin:-.08em 0 -.3em}.ligne>span{display:block;will-change:transform}
.filet{height:2px;width:${Math.round(l * 0.12)}px;background:currentColor;transform-origin:left}
.serif.grand{font-variation-settings:"opsz" 96}
.ital{font-family:var(--serif);font-variation-settings:"opsz" 20;font-style:italic;line-height:1.24}.ital,.ital>div{text-wrap:balance}
.carte{background:var(--p);color:var(--i);display:flex;flex-direction:column;justify-content:center;padding:var(--m)}
.logo{position:absolute;left:var(--m);bottom:${h / l > 1.6 ? Math.round(h * 0.215) : Math.round(l * 0.081)}px;line-height:0}.logo img{max-height:${Math.round(l * 0.066)}px;max-width:${Math.round(l * 0.34)}px;width:auto;height:auto;display:block}
.nom{position:absolute;left:var(--m);bottom:${h / l > 1.6 ? Math.round(h * 0.215) : Math.round(l * 0.085)}px;font-family:var(--sans);letter-spacing:.2em;text-transform:uppercase;font-size:${Math.round(l * 0.022)}px}`;

/** Le moteur dans la page : quelques fonctions, aucune bibliothèque, aucun hasard. */
const OUTILS = `
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const B=(x,a,b)=>Math.max(a,Math.min(b,x)), P=(t,a,d)=>B((t-a)/d,0,1);
const out=x=>1-Math.pow(1-x,4), inout=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2, expo=x=>x>=1?1:1-Math.pow(2,-10*x);
const ressort=x=>x<=0?0:x>=1?1:1-Math.exp(-6.2*x)*Math.cos(7.4*x);
const E=s=>{const d=document.createElement('div');d.textContent=s==null?'':String(s);return d.innerHTML};
const lignes=xs=>xs.map(x=>'<span class="ligne"><span>'+E(x)+'</span></span>').join('');
const lever=(sel,t,d,pas)=>$$(sel).forEach((x,i)=>{const k=out(P(t,d+i*(pas||.16),.9));x.style.transform='translateY('+(118*(1-k))+'%)'});
const paraitre=(x,t,d,dur)=>{if(!x)return;const k=out(P(t,d,dur||.6));x.style.opacity=k;x.style.transform='translateY('+(16*(1-k))+'px)'};
const tracer=(x,t,d)=>{if(x)x.style.transform='scaleX('+inout(P(t,d,.7))+')'};
/* Une longue ligne coupée en lignes courtes et équilibrées, pour s'écrire en grand. */
const couper=(x,max)=>{const l=[];for(const w of String(x||'').split(' ')){const d=l[l.length-1];if(d!=null&&(d+' '+w).length<=max)l[l.length-1]=d+' '+w;else l.push(w)}return l};
const montrer=(x,v)=>{if(x)x.style.visibility=v?'visible':'hidden'};
/* Une taille de caractères qui tient dans la largeur : la plus grande possible, jamais au-dessus du plafond. */
const tenir=(x,max,largeur)=>{let s=max;x.style.fontSize=s+'px';while(s>20&&x.scrollWidth>largeur+1){s-=2;x.style.fontSize=s+'px'}};
const tenirLignes=(sel,max,largeur)=>{const xs=$$(sel);let s=max;const mesurer=()=>xs.some(x=>{x.style.display='inline-block';x.style.whiteSpace='nowrap';x.style.fontSize=s+'px';const l=x.getBoundingClientRect().width;x.style.display='block';return l>largeur});while(s>24&&mesurer())s-=2;xs.forEach(x=>x.style.fontSize=s+'px')};
`;
/** La carte de fin, commune : étiquette, titre, filet, offre, appel, marque. */
const CARTE = `
function carte(d){return '<div class="e carte" id="carte">'+(d.etiquette?'<div class="cap" id="c-et" style="color:var(--a);margin-bottom:'+W*.045+'px">'+E(d.etiquette)+'</div>':'')+(d.titre.length?'<div class="serif" id="c-ti">'+lignes(d.titre)+'</div>':'')+(d.offre.length?'<div class="filet" id="c-fi" style="margin:'+W*.052+'px 0 '+W*.042+'px"></div><div class="ital" id="c-of" style="font-size:'+W*.047+'px">'+d.offre.map(x=>'<div>'+E(x)+'</div>').join('')+'</div>':'')+(d.appel?'<div class="cap" id="c-ap" style="margin-top:'+W*.06+'px;color:var(--a);font-weight:500"><span style="border-bottom:2px solid currentColor;padding-bottom:10px">'+E(d.appel)+'</span></div>':'')+(d.logo?'<div class="logo" id="c-lo">'+d.logo+'</div>':'<div class="nom" id="c-lo">'+E(d.marque)+'</div>')+'</div>'}
function poserCarte(){const m=W*.085;tenirLignes('#c-ti .ligne>span',W*.108,W-2*m);}
function jouerCarte(t,d0){const c=$('#carte');if(!c)return;const u=t-d0;montrer(c,u>=0);if(u<0)return;paraitre($('#c-et'),u,.1);lever('#c-ti .ligne>span',u,.2,.14);tracer($('#c-fi'),u,.75);paraitre($('#c-of'),u,.95);paraitre($('#c-ap'),u,1.45);paraitre($('#c-lo'),u,1.6)}
`;

const SCENES: Record<GenreScene, string> = {
  chiffre: `
document.body.innerHTML='<div class="e" id="m1" style="background:#BDB9B2;color:#3A3835;display:flex;flex-direction:column;justify-content:center;padding:0 var(--m)"><div class="serif" id="ma" style="font-size:'+W*.088+'px">'+lignes(D.manque)+'</div></div><div class="e" id="m2" style="background:var(--a);color:var(--p);padding:0 var(--m)"><div class="cap" id="et" style="position:absolute;top:'+H*(H/W>1.6?.15:.09)+'px;left:var(--m)">'+E(D.etiquette)+'</div><div style="position:absolute;left:var(--m);right:var(--m);top:50%;transform:translateY(-'+(H/W>1.6?66:56)+'%)"><div class="serif grand" id="ch" style="font-size:'+W*.5+'px;line-height:.86;letter-spacing:-.04em;white-space:nowrap;display:inline-block">'+E(D.chiffre)+'</div><div class="serif" id="un" style="margin-top:'+W*.03+'px">'+lignes(D.unite)+'</div></div><div style="position:absolute;left:var(--m);right:var(--m);bottom:'+H*(H/W>1.6?.22:.085)+'px"><div class="filet" id="fi"></div><div class="ital" id="ga" style="font-size:'+W*.043+'px;margin-top:'+W*.03+'px">'+E(D.garantie)+'</div><div class="cap" id="ap" style="margin-top:'+W*.032+'px;font-weight:500"><span style="border-bottom:2px solid currentColor;padding-bottom:8px">'+E(D.appel)+'</span></div></div></div>';
const m=W*.085;tenir($('#ch'),W*(H/W>1.6?.72:.6),W-2*m);tenirLignes('#un .ligne>span',W*.082,W-2*m);tenirLignes('#ma .ligne>span',W*.1,W-2*m);
const n=parseInt(String(D.chiffre).replace(/\\D/g,''),10), suf=String(D.chiffre).replace(/[\\d\\s]/g,'');
window.aller=t=>{const a=t<2.6;montrer($('#m1'),a);montrer($('#m2'),!a);
 if(a){$$('#ma .ligne>span').forEach((x,i)=>{const k=i?out(P(t,.15+i*.95,.7)):1;x.style.transform='translateY('+118*(1-k)+'%)'});return}
 const u=t-2.6;paraitre($('#et'),u,.05);const k=expo(P(u,.1,2.1));if(n&&!(n>=1900&&n<=2100))$('#ch').textContent=Math.round(n*k)+suf;$('#ch').style.opacity=out(P(u,0,.4));$('#ch').style.transform='translateY('+22*(1-out(P(u,0,1.2)))+'px)';
 lever('#un .ligne>span',u,1.7,.2);tracer($('#fi'),u,3.3);paraitre($('#ga'),u,3.5);paraitre($('#ap'),u,4.2)};`,
  photo: `
document.body.innerHTML='<div class="e" id="ph" style="background:#ddd5c8"><img src="'+D.fond+'" style="position:absolute;inset:-4%;width:108%;height:108%;object-fit:cover"><div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(247,244,238,.72) 0%,rgba(247,244,238,.34) 34%,rgba(247,244,238,0) 52%)"></div><div style="position:absolute;left:var(--m);right:var(--m);top:'+H*(H/W>1.6?.14:.085)+'px;color:var(--i)"><div class="cap" id="et" style="color:var(--a);margin-bottom:'+W*.03+'px">'+E(D.etiquette)+'</div><div class="serif" id="ti">'+lignes(D.titre)+'</div></div></div>'+carte({etiquette:D.etiquette,titre:couper(D.offre[0],19),offre:D.offre.slice(1),appel:D.appel,marque:D.marque,logo:D.logo});
const m=W*.085;tenirLignes('#ti .ligne>span',W*.112,W-2*m);tenirLignes('#c-ti .ligne>span',W*.094,W-2*m);
window.aller=t=>{const a=t<6;montrer($('#ph'),a);const im=$('#ph img');im.style.transform='scale('+(1+.075*(t/6))+') translateY('+(-6*t)+'px)';paraitre($('#et'),t,.35);lever('#ti .ligne>span',t,.6,.75);jouerCarte(t,6)};`,
  notifications: `
document.body.innerHTML='<div class="e" id="ec" style="background:#10151c;color:#fff">'+(D.fond?'<img id="im" src="'+D.fond+'" style="position:absolute;inset:-4%;width:108%;height:108%;object-fit:cover">':'<div id="im" style="position:absolute;inset:0;background:radial-gradient(120% 80% at 50% 10%,#33506b,#131a24 62%,#0a0d12)"></div>')+'<div id="vo" style="position:absolute;inset:0;background:rgba(6,9,14,.3)"></div><div id="he" style="position:absolute;left:0;right:0;top:'+H*(H/W>1.6?.12:.07)+'px;text-align:center;font-family:var(--sys)"><div style="font-size:'+W*.036+'px;font-weight:500;opacity:.9">'+E(D.date)+'</div><div style="font-size:'+W*.2+'px;font-weight:300;line-height:1;letter-spacing:-.02em;margin-top:6px">'+E(D.heure)+'</div></div><div id="no" style="position:absolute;left:'+W*.045+'px;right:'+W*.045+'px;top:'+H*(H/W>1.6?.36:.33)+'px;font-family:var(--sys)">'+D.notifs.map(n=>'<div class="n" style="display:flex;gap:'+W*.026+'px;align-items:center;background:rgba(238,240,244,.82);color:#111;border-radius:'+W*.045+'px;padding:'+W*.03+'px;margin-bottom:'+W*.02+'px"><div style="width:'+W*.085+'px;height:'+W*.085+'px;border-radius:'+W*.02+'px;background:#fff;display:flex;flex-direction:column;overflow:hidden;flex:none"><div style="height:28%;background:var(--a)"></div><div style="flex:1;display:grid;place-items:center;font-size:'+W*.036+'px;font-weight:400">8</div></div><div style="min-width:0;flex:1"><div style="font-weight:600;font-size:'+W*.034+'px;line-height:1.3">'+E(n.titre)+'</div><div style="font-size:'+W*.032+'px;line-height:1.3;opacity:.82">'+E(n.texte)+'</div></div></div>').join('')+'<div id="ex" style="text-align:center;font-size:'+W*.026+'px;opacity:.85;margin-top:8px">Exemple</div></div><div id="fin" style="position:absolute;left:var(--m);right:var(--m);top:50%;transform:translateY(-50%);text-align:center"><div class="serif" id="ti">'+lignes(D.titre)+'</div><div class="filet" id="fi" style="margin:'+W*.05+'px auto '+W*.04+'px;transform-origin:center"></div><div class="ital" id="of" style="font-size:'+W*.046+'px">'+D.offre.map(x=>'<div>'+E(x)+'</div>').join('')+'</div><div class="cap" id="ap" style="margin-top:'+W*.055+'px;font-weight:500"><span style="border-bottom:2px solid currentColor;padding-bottom:8px">'+E(D.appel)+'</span></div></div></div>';
const m=W*.085;tenirLignes('#ti .ligne>span',W*.1,W-2*m);
window.aller=t=>{const im=$('#im');const f=inout(P(t,5.7,.9));im.style.filter='blur('+(f*26)+'px) brightness('+(1-.42*f)+')';im.style.transform='scale('+(1.02+.004*t+.05*f)+')';
 $$('.n').forEach((x,i)=>{const d=.45+i*1.4;const k=ressort(P(t,d,.9));x.style.opacity=P(t,d,.18)*(1-f);x.style.transform='translateY('+(-70*(1-k)+-50*f)+'px) scale('+(.94+.06*k)+')'});
 $('#ex').style.opacity=.85*P(t,.6,.4)*(1-f);$('#he').style.opacity=1-f;$('#he').style.transform='translateY('+(-40*f)+'px)';
 montrer($('#fin'),t>5.9);lever('#ti .ligne>span',t,6.2,.2);const fi=$('#fi');fi.style.transform='scaleX('+inout(P(t,7.1,.7))+')';paraitre($('#of'),t,7.3);paraitre($('#ap'),t,8)};`,
  conversation: `
const B1='#E9E9EB',B2='#0A84FF';
document.body.innerHTML='<div class="e" id="ec" style="background:#fff;font-family:var(--sys);color:#000"><div style="position:absolute;left:0;right:0;top:0;height:'+H*(H/W>1.6?.18:.15)+'px;background:#F7F7F8;border-bottom:1px solid #D9D9DC;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:'+W*.018+'px;z-index:2"><div style="width:'+W*.095+'px;height:'+W*.095+'px;border-radius:50%;background:var(--a);color:#fff;display:grid;place-items:center;font-size:'+W*.04+'px;font-weight:600">'+E((D.contact||'?').split(/[:·]/).pop().trim()[0].toUpperCase())+'</div><div style="font-size:'+W*.026+'px;margin-top:'+W*.01+'px">'+E(D.contact)+'</div></div><div id="fil" style="position:absolute;left:'+W*.042+'px;right:'+W*.042+'px;bottom:'+H*(H/W>1.6?.22:.07)+'px;display:flex;flex-direction:column;gap:'+W*.018+'px">'+D.messages.map(x=>'<div class="b" style="align-self:'+(x.de==='eux'?'flex-end':'flex-start')+';max-width:84%;background:'+(x.de==='eux'?B2:B1)+';color:'+(x.de==='eux'?'#fff':'#000')+';border-radius:'+W*.05+'px;padding:'+W*.027+'px '+W*.038+'px;font-size:'+W*.051+'px;line-height:1.28;transform-origin:'+(x.de==='eux'?'100%':'0')+' 100%"><span class="tx">'+E(x.texte)+'</span><span class="pt" style="position:absolute">'+[0,1,2].map(()=>'<i style="display:inline-block;width:'+W*.016+'px;height:'+W*.016+'px;border-radius:50%;background:currentColor;opacity:.4;margin-right:'+W*.01+'px"></i>').join('')+'</span></div>').join('')+'</div></div>'+carte({etiquette:'',titre:D.titre,offre:D.offre,appel:D.appel,marque:D.marque,logo:D.logo});
poserCarte();const bs=$$('.b');const pas=Math.min(1.75,7.6/bs.length);
window.aller=t=>{const a=t<9;montrer($('#ec'),a);let vus=0;bs.forEach((x,i)=>{const d=i?.1+i*pas:-1,nous=D.messages[i].de==='nous';const tp=nous?.75:0;const k=ressort(P(t,d,.6));const vu=t>=d;x.style.display=vu?'block':'none';x.style.position='relative';x.style.transform='scale('+(.7+.3*k)+')';x.style.opacity=P(t,d,.14);const ecrit=nous&&t<d+tp;$('.tx',x).style.visibility=ecrit?'hidden':'visible';const p=$('.pt',x);p.style.display=ecrit?'block':'none';p.style.left=W*.034+'px';p.style.top='50%';p.style.transform='translateY(-50%)';$$('i',p).forEach((z,j)=>z.style.opacity=.3+.5*Math.max(0,Math.sin((t*6)-j*.9)))});jouerCarte(t,9)};`,
  agenda: `
const NOMS=['Lun','Mar','Mer','Jeu','Ven','Sam'];
const lus=D.entrees.map(x=>{const r=/^\\s*(lun|mar|mer|jeu|ven|sam)[a-z]*\\.?\\s*(?:[·:,-]\\s*)?(.+)$/i.exec(x);return r?{j:NOMS.findIndex(n=>n.toLowerCase()===r[1].toLowerCase()),x:r[2].trim()}:{j:-1,x}});
const J=lus.some(x=>x.j===5)?NOMS:NOMS.slice(0,5),C=J.length,R=4;
const g=W*.012,m=W*.06,cw=(W-2*m-(C-1)*g)/C,ht=H*(H/W>1.6?.3:.27),ch=Math.min((H*(H/W>1.6?.5:.66)-(R-1)*g)/R,cw*1.6);
const ordre=[1,0,2,1,3,0,2,3,1,0],prises=new Set(),suite=[1,3,0,4,2,5];
lus.forEach((x,n)=>{let c=x.j>=0&&x.j<C?x.j:suite[n%C]%C,r=ordre[n%10],k=0;while(prises.has(c+':'+r)&&k++<R)r=(r+1)%R;prises.add(c+':'+r);x.c=c;x.r=r});
lus.sort((a,b)=>a.c-b.c||a.r-b.r);
document.body.innerHTML='<div class="e" id="ag" style="background:var(--p);color:var(--i)"><div style="position:absolute;left:'+m+'px;top:'+H*(H/W>1.6?.15:.07)+'px"><div class="cap" style="color:var(--a)">'+E(D.etiquette)+'</div><div class="serif" style="font-size:'+W*.092+'px;margin-top:'+W*.02+'px">Votre semaine.</div></div>'+J.map((j,i)=>'<div class="cap" style="position:absolute;left:'+(m+i*(cw+g))+'px;top:'+(ht-W*.05)+'px;width:'+cw+'px;text-align:center;letter-spacing:.12em;opacity:.6">'+j+'</div>').join('')+Array.from({length:C*R},(_,i)=>'<div style="position:absolute;left:'+(m+(i%C)*(cw+g))+'px;top:'+(ht+Math.floor(i/C)*(ch+g))+'px;width:'+cw+'px;height:'+ch+'px;background:rgba(28,26,23,.05);border-radius:12px"></div>').join('')+lus.map(x=>'<div class="r" style="position:absolute;left:'+(m+x.c*(cw+g))+'px;top:'+(ht+x.r*(ch+g))+'px;width:'+cw+'px;height:'+ch+'px;background:var(--a);color:var(--p);border-radius:12px;padding:'+W*.014+'px;font-family:var(--sans);font-size:'+W*(C>5?.0245:.027)+'px;line-height:1.16;display:flex;align-items:flex-end;overflow:hidden;overflow-wrap:anywhere"><span>'+E(x.x)+'</span></div>').join('')+'</div>'+carte({etiquette:D.etiquette,titre:D.titre,offre:D.offre,appel:D.appel,marque:D.marque,logo:D.logo});
poserCarte();const rs=$$('.r');rs.forEach(x=>{let f=parseFloat(x.style.fontSize);while(f>19&&x.firstChild.offsetWidth>cw-2*W*.014+1){f-=1;x.style.fontSize=f+'px'}});const pas=4/Math.max(1,rs.length);
window.aller=t=>{montrer($('#ag'),t<5.6);rs.forEach((x,i)=>{const d=.35+i*pas*(1-.02*i),k=ressort(P(t,d,.7));x.style.opacity=P(t,d,.12);x.style.transform='translateY('+(-26*(1-k))+'px) scale('+(.9+.1*k)+')'});jouerCarte(t,5.6)};`,
  carton: `
document.body.innerHTML=carte({etiquette:D.etiquette,titre:D.titre,offre:D.offre,appel:D.appel,marque:D.marque,logo:D.logo});poserCarte();window.aller=t=>jouerCarte(t,-.12);`,
  ...SCENES_VIDEO,
};

/** La scène se pose une fois les polices chargées : elle mesure ses lignes pour les faire tenir, et une police arrivée après les couperait. */
export function pageScene(d: DonneesScene, police: string): string {
  const { l, h } = taille(d.format);
  const t = d.concept.textes;
  const D = {
    etiquette: txt(t.etiquette), titre: arr(t.titre), offre: arr(t.offre), appel: txt(t.appel), manque: arr(t.manque), chiffre: txt(t.chiffre), unite: arr(t.unite), garantie: txt(t.garantie),
    heure: txt(t.heure), date: txt(t.date), notifs: (Array.isArray(t.notifs) ? t.notifs : []) as Paire[], contact: txt(t.contact), messages: (Array.isArray(t.messages) ? t.messages : []) as Message[], entrees: arr(t.entrees),
    marque: d.marque, logo: d.logo, fond: d.fond, textes: t, plus: d.plus ?? null, duree: d.duree,
  };
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${STYLE(l, h, /^#[0-9a-f]{6}$/i.test(d.concept.accent) ? d.concept.accent : "#8C4A2F", police)}</style></head><body><script>const W=${l},H=${h};const D=${sur(D)};${OUTILS}${CARTE}Promise.all([...document.fonts].map(f=>f.load().catch(()=>{}))).then(()=>{${SCENES[d.genre]}
});</script></body></html>`;
}
