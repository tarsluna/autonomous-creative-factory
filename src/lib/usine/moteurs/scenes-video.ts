/**
 * Les scènes Motion des templates vidéo : deux scènes entières (`typo`, `tableau`) et quatre habillages rendus sur fond
 * transparent puis posés sur un film (`bandeau`, `legendes`, `soustitres`, `partage`). Même contrat que scenes.ts : du vrai texte,
 * `window.aller(secondes)`, aucun hasard, aucune bibliothèque. Les champs arrivent dans D.textes, les repères de temps dans D.plus.
 * Fichier sans dépendance : scenes.ts l'importe.
 */
export type GenreVideo = "typo" | "tableau" | "bandeau" | "legendes" | "soustitres" | "partage";
/** Un habillage se rend sans fond : le film se voit dessous. */
export const HABILLAGES: GenreVideo[] = ["bandeau", "legendes", "soustitres", "partage"];
const NU = "document.documentElement.style.background='transparent';document.body.style.background='transparent';";
const OMBRE = "text-shadow:0 2px 14px rgba(0,0,0,.62),0 0 3px rgba(0,0,0,.5)";
/** L'or des mots forts et des mots chantés : lisible sur n'importe quel film, à la différence des accents de métier, sombres. */
const OR = "#F7C948";

export const SCENES_VIDEO: Record<GenreVideo, string> = {
  // Les mots qui frappent : phrases mot à mot sur gris, une coupe franche vers la couleur à la première phrase de réponse, puis la carte.
  typo: `
const ph=[].concat(D.textes.phrases||[]).map(String),FIN=D.duree-3,pivot=ph.length>=5?3:Math.max(1,Math.ceil(ph.length/2));
const cle=s=>String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
const forts=String(D.textes.mot_fort||'').split(/\\s+/).map(cle).filter(x=>x.length>2);
const poids=ph.map(x=>1+.14*x.split(/\\s+/).length),somme=poids.reduce((a,b)=>a+b,0)||1,deb=[];let acc=0;poids.forEach(p=>{deb.push(FIN*acc/somme);acc+=p});
if(D.plus?.debuts?.length===deb.length)deb.splice(0,deb.length,...D.plus.debuts);
const TA=deb[pivot]==null?FIN:deb[pivot];
document.body.innerHTML='<div class="e" id="ty">'+ph.map((x,i)=>'<div class="ph" style="position:absolute;left:10%;right:10%;top:50%;transform:translateY(-50%);text-align:center;font-family:var(--sans);font-weight:500;line-height:1.14;letter-spacing:-.012em;text-wrap:balance"><div class="in">'+x.split(/\\s+/).map(w=>'<span class="w" style="display:inline-block">'+(i>=pivot&&forts.includes(cle(w))?'<i style="font-family:var(--serif);font-style:italic;font-weight:400;font-variation-settings:&quot;opsz&quot; 12">'+E(w)+'</i>':E(w))+'</span>').join(' ')+'</div></div>').join('')+'</div>'+carte({etiquette:D.etiquette,titre:D.titre,offre:D.offre,appel:D.appel,marque:D.marque,logo:D.logo});
poserCarte();const els=$$('.ph');els.forEach(x=>{let s=Math.round(W*.09);x.style.fontSize=s+'px';while(s>36&&x.offsetHeight>s*1.14*2.3){s-=3;x.style.fontSize=s+'px'}});
window.aller=t=>{const rep=t>=TA,ty=$('#ty');montrer(ty,t<FIN);ty.style.background=rep?'var(--a)':'#BDB9B2';ty.style.color=rep?'var(--p)':'#3A3835';
 els.forEach((x,i)=>{const a=deb[i],b=i+1<els.length?deb[i+1]:FIN,net=i===pivot-1||i===els.length-1,s=net?0:out(P(t,b,.2));
  montrer(x,t>=a&&t<(net?b:b+.2));x.style.opacity=1-s;$('.in',x).style.transform='translateY('+(-60*s)+'%)';
  $$('.w',x).forEach((w,j)=>{const k=out(P(t,a+(i&&i!==pivot?.16:.06)+j*.09,.2));w.style.opacity=k;w.style.transform='translateY('+(40*(1-k))+'%)'})});
 jouerCarte(t,FIN)};`,
  // Le dessin qui explique : une question manuscrite, trois dessins au feutre révélés en biais (une image carrée, un dessin par quart), deux flèches, un cercle.
  tableau: `
const Q=String(D.textes.question||''),et=[].concat(D.textes.etapes||[]).slice(0,3),FIN=D.duree-3,kt=FIN/17.5,haut=H/W>1.6,col=H/W>1.1,m=W*.07;
const T=[2.5,8,13.5].map(x=>x*kt),F=[7,12.5].map(x=>x*kt),ENCRE='#1C1A17';
const g=col?H*(haut?.03:.045):W*.055,s=col?Math.min(W*.27,H*.2):(W-2*m-2*g)/3,y0=H*(haut?.27:col?.225:.3);
const px=i=>col?m:m+i*(s+g),py=i=>col?y0+i*(s+g):y0;
const fleche=(x,y,l,bas)=>'<svg class="fl" width="'+(bas?40:l)+'" height="'+(bas?l:40)+'" style="position:absolute;left:'+x+'px;top:'+y+'px;overflow:visible"><path pathLength="1" d="'+(bas?'M20,3 Q29,'+l/2+' 20,'+(l-5)+' M10,'+(l-15)+' L20,'+(l-4)+' L31,'+(l-16):'M3,22 Q'+l/2+',9 '+(l-5)+',20 M'+(l-17)+',9 L'+(l-4)+',20 L'+(l-18)+',31')+'" fill="none" stroke="'+ENCRE+'" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="1"/></svg>';
document.body.innerHTML='<div class="e" id="tb" style="background:#FBFAF6;color:'+ENCRE+'"><div style="position:absolute;left:'+m+'px;right:'+m+'px;top:'+H*(haut?.15:.075)+'px"><div id="q" style="font-family:Caveat,cursive;font-weight:600;line-height:1.05;display:inline-block;white-space:nowrap">'+E(Q)+'</div><svg id="qs" width="'+(W-2*m)+'" height="24" style="display:block;overflow:visible;margin-top:6px"><path pathLength="1" d="M4,12 Q'+(W-2*m)*.3+',2 '+(W-2*m)*.62+',11" fill="none" stroke="'+ENCRE+'" stroke-width="5" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/></svg></div>'
+et.map((e,i)=>'<div id="d'+i+'" style="position:absolute;left:'+px(i)+'px;top:'+py(i)+'px;width:'+s+'px;height:'+s+'px;mix-blend-mode:multiply;filter:contrast(1.2) brightness(1.06);'+(D.fond?'background-image:url('+D.fond+');background-size:'+2*s+'px '+2*s+'px;background-position:'+(i===1?-s:0)+'px '+(i===2?-s:0)+'px':'')+'"></div><div style="position:absolute;left:'+(col?m+s+W*.05:px(i))+'px;top:'+(col?py(i)+s*.12:py(i)+s+H*.012)+'px;width:'+(col?W-2*m-s-W*.05:s)+'px"><div id="t'+i+'" style="font-family:Caveat,cursive;font-weight:600;font-size:'+W*(col?.078:.066)+'px;line-height:1.02;display:inline-block;white-space:nowrap">'+E(e&&e.titre)+'</div><div id="x'+i+'" style="font-family:var(--sans);font-weight:400;font-size:'+W*(col?.04:.0305)+'px;line-height:1.26;margin-top:'+W*.012+'px;text-wrap:balance">'+E(e&&e.texte)+'</div></div>').join('')
+[0,1].map(i=>col?fleche(m+s/2-20,py(i)+s+3,g-6,true):fleche(px(i)+s+g*.08,y0+s/2-20,g*.84,false)).join('')
+'<svg width="'+s*1.24+'" height="'+s*1.24+'" style="position:absolute;left:'+(px(2)-s*.12)+'px;top:'+(py(2)-s*.12)+'px;overflow:visible"><ellipse id="ce" pathLength="1" cx="'+s*.62+'" cy="'+s*.62+'" rx="'+s*.6+'" ry="'+s*.56+'" transform="rotate(-7 '+s*.62+' '+s*.62+')" fill="none" stroke="var(--a)" stroke-width="6" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/></svg></div>'
+carte({etiquette:D.etiquette,titre:D.titre,offre:D.offre,appel:D.appel,marque:D.marque,logo:D.logo});
poserCarte();tenir($('#q'),W*.092,W-2*m);et.forEach((e,i)=>{const x=$('#t'+i);let f=parseFloat(x.style.fontSize);while(f>30&&x.scrollWidth>(col?W-2*m-s-W*.05:s)+1){f-=2;x.style.fontSize=f+'px'}});
window.aller=t=>{montrer($('#tb'),t<FIN);
 $('#q').style.clipPath='inset(-12% '+(100-106*P(t,.2,Q.length/14))+'% -22% 0)';$('#qs path').style.strokeDashoffset=1-inout(P(t,.3+Q.length/14,.6));montrer($('#qs'),t>.3+Q.length/14);
 et.forEach((e,i)=>{const a=T[i],x=140*P(t,a,1.6),n=Math.max(.2,String(e&&e.titre||'').length/14);$('#d'+i).style.clipPath='polygon(0 0,'+x+'% 0,'+(x-40)+'% 100%,0 100%)';
  $('#t'+i).style.clipPath='inset(-12% '+(100-108*P(t,a+1.1,n))+'% -22% 0)';paraitre($('#x'+i),t,a+1.3+n,.5)});
 $$('.fl path').forEach((p,i)=>{p.style.strokeDashoffset=1-inout(P(t,F[i],.8));montrer(p,t>F[i])});
 const c=$('#ce');c.style.strokeDashoffset=1-inout(P(t,T[2]+2.3,.9));montrer(c,t>T[2]+2.3);jouerCarte(t,FIN)};`,
  // Le bandeau « POV » : des étiquettes blanches à texte noir, comme le texte natif d'un reel. Présent dès la première image, hors de la zone d'interface du 9:16, éteint juste avant la carte.
  bandeau: `${NU}
const pv=[].concat(D.textes.pov||[]).map(String);
document.body.innerHTML='<div id="bd" style="position:absolute;left:8%;right:8%;top:'+H*(H/W>1.6?.15:.06)+'px;display:flex;flex-direction:column;align-items:center;font-family:var(--sans);font-weight:600;color:#161514;line-height:1.2">'+pv.map(x=>'<div style="background:#fff;border-radius:.32em;padding:.16em .5em .2em;margin-top:-.04em"><div class="l">'+E(x)+'</div></div>').join('')+'</div>';
tenirLignes('#bd .l',W*.052,W*.76);$$('#bd .l').forEach(x=>x.style.display='inline-block');
window.aller=t=>{$('#bd').style.opacity=1-P(t,D.duree-.4,.4)};`,
  // Les légendes d'une histoire en trois scènes : une par scène, posée dans le bas, sur un voile.
  legendes: `${NU}
const lg=[].concat(D.textes.legendes||[]).map(String),parts=lg.length===3?[0,1/3,.6,1]:lg.map((_,i)=>i/lg.length).concat(1),c=(D.plus&&D.plus.coupes)||parts.map(x=>x*D.duree);
document.body.innerHTML='<div style="position:absolute;left:0;right:0;bottom:0;height:44%;background:linear-gradient(to top,rgba(0,0,0,.5),rgba(0,0,0,0))"></div>'+lg.map(x=>'<div class="lg" style="position:absolute;left:8%;right:8%;top:'+H*(H/W>1.6?.68:.8)+'px;text-align:center;font-family:var(--sans);font-weight:600;color:#fff;${OMBRE};font-size:'+W*.06+'px;line-height:1.2;text-wrap:balance;opacity:0">'+E(x)+'</div>').join('');
window.aller=t=>$$('.lg').forEach((x,i)=>{const a=c[i]+.25,b=c[i+1]-.12;x.style.opacity=Math.min(P(t,a,.3),1-P(t,b-.25,.25));x.style.transform='translateY('+(14*(1-out(P(t,a,.4))))+'px)'});`,
  // Un groupe UGC complet dès l'attaque pour la lecture sans son, puis un léger accent sur le mot dit.
  // Une ligne dans la zone commune Stories/Reels, sans recouvrir les commandes à droite.
  soustitres: `${NU}
const S=D.plus||{},gs=S.groupes||[],ugc=S.style==='ugc',kar=S.style==='karaoke',haut=H/W>1.6;
const bas=H*(haut?(ugc?.30:.27):(ugc?.18:.1)),marge=ugc&&haut?'left:9%;right:15%':'left:8%;right:8%';
const voile=ugc?'linear-gradient(to top,transparent 0%,rgba(0,0,0,.24) '+(haut?60:34)+'%,transparent 100%)':'linear-gradient(to top,rgba(0,0,0,.46),transparent)';
const typo=ugc?'font-family:Bricolage,var(--sans);font-weight:800;white-space:nowrap;line-height:1.13;letter-spacing:-.02em;-webkit-text-stroke:'+W*.003+'px rgba(0,0,0,.70);paint-order:stroke fill;${OMBRE}':'font-family:var(--sans);font-weight:700;font-size:'+W*(kar?.05:.058)+'px;line-height:1.24;${OMBRE}';
document.body.innerHTML='<div style="position:absolute;left:0;right:0;bottom:0;height:52%;background:'+voile+'"></div>'+gs.map(g=>'<div class="g" style="position:absolute;'+marge+';bottom:'+bas+'px;text-align:center;visibility:hidden;color:#fff;text-wrap:balance;'+typo+'">'+g.mots.map(w=>(w.l?'<br>':'')+'<span class="m" style="display:inline-block">'+E(w.m)+'</span>').join(' ')+'</div>').join('');
if(S.appel){
 const a=document.createElement('div');
 a.style.cssText='position:absolute;left:9%;right:15%;bottom:28%;border-radius:100px;padding:3.2% 2%;background:#fffaf0;color:#181711;font:700 '+W*.048+'px var(--sans);text-align:center;white-space:nowrap;box-shadow:0 6px 40px #0004';
 a.textContent=S.appel+'  →';a.className='g';document.body.appendChild(a);tenir(a,Math.round(W*.048),a.clientWidth);
 gs.push({a:S.fin,b:D.duree+.1,mots:[],action:true});
}
const els=$$('.g');
if(ugc)els.forEach(x=>tenir(x,Math.round(W*.068),x.clientWidth));
window.aller=t=>els.forEach((x,i)=>{const g=gs[i],vu=t>=g.a&&t<g.b;montrer(x,vu);if(!vu)return;
 if(g.action){const k=out(P(t,g.a,.24));x.style.transform='translateY('+((1-k)*22)+'px)';x.style.opacity=k;return}
 if(ugc)x.style.transform='translateY('+(7*(1-out(P(t,g.a,.12))))+'px)';
 $$('.m',x).forEach((w,j)=>{const d=g.mots[j];if(kar){w.style.color=t>=d.t?'${OR}':'#fff';return}const k=out(P(t,d.t-.04,.1));
 w.style.opacity=ugc?.86+.14*k:k;w.style.transform=ugc?'none':'scale('+(.86+.14*k)+')';w.style.color=d.f&&(!ugc||t>=d.t-.04)?'${OR}':'#fff'})});`,
  // L'écran partagé : les étiquettes des deux moitiés, la règle, puis tout glisse quand la moitié en couleur prend l'écran (même courbe que le montage).
  partage: `${NU}
const ga=[].concat(D.textes.gauche||[]).map(String),dr=[].concat(D.textes.droite||[]).map(String),T0=(D.plus&&D.plus.t0)||D.duree-.9,D8=D.duree/8;
const onglet=x=>'<div style="background:var(--p);color:var(--i);font-family:var(--sans);font-weight:600;font-size:'+W*.037+'px;padding:'+W*.014+'px '+W*.03+'px">'+E(x)+'</div>';
const ligne=x=>'<div class="ln" style="font-family:var(--sans);font-weight:600;font-size:'+W*.052+'px;color:#fff;${OMBRE};line-height:1.2;padding:'+W*.014+'px 0;opacity:0">'+E(x)+'</div>';
const pile=(xs,y)=>'<div style="position:absolute;left:'+W*.06+'px;top:'+y+'px;display:flex;flex-direction:column;align-items:flex-start;gap:'+W*.004+'px">'+onglet(xs[0])+xs.slice(1).map(ligne).join('')+'</div>';
const voile='background:radial-gradient(ellipse 78% 72% at 0% 0%,rgba(0,0,0,.42),rgba(0,0,0,0))';
document.body.innerHTML='<div id="ph" style="position:absolute;left:0;right:0;top:0;height:50%;'+voile+'">'+pile(ga,H*(H/W>1.6?.13:.04))+'</div><div id="pb" style="position:absolute;left:0;right:0;top:50%;height:50%;'+voile+'">'+pile(dr,H*.03)+'</div><div id="rg" style="position:absolute;left:0;right:0;top:50%;height:6px;margin-top:-3px;background:var(--p)"></div>';
const moities=[$$('#ph .ln'),$$('#pb .ln')];
window.aller=t=>{const s=B((t-T0)/.8,0,1),e=s*s*(3-2*s),dy='translateY('+(-H/2*e)+'px)',haut=H*(H/W>1.6?.1:.02);
 moities.forEach((ls,c)=>ls.forEach((x,i)=>{const a=(i?4:1)*D8+c*.15;x.style.opacity=P(t,a,.3);x.style.transform='translateX('+(-14*(1-out(P(t,a,.4))))+'px)'}));
 $('#ph').style.transform=dy;$('#ph').style.opacity=1-e;$('#pb').style.transform='translateY('+(-(H/2-haut)*e)+'px)';$('#rg').style.transform=dy;$('#rg').style.opacity=1-P(t,T0+.6,.2)};`,
};
