export type ArtStyle = 'Cosmic'|'Sunset'|'Ocean'|'Emerald'|'Monochrome'|'Fire'|'Pastel'
const PALETTES:Record<ArtStyle,string[]> = {
 Cosmic:['#070b24','#18265a','#5541a8','#b46bd6','#f2b4d7','#9be7f5'],
 Sunset:['#24112f','#702c53','#c44d5a','#f28b50','#ffd17c','#fff0c4'],
 Ocean:['#041b32','#064b68','#087e8b','#36b6b0','#9be4df','#e0fbff'],
 Emerald:['#061c19','#0d4937','#167b52','#45b77b','#a4e6a2','#e5f7c8'],
 Monochrome:['#090a0e','#252833','#555b68','#9299a7','#d2d5dc','#ffffff'],
 Fire:['#1b0808','#571a12','#a83218','#e45a22','#ffad42','#ffe6a3'],
 Pastel:['#34304f','#716b9c','#b49bc8','#e6b8c5','#f5d7bd','#fff2dc']
}
function escapeXml(value:string){return value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]??char))}
export function makeProceduralArtwork(seedText:string,style:string){
 let seed=[...seedText+'|'+style].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,2166136261)
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const pick=(items:string[])=>items[Math.floor(random()*items.length)]
 const p=PALETTES[style as ArtStyle]??PALETTES.Cosmic
 const prompt=seedText.toLocaleLowerCase()
 const isOcean=/mer|ocean|plage|beach|vague|bateau|island/.test(prompt)
 const isMountain=/mont|mountain|volcan|volcano|sommet|alpes|landscape|paysage/.test(prompt)
 const isCity=/ville|city|urbain|building|immeuble|skyline|paris|tokyo/.test(prompt)
 const isFlower=/fleur|flower|jardin|garden|rose|botan/.test(prompt)
 const isGalaxy=/galax|nebula|nébule|espace|space|planète|planet|cosmos|star/.test(prompt)
 const isPortrait=/portrait|visage|face|personne|person|silhouette/.test(prompt)
 const scene=isOcean?'ocean':isMountain?'mountain':isCity?'city':isFlower?'flower':isPortrait?'portrait':isGalaxy?'galaxy':'abstract'
 const stars=Array.from({length:scene==='galaxy'?190:90},()=>{const x=Math.round(random()*1000),y=Math.round(random()*650),r=(random()*2.1+.35).toFixed(2),o=(random()*.7+.2).toFixed(2);return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#fff" opacity="'+o+'"/>'}).join('')
 const glow=Array.from({length:7},(_,i)=>'<circle cx="'+Math.round(120+random()*760)+'" cy="'+Math.round(80+random()*480)+'" r="'+Math.round(45+random()*115)+'" fill="'+pick(p.slice(2))+'" opacity=".22" filter="url(#blur)"/>').join('')
 let sceneSvg=''
 if(scene==='galaxy'){
  const clouds=Array.from({length:26},()=>'<ellipse cx="'+Math.round(100+random()*800)+'" cy="'+Math.round(80+random()*470)+'" rx="'+Math.round(30+random()*130)+'" ry="'+Math.round(12+random()*55)+'" fill="'+pick(p.slice(1,5))+'" opacity="'+(.06+random()*.12).toFixed(2)+'" transform="rotate('+Math.round(random()*70-35)+' '+Math.round(500)+' 325)" filter="url(#blur)"/>').join('')
  const planets=Array.from({length:2+Math.floor(random()*3)},()=>{const x=100+random()*800,y=100+random()*430,r=18+random()*65;return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r.toFixed(1)+'" fill="'+pick(p.slice(2))+'"/><ellipse cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" rx="'+(r*1.65).toFixed(1)+'" ry="'+(r*.35).toFixed(1)+'" fill="none" stroke="'+pick(p.slice(3))+'" stroke-width="5" opacity=".7" transform="rotate(-18 '+x.toFixed(1)+' '+y.toFixed(1)+')"/>'}).join('')
  sceneSvg=clouds+planets
 }else if(scene==='ocean'){
  sceneSvg='<circle cx="770" cy="190" r="86" fill="'+p[4]+'" opacity=".9"/><path d="M0 350 Q170 300 340 360 T680 350 T1000 330 V650 H0Z" fill="'+p[1]+'"/><path d="M0 405 Q180 355 350 410 T700 400 T1000 390 V650 H0Z" fill="'+p[2]+'"/><path d="M0 470 Q170 430 360 475 T720 465 T1000 450 V650 H0Z" fill="'+p[3]+'"/>'+Array.from({length:14},()=>{const y=420+random()*190,x=random()*1000,w=20+random()*120;return '<path d="M'+x.toFixed(0)+' '+y.toFixed(0)+' q'+(w/2).toFixed(0)+' -8 '+w.toFixed(0)+' 0" stroke="'+p[5]+'" stroke-width="2" opacity=".45" fill="none"/>'}).join('')
 }else if(scene==='mountain'){
  sceneSvg='<circle cx="760" cy="170" r="75" fill="'+p[4]+'" opacity=".9"/>'+Array.from({length:5},(_,i)=>{const base=300+i*75;const pts=Array.from({length:9},(_,j)=>(j*125)+','+(base-random()*180)).join(' ');return '<polygon points="0,650 '+pts+' 1000,650" fill="'+p[Math.min(i+1,5)]+'" opacity="'+(.48+i*.1)+'"/>'}).join('')+'<path d="M420 255 L500 125 L580 255 L535 230 L500 245 L465 220Z" fill="#f6eee7" opacity=".85"/>'
 }else if(scene==='city'){
  sceneSvg='<circle cx="790" cy="150" r="65" fill="'+p[4]+'" opacity=".85"/>'+Array.from({length:24},(_,i)=>{const w=24+random()*34,h=90+random()*280,x=i*44;return '<rect x="'+x+'" y="'+(650-h)+'" width="'+w+'" height="'+h+'" fill="'+pick(p.slice(1,4))+'"/>'+Array.from({length:Math.floor(h/28)},(_,j)=>'<rect x="'+(x+7)+'" y="'+(650-h+12+j*28)+'" width="5" height="9" fill="'+p[5]+'" opacity=".8"/><rect x="'+(x+19)+'" y="'+(650-h+12+j*28)+'" width="5" height="9" fill="'+p[5]+'" opacity=".65"/>').join('')}).join('')
 }else if(scene==='flower'){
  sceneSvg=Array.from({length:8},(_,i)=>{const x=120+random()*760,y=150+random()*350,petal=12+random()*20;return '<g transform="translate('+x.toFixed(0)+' '+y.toFixed(0)+')">'+Array.from({length:8},(_,j)=>'<ellipse cx="0" cy="'+(-petal*1.2)+'" rx="'+(petal*.55).toFixed(1)+'" ry="'+petal.toFixed(1)+'" fill="'+pick(p.slice(2))+'" transform="rotate('+(j*45)+' 0 0)"/>').join('')+'<circle r="'+(petal*.55).toFixed(1)+'" fill="'+p[5]+'"/><path d="M0 25 Q-8 100 4 180" stroke="'+p[3]+'" stroke-width="5" fill="none"/></g>'}).join('')
 }else if(scene==='portrait'){
  sceneSvg='<path d="M0 650 Q150 430 350 510 Q500 380 650 510 Q850 430 1000 650Z" fill="'+p[1]+'"/><ellipse cx="500" cy="300" rx="145" ry="185" fill="'+p[4]+'"/><path d="M350 290 Q330 80 510 90 Q690 90 650 300 Q620 180 500 180 Q410 190 350 290Z" fill="'+p[1]+'"/><path d="M430 325 Q455 340 480 325 M520 325 Q545 340 570 325" stroke="'+p[0]+'" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M470 410 Q500 430 530 410" stroke="'+p[0]+'" stroke-width="7" fill="none" stroke-linecap="round"/>'
 }else{
  sceneSvg=glow+Array.from({length:34},()=>{const x=random()*1000,y=random()*650,w=20+random()*180,h=12+random()*110,rot=Math.round(random()*180);return '<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="'+Math.round(random()*35)+'" fill="'+pick(p.slice(1))+'" opacity="'+(.12+random()*.42).toFixed(2)+'" transform="rotate('+rot+' '+x.toFixed(1)+' '+y.toFixed(1)+')"/>'}).join('')+Array.from({length:18},()=>'<path d="M'+Math.round(random()*1000)+' '+Math.round(random()*650)+' C'+Math.round(random()*1000)+' '+Math.round(random()*650)+' '+Math.round(random()*1000)+' '+Math.round(random()*650)+' '+Math.round(random()*1000)+' '+Math.round(random()*650)+'" fill="none" stroke="'+pick(p.slice(2))+'" stroke-width="'+(1+random()*5).toFixed(1)+'" opacity=".55"/>').join('')
 }
 const title=escapeXml(seedText.trim().slice(0,64)||'Kenneth AI creation')
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="780" viewBox="0 0 1000 650" role="img" aria-label="'+title+'"><defs><linearGradient id="background" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+p[0]+'"/><stop offset="1" stop-color="'+p[1]+'"/></linearGradient><radialGradient id="vignette"><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient><filter id="blur"><feGaussianBlur stdDeviation="24"/></filter></defs><rect width="1000" height="650" fill="url(#background)"/>'+stars+sceneSvg+'<rect width="1000" height="650" fill="url(#vignette)"/><path d="M0 590 Q250 560 500 590 T1000 575 V650 H0Z" fill="#050712" opacity=".32"/><text x="42" y="610" fill="#fff" opacity=".78" font-size="20" letter-spacing="3" font-family="Arial,sans-serif">KENNETH AI STUDIO</text><text x="42" y="638" fill="#fff" opacity=".55" font-size="11" letter-spacing="1.5" font-family="Arial,sans-serif">'+title+'</text></svg>'
}
