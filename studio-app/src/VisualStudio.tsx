import { useMemo, useState } from 'react'

type AssetKind = 'person' | 'place' | 'fantasy' | 'object'
type Shot = 'portrait' | 'closeup' | 'full'
type CharacterStyle = 'cinematic' | 'anime' | 'comic' | 'fantasy' | 'editorial'
type CharacterGender = 'Femme' | 'Homme' | 'Androgyne' | 'Personnage non humain'
type CharacterHair = 'Courts' | 'Longs' | 'Bouclés' | 'Afro' | 'Tresses' | 'Rasés'
type CharacterOutfit = 'Costume' | 'Décontracté' | 'Traditionnel' | 'Armure' | 'Sport'
type CharacterExpression = 'Serein' | 'Sourire' | 'Joie' | 'Déterminé' | 'Triste' | 'Colère'
type CharacterPose = 'Face' | 'Bras croisés' | 'Marche'
type CharacterBuild = 'Fine' | 'Athlétique' | 'Moyenne' | 'Large'
type CharacterAccessory = 'Aucun' | 'Lunettes' | 'Boucles' | 'Couronne'
type CharacterAge = 'Enfant' | 'Adolescent' | 'Adulte' | 'Senior'
type CharacterEyes = 'Marron' | 'Noisette' | 'Vert' | 'Bleu' | 'Gris'
type CharacterFacialHair = 'Aucune' | 'Moustache' | 'Barbe courte' | 'Barbe complète'
type SkinTone = 'Porcelaine' | 'Claire' | 'Dorée' | 'Mate' | 'Brune' | 'Ébène' | 'Fantaisie'
type VisualAsset = { id:string; name:string; kind:AssetKind; style:string; primary:string; accent:string; description:string; createdAt:string; svg:string }
const STORAGE='kenneth-ai-visual-assets-v1'
const palettes=[{name:'Nuit cinématique',a:'#101a36',b:'#5267a8',c:'#f2c078'},{name:'Aube chaude',a:'#3d2344',b:'#d66b58',c:'#ffd38b'},{name:'Océan',a:'#06283d',b:'#087e8b',c:'#a5e8e0'},{name:'Forêt',a:'#102b24',b:'#28734c',c:'#c6e6a1'},{name:'Néon',a:'#17112e',b:'#673ab7',c:'#5ce1e6'}]
const kindLabels:Record<AssetKind,string>={person:'Personnage / personne',place:'Lieu / espace public',fantasy:'Univers imaginaire',object:'Objet / accessoire'}
function escapeXml(value:string){const entities:Record<string,string>={'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'};return value.replace(/[<>&"']/g,c=>entities[c]??c)}
function makeArtwork(kind:AssetKind,name:string,description:string,primary:string,secondary:string,accent:string,shot:Shot,photoData:string,skinTone:SkinTone,characterStyle:CharacterStyle,gender:CharacterGender,hairStyle:CharacterHair,outfit:CharacterOutfit,expression:CharacterExpression,pose:CharacterPose,build:CharacterBuild,accessory:CharacterAccessory,age:CharacterAge,eyeColor:CharacterEyes,facialHair:CharacterFacialHair){
 const safe=escapeXml(name||'Création sans titre'),detail=escapeXml((description||'Création originale')+' · '+characterStyle+' · '+gender)
 const close=shot==='closeup',full=shot==='full'
 const skinMap:Record<SkinTone,[string,string,string]>={Porcelaine:['#ffe1d3','#eab9a6','#bd8277'],Claire:['#f6c8a5','#d99a78','#9b6254'],Dorée:['#e9b184','#c98258','#8a503d'],Mate:['#c98a63','#a96749','#70402f'],Brune:['#a96b4d','#814b36','#512d27'],Ébène:['#754735','#4f2d25','#281b1b'],Fantaisie:['#b9a4ed','#826bc4','#44326f']}
 const skin=skinMap[skinTone]
 const hairTone=age==='Senior'?'#aeb5c2':characterStyle==='anime'?'#211638':characterStyle==='fantasy'?'#60418e':characterStyle==='comic'?'#17131b':'#342820'
 const ageScale=age==='Enfant'?1.12:age==='Adolescent'?1.04:1
 const eyeColorMap:Record<CharacterEyes,string>={Marron:'#493126',Noisette:'#927044',Vert:'#3a755f',Bleu:'#467dbe',Gris:'#8794a4'}
 const eyeColorValue=eyeColorMap[eyeColor]
 const ageDetails=age==='Senior'?'<g stroke="#8e6154" stroke-opacity=".55" stroke-width="7" fill="none"><path d="M820 460 Q850 470 875 455 M1045 455 Q1070 470 1100 460 M875 550 Q960 570 1045 550"/><path d="M850 270 Q960 245 1070 270"/></g>':''
 const facialHairMarkup=facialHair==='Moustache'?'<path d="M925 500 Q890 470 870 505 Q910 535 960 510 Q1010 535 1050 505 Q1030 470 995 500 Q960 520 925 500Z" fill="#30211f"/>':facialHair==='Barbe courte'?'<path d="M820 455 Q850 610 960 620 Q1070 610 1100 455 Q1090 590 960 610 Q830 590 820 455Z" fill="#3c2a26" opacity=".72"/>':facialHair==='Barbe complète'?'<path d="M790 410 Q800 630 960 675 Q1120 630 1130 410 Q1110 625 960 655 Q810 625 790 410Z" fill="#302420"/>':''
 const hairPath=hairStyle==='Rasés'?'M790 315 Q820 120 960 115 Q1100 120 1130 315 Q1080 225 960 220 Q840 225 790 315Z':hairStyle==='Afro'?'M770 380 Q700 140 850 75 Q960 10 1070 75 Q1220 140 1150 380 L1100 300 Q1080 190 960 185 Q840 190 820 300Z':hairStyle==='Longs'?'M790 330 Q780 85 960 90 Q1150 90 1140 330 L1190 650 Q1120 590 1095 450 L1090 250 Q960 190 830 250 L825 470 Q800 590 730 650Z':hairStyle==='Bouclés'?'M790 350 Q745 80 960 85 Q1175 80 1130 350 Q1100 235 1050 225 Q960 170 870 225 Q820 250 790 350Z':hairStyle==='Tresses'?'M800 315 Q825 110 960 100 Q1110 95 1130 315 Q1080 220 1030 195 Q920 245 820 205Z':'M800 315 Q825 110 960 100 Q1110 95 1130 315 Q1080 220 1030 195 Q920 245 820 205Z'
 const hairDetail=hairStyle==='Afro'?'<g fill="'+hairTone+'"><circle cx="800" cy="195" r="55"/><circle cx="850" cy="115" r="55"/><circle cx="930" cy="78" r="48"/><circle cx="1010" cy="76" r="48"/><circle cx="1080" cy="115" r="55"/><circle cx="1130" cy="200" r="55"/></g>':hairStyle==='Bouclés'?'<g fill="'+hairTone+'"><circle cx="810" cy="230" r="58"/><circle cx="865" cy="150" r="48"/><circle cx="940" cy="115" r="43"/><circle cx="1020" cy="125" r="48"/><circle cx="1090" cy="175" r="52"/><circle cx="1130" cy="255" r="50"/></g>':hairStyle==='Tresses'?'<g stroke="'+hairTone+'" stroke-width="19" fill="none" stroke-linecap="round"><path d="M825 215 Q790 360 830 520 Q850 600 810 680"/><path d="M875 175 Q850 330 880 500 Q900 590 870 670"/><path d="M1045 175 Q1070 330 1040 500 Q1020 590 1050 670"/><path d="M1095 215 Q1130 360 1090 520 Q1070 600 1110 680"/></g>':''
 const outfitColor=outfit==='Traditionnel'?'#f0eadb':outfit==='Armure'?'#65748c':outfit==='Sport'?'#245b4c':outfit==='Décontracté'?'#34617b':'#17243a'
 const outfitDetail=outfit==='Costume'?'<path d="M900 740 L960 690 L1020 740 L985 1080 H935Z" fill="#e9e8df"/><path d="M960 790 L960 1080" stroke="#b68d54" stroke-width="8"/>':outfit==='Traditionnel'?'<path d="M760 700 L1120 1080 M1160 700 L800 1080" stroke="#158b62" stroke-width="42"/><path d="M760 790 L1080 1080 M1160 790 L840 1080" stroke="#b52f43" stroke-width="20"/>':outfit==='Armure'?'<path d="M820 720 L960 820 L1100 720 L1080 1080 H840Z" fill="#26374f" stroke="#c8d3e2" stroke-width="10"/><path d="M960 820 V1020" stroke="'+accent+'" stroke-width="14"/>':outfit==='Sport'?'<path d="M850 750 L1070 750 M860 785 L1060 785" stroke="#e6f3ed" stroke-width="12"/>':'<path d="M820 760 Q960 850 1100 760" stroke="#c6d5e4" stroke-width="10" fill="none"/>'
 const mouthMarkup=expression==='Sourire'?'<path d="M900 525 Q960 590 1020 525 Q960 565 900 525Z" fill="#853f4b"/><path d="M918 530 Q960 542 1002 530" stroke="#fff0e5" stroke-width="8" fill="none"/>':expression==='Joie'?'<path d="M890 515 Q960 625 1030 515 Q960 600 890 515Z" fill="#71333c"/>':expression==='Triste'?'<path d="M900 555 Q960 500 1020 555" stroke="#713b3c" stroke-width="13" fill="none"/>':expression==='Colère'?'<path d="M900 550 Q960 520 1020 550" stroke="#713b3c" stroke-width="14" fill="none"/>':expression==='Déterminé'?'<path d="M905 540 L1015 530" stroke="#713b3c" stroke-width="13" fill="none" stroke-linecap="round"/>':'<path d="M910 535 Q960 545 1010 535" stroke="#793f42" stroke-width="12" fill="none" stroke-linecap="round"/>'
 const bodyWidth=build==='Fine'?420:build==='Athlétique'?560:build==='Large'?650:500
 const facePath=gender==='Homme'?'M760 220 Q770 75 960 70 Q1150 75 1160 220 L1140 445 Q1100 580 960 600 Q820 580 780 445Z':'M760 220 Q770 75 960 70 Q1150 75 1160 220 L1140 445 Q1100 590 960 610 Q820 590 780 445Z'
 const eyeScale=characterStyle==='anime'?1.28:characterStyle==='comic'?1.08:1
 const faceStroke=characterStyle==='comic'?'#251c27':skin[2]
 const comicStroke=characterStyle==='comic'?12:2
 const torsoPath='M'+(960-bodyWidth)+' 1080 Q'+(960-bodyWidth+70)+' 650 760 640 L1160 640 Q'+(960+bodyWidth-70)+' 770 '+(960+bodyWidth)+' 1080Z'
 const poseMarkup=pose==='Bras croisés'?'<path d="M650 835 Q850 770 1120 870 Q1200 900 1280 840" stroke="'+skin[1]+'" stroke-width="85" fill="none" stroke-linecap="round"/><path d="M1270 850 Q1080 950 800 860" stroke="'+skin[1]+'" stroke-width="82" fill="none" stroke-linecap="round"/>':pose==='Marche'?'<path d="M720 820 L600 990 M1200 820 L1320 990" stroke="'+skin[1]+'" stroke-width="76" fill="none" stroke-linecap="round"/>':''
 const accessoryMarkup=accessory==='Lunettes'?'<g fill="none" stroke="#171d2b" stroke-width="16"><rect x="815" y="350" width="125" height="82" rx="28"/><rect x="980" y="350" width="125" height="82" rx="28"/><path d="M940 385 Q960 365 980 385"/></g>':accessory==='Boucles'?'<g fill="'+accent+'"><circle cx="730" cy="455" r="17"/><circle cx="1190" cy="455" r="17"/></g>':accessory==='Couronne'?'<path d="M820 155 L860 55 L930 125 L960 30 L1000 125 L1070 55 L1100 155Z" fill="'+accent+'" stroke="#fff0c2" stroke-width="8"/>':''
 const creatureEars=gender==='Personnage non humain'?'<path d="M780 340 L650 200 L720 410Z M1140 340 L1270 200 L1200 410Z" fill="url(#skin)" stroke="'+skin[2]+'" stroke-width="8"/>':''
 const common=`<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${primary}"/><stop offset=".55" stop-color="${secondary}"/><stop offset="1" stop-color="#050811"/></linearGradient>
 <radialGradient id="keyLight"><stop stop-color="${accent}" stop-opacity=".75"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
 <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${skin[0]}"/><stop offset=".48" stop-color="${skin[1]}"/><stop offset="1" stop-color="${skin[2]}"/></linearGradient>
 <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#53647e"/><stop offset=".5" stop-color="#202b43"/><stop offset="1" stop-color="#090f1d"/></linearGradient>
 <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${hairTone}"/><stop offset=".35" stop-color="#211b20"/><stop offset="1" stop-color="#080b13"/></linearGradient>
 <filter id="blur"><feGaussianBlur stdDeviation="32"/></filter><filter id="soft"><feGaussianBlur stdDeviation="8"/></filter>
 <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="22"/></filter>
 </defs>
 <rect width="1920" height="1080" fill="url(#bg)"/>
 <circle cx="1450" cy="260" r="500" fill="url(#keyLight)"/>
 <g opacity=".22" filter="url(#blur)" fill="${accent}"><ellipse cx="300" cy="260" rx="220" ry="95"/><ellipse cx="1650" cy="740" rx="320" ry="110"/></g>
 <g opacity=".22" fill="#fff"><circle cx="160" cy="170" r="4"/><circle cx="420" cy="350" r="3"/><circle cx="1570" cy="160" r="4"/><circle cx="1770" cy="430" r="3"/><circle cx="1300" cy="850" r="4"/></g>
 <rect y="890" width="1920" height="190" fill="#050811" opacity=".38"/>`
 let scene=''
 if(kind==='person'){
  const headY=close?390:full?300:330, headScale=(close?1.42:(full ? 0.82 : 1))*ageScale
  scene=`<ellipse cx="960" cy="1000" rx="480" ry="95" fill="#000" opacity=".4" filter="url(#shadow)"/>
  <path d="${torsoPath}" fill="url(#cloth)"/>
  <path d="M770 680 Q960 820 1150 680 L1220 1080 H700Z" fill="${outfitColor}" opacity=".85"/>${outfitDetail}${poseMarkup}
  <path d="M845 575 L1075 575 L1100 735 Q960 830 820 735Z" fill="url(#skin)"/>
  <g transform="translate(960 ${headY}) scale(${headScale}) translate(-960 -330)">
   <ellipse cx="730" cy="365" rx="54" ry="92" fill="url(#skin)"/><ellipse cx="1190" cy="365" rx="54" ry="92" fill="url(#skin)"/>${creatureEars}
   <path d="${facePath}" fill="url(#skin)" stroke="${faceStroke}" stroke-width="${comicStroke}"/>
   <path d="M790 300 Q805 130 960 125 Q1115 130 1130 300 L1100 240 Q1040 210 960 225 Q870 215 820 255Z" fill="#4b302c" opacity=".34"/>
   <path d="${hairPath}" fill="url(#hair)"/>${hairDetail}
   <path d="M820 195 Q900 85 1010 115 M850 175 Q925 105 1040 125 M1080 145 Q1145 195 1150 280" stroke="#9a7561" stroke-opacity=".42" stroke-width="12" fill="none" stroke-linecap="round"/>
   <path d="M835 355 Q885 320 930 350 M990 350 Q1040 320 1085 355" stroke="#392522" stroke-width="17" fill="none" stroke-linecap="round"/>
   <g transform="translate(960 382) scale(${eyeScale}) translate(-960 -382)"><path d="M835 382 Q885 350 930 382 Q885 414 835 382Z M990 382 Q1040 350 1085 382 Q1040 414 990 382Z" fill="#f4e8d9"/></g>
   <ellipse cx="884" cy="382" rx="18" ry="22" fill="${eyeColorValue}"/><ellipse cx="1036" cy="382" rx="18" ry="22" fill="${eyeColorValue}"/>
   <circle cx="888" cy="381" r="8" fill="#10151b"/><circle cx="1040" cy="381" r="8" fill="#10151b"/>
   <circle cx="894" cy="373" r="5" fill="#fff"/><circle cx="1046" cy="373" r="5" fill="#fff"/>
   <path d="M960 390 Q945 455 935 475 Q960 492 985 475" fill="none" stroke="#9d6656" stroke-width="12" stroke-linecap="round"/>
   ${mouthMarkup}${facialHairMarkup}${ageDetails}${accessoryMarkup}
   <path d="M805 420 Q825 500 870 530 M1115 420 Q1095 500 1050 530" stroke="#f6d1b6" stroke-opacity=".35" stroke-width="12" fill="none"/>
   <path d="M790 300 Q760 430 830 560 M1130 300 Q1160 430 1090 560" stroke="#fff" stroke-opacity=".08" stroke-width="24" fill="none"/>
  </g>
  <path d="M650 1080 Q710 760 820 710 L900 1080 M1270 1080 Q1210 760 1100 710 L1020 1080" fill="#8190a8" opacity=".12"/>
  <path d="M760 760 Q960 900 1160 760" stroke="${accent}" stroke-opacity=".55" stroke-width="9" fill="none"/>
  <rect x="0" y="0" width="1920" height="1080" fill="none" stroke="${accent}" stroke-opacity=".22" stroke-width="8"/>`
 }else if(kind==='place') scene=`<path d="M0 780 L0 430 210 300 390 470 610 210 830 465 1050 250 1280 460 1500 270 1710 470 1920 350V1080H0Z" fill="#111c30"/>
 <g fill="${accent}" opacity=".52"><path d="M120 820V360H420V820Z"/><path d="M520 820V230H820V820Z"/><path d="M940 820V350H1210V820Z"/><path d="M1320 820V280H1640V820Z"/></g>
 <g fill="#18263d"><path d="M165 400H375V820H165Z"/><path d="M570 280H770V820H570Z"/><path d="M990 400H1160V820H990Z"/><path d="M1370 330H1590V820H1370Z"/></g>
 <g fill="#ffe4ad" opacity=".9">${Array.from({length:28},(_,i)=>{const x=185+(i%7)*52,y=440+Math.floor(i/7)*90;return `<rect x="${x}" y="${y}" width="20" height="36" rx="3"/>`}).join('')}</g>
 <path d="M0 850 Q450 760 900 860 T1920 830V1080H0Z" fill="#070d18"/>`
 else if(kind==='fantasy') scene=`<path d="M0 830 L260 390 510 770 800 210 1090 770 1410 330 1660 790 1920 420V1080H0Z" fill="${accent}" opacity=".48"/><path d="M0 900 Q500 740 960 900 T1920 860V1080H0Z" fill="#10172b"/><circle cx="960" cy="360" r="190" fill="${accent}" opacity=".16"/><circle cx="960" cy="360" r="92" fill="${accent}" opacity=".8"/><g fill="#fff">${Array.from({length:36},(_,i)=>`<circle cx="${(i*137+77)%1920}" cy="${(i*83+43)%650}" r="${i%3+2}" opacity=".7"/>`).join('')}</g>`
 else scene=`<ellipse cx="960" cy="850" rx="430" ry="85" fill="#000" opacity=".35"/><path d="M960 210 L1280 470 L1170 850 H750 L640 470Z" fill="${accent}" opacity=".92"/><path d="M960 210 L1280 470 L960 570 L640 470Z" fill="#fff" opacity=".22"/><path d="M960 570V850" stroke="#fff" stroke-opacity=".45" stroke-width="12"/><circle cx="960" cy="500" r="95" fill="${primary}" stroke="#fff" stroke-opacity=".45" stroke-width="12"/>`
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">${common}${kind==='person' && photoData ? '<image href="'+photoData+'" x="430" y="90" width="1060" height="900" preserveAspectRatio="xMidYMid slice"/>' : scene}
 <text x="110" y="955" fill="#fff" font-family="Arial,sans-serif" font-size="54" font-weight="700" letter-spacing="2">${safe}</text>
 <text x="112" y="1005" fill="#fff" opacity=".72" font-family="Arial,sans-serif" font-size="25">${detail.slice(0,120)}</text>
 <text x="1810" y="1005" fill="#fff" opacity=".55" text-anchor="end" font-family="Arial,sans-serif" font-size="20" letter-spacing="5">KENNETH AI STUDIO · CINEMA CONCEPT</text>
 <rect x="28" y="28" width="1864" height="1024" rx="8" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="2"/></svg>`
}
function loadAssets():VisualAsset[]{try{return JSON.parse(localStorage.getItem(STORAGE)||'[]') as VisualAsset[]}catch{return []}}
export default function VisualStudio(){
 const [kind,setKind]=useState<AssetKind>('person'),[name,setName]=useState('Héroïne principale'),[description,setDescription]=useState('Jeune adulte, tenue contemporaine, expression déterminée'),[paletteIndex,setPaletteIndex]=useState(0),[shot,setShot]=useState<Shot>('portrait'),[characterStyle,setCharacterStyle]=useState<CharacterStyle>('cinematic'),[gender,setGender]=useState<CharacterGender>('Femme'),[skinTone,setSkinTone]=useState<SkinTone>('Dorée'),[hairStyle,setHairStyle]=useState<CharacterHair>('Courts'),[outfit,setOutfit]=useState<CharacterOutfit>('Costume'),[expression,setExpression]=useState<CharacterExpression>('Déterminé'),[pose,setPose]=useState<CharacterPose>('Face'),[build,setBuild]=useState<CharacterBuild>('Moyenne'),[accessory,setAccessory]=useState<CharacterAccessory>('Aucun'),[age,setAge]=useState<CharacterAge>('Adulte'),[eyeColor,setEyeColor]=useState<CharacterEyes>('Marron'),[facialHair,setFacialHair]=useState<CharacterFacialHair>('Aucune'),[photoData,setPhotoData]=useState(''),[assets,setAssets]=useState<VisualAsset[]>(loadAssets),[selected,setSelected]=useState(''),[status,setStatus]=useState('Moteur de concept cinématographique local · rendu vectoriel détaillé 1920 × 1080.')
 const palette=palettes[paletteIndex]
 const preview=useMemo(()=>makeArtwork(kind,name,description+' · '+gender+' · '+characterStyle,palette.a,palette.b,palette.c,shot,photoData,skinTone,characterStyle,gender,hairStyle,outfit,expression,pose,build,accessory,age,eyeColor,facialHair),[kind,name,description,palette,shot,photoData,skinTone,characterStyle,gender,hairStyle,outfit,expression,pose,build,accessory,age,eyeColor,facialHair])
 const selectedAsset=assets.find(a=>a.id===selected)
 const [editPrompt,setEditPrompt]=useState('')
 const [editFile,setEditFile]=useState<File|null>(null)
 const [editPreview,setEditPreview]=useState('')
 const [editBusy,setEditBusy]=useState(false)
 const [editResult,setEditResult]=useState('')
 async function runImageEdit(){
  if(!editFile||!editPrompt.trim()||editBusy)return
  if(editFile.size>5*1024*1024){setStatus('Image trop volumineuse : maximum 5 Mo.');return}
  setEditBusy(true);setEditResult('');setStatus('Envoi de la photo au moteur de retouche…')
  try{
   const form=new FormData()
   form.append('prompt','Edit the supplied photo according to this instruction: '+editPrompt.trim()+'. Preserve the identity, facial structure, skin tone, and natural facial features of every person. Keep all unrequested parts unchanged.')
   form.append('image',editFile,'image-reference.jpg')
   const response=await fetch('https://kenneth-ai-neural-router.amedegbekenneth33.workers.dev/v1/images/edits',{method:'POST',body:form,signal:AbortSignal.timeout(120000)})
   if(!response.ok){const failure=await response.json().catch(()=>({})) as {error?:string;details?:string};throw new Error([failure.error,failure.details].filter(Boolean).join(' — ')||'Erreur HTTP '+response.status)}
   const blob=await response.blob()
   if(!blob.type.startsWith('image/'))throw new Error('Le serveur n’a pas renvoyé une image valide.')
   const reader=new FileReader()
   reader.onload=()=>{setEditResult(String(reader.result||''));setStatus('Retouche reçue. Vérifie le résultat avant de le télécharger.')}
   reader.onerror=()=>setStatus('Impossible de lire le résultat image.')
   reader.readAsDataURL(blob)
  }catch(error){setStatus('Retouche impossible : '+(error instanceof Error?error.message:'erreur inconnue')+'. Vérifie le routeur Cloudflare et son quota Workers AI.')}
  finally{setEditBusy(false)}
 }
 function downloadEditedImage(){if(!editResult)return;const a=document.createElement('a');a.href=editResult;a.download='kenneth-ai-image-editee.png';a.click()}
 function loadReference(file?:File){if(!file)return;if(!file.type.startsWith('image/')){setStatus('Choisis un fichier image.');return}if(file.size>1024*1024){setStatus('Image trop volumineuse : maximum 1 Mo.');return}const reader=new FileReader();reader.onerror=()=>setStatus('Impossible de lire cette photo.');reader.onload=()=>{const image=new Image();image.onerror=()=>setStatus('Impossible de décoder cette image.');image.onload=()=>{const scale=Math.min(1,768/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const context=canvas.getContext('2d');if(!context){setStatus('Traitement de photo indisponible dans ce navigateur.');return}context.drawImage(image,0,0,canvas.width,canvas.height);setPhotoData(canvas.toDataURL('image/jpeg',0.76));setStatus('Photo de référence optimisée et chargée.')};image.src=String(reader.result||'')};reader.readAsDataURL(file)}
 function save(){const asset:VisualAsset={id:crypto.randomUUID(),name:name.trim()||'Création sans titre',kind,style:palette.name+' · '+characterStyle,primary:palette.a,accent:palette.c,description:description+' · '+[gender,age,skinTone,hairStyle,outfit,expression,pose,build,accessory].join(' · '),createdAt:new Date().toISOString(),svg:preview};const next=[asset,...assets].slice(0,100);try{localStorage.setItem(STORAGE,JSON.stringify(next));setAssets(next);setSelected(asset.id);setStatus('Concept enregistré dans ta bibliothèque locale.')}catch{setStatus('Stockage local saturé : exporte tes créations puis libère de la place dans la bibliothèque.') }}
 function download(svg:string,fileName:string){const blob=new Blob([svg],{type:'image/svg+xml'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fileName.replace(/[^a-z0-9-_]/gi,'_')+'.svg';a.click();URL.revokeObjectURL(url)}
 async function downloadPng(svg:string,fileName:string){try{const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext('2d');if(!ctx){URL.revokeObjectURL(url);setStatus('Export PNG impossible sur ce navigateur.');return}ctx.drawImage(img,0,0,1920,1080);canvas.toBlob(png=>{if(!png){setStatus('La création PNG a échoué.');URL.revokeObjectURL(url);return}const pngUrl=URL.createObjectURL(png);const a=document.createElement('a');a.href=pngUrl;a.download=fileName.replace(/[^a-z0-9-_]/gi,'_')+'-Full-HD.png';a.click();URL.revokeObjectURL(pngUrl);setStatus('Image exportée en Full HD 1920 × 1080.');URL.revokeObjectURL(url)},'image/png')} ;img.onerror=()=>{URL.revokeObjectURL(url);setStatus('Impossible de préparer l’image PNG.')} ;img.src=url}catch{setStatus('Erreur pendant la préparation du PNG.')}}
 function remove(id:string){const next=assets.filter(a=>a.id!==id);setAssets(next);localStorage.setItem(STORAGE,JSON.stringify(next));if(selected===id)setSelected('');setStatus('Élément supprimé de la bibliothèque.')}
 return <section className="visual-studio">
  <div className="page-heading"><div className="eyebrow">03 / CINEMA VISUAL LAB</div><h1>Image Studio</h1><p>Crée des concepts de personnages, décors, objets et univers avec une composition cinématographique Full HD, puis réutilise-les dans tes scènes vidéo.</p></div>
  <div className="panel visual-ai-edit">
   <div className="eyebrow">CREATIVE BELLA · IA IMAGE</div><h2>Retoucher une vraie photo avec l’IA</h2>
   <p>Importe une image, décris précisément la modification souhaitée, puis lance la retouche. Le résultat dépend de la disponibilité et du quota du moteur IA.</p>
   <div className="visual-ai-edit-grid">
    <div><label className="core-label">Photo à modifier<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0]||null;setEditFile(file);setEditResult('');if(file){if(file.size>5*1024*1024){setEditPreview('');setStatus('Image trop volumineuse : maximum 5 Mo.');return}const reader=new FileReader();reader.onload=()=>setEditPreview(String(reader.result||''));reader.readAsDataURL(file)}else setEditPreview('')}}/><small>PNG, JPG ou WebP · 5 Mo maximum.</small></label>
     <label className="core-label">Que veux-tu modifier ?<textarea rows={4} value={editPrompt} onChange={e=>setEditPrompt(e.target.value)} placeholder="Ex. Remplace l’arrière-plan par un studio professionnel sombre, avec une lumière douce…"/></label>
     <button className="button-primary" type="button" disabled={!editFile||!editPrompt.trim()||editBusy} onClick={()=>void runImageEdit()}>{editBusy?'Retouche en cours…':'✦ Lancer la retouche IA'}</button>
    </div>
    <div className="visual-ai-result">{editResult?<><img src={editResult} alt="Résultat de la retouche IA"/><button className="button-primary" type="button" onClick={downloadEditedImage}>Télécharger le résultat</button></>:editPreview?<><img src={editPreview} alt="Photo source à modifier"/><small>Aperçu de la photo importée. Le résultat IA apparaîtra ici.</small></>:<div className="empty-state compact"><h3>Aucune photo sélectionnée</h3><p>Importe une photo pour commencer une retouche.</p></div>}</div>
   </div>
   <p className="core-footnote">La retouche photo est connectée au routeur Cloudflare existant. La génération d’une image entièrement nouvelle à partir d’un simple texte n’est pas encore activée dans cet espace.</p>
  </div>
  <div className="visual-grid">
   <div className="panel visual-controls"><h2>Direction artistique</h2>
    <label className="core-label">Type de création<select value={kind} onChange={e=>setKind(e.target.value as AssetKind)}><option value="person">Personnage / personne</option><option value="place">Lieu / espace public</option><option value="fantasy">Univers imaginaire</option><option value="object">Objet / accessoire</option></select></label>
    <label className="core-label">Nom du sujet<input value={name} maxLength={65} onChange={e=>setName(e.target.value)} placeholder="Ex. Aïcha, héroïne du film"/></label>
    <label className="core-label">Description visuelle<textarea rows={4} value={description} maxLength={500} onChange={e=>setDescription(e.target.value)} placeholder="Apparence, tenue, expression, décor, ambiance..."/></label>
    {kind==='person'&&<div className="character-customizer"><h3>Personnalisation du personnage</h3><label className="core-label">Style artistique<select value={characterStyle} onChange={e=>setCharacterStyle(e.target.value as CharacterStyle)}><option value="cinematic">Cinéma illustré</option><option value="anime">Anime / manga</option><option value="comic">Bande dessinée</option><option value="fantasy">Fantasy</option><option value="editorial">Illustration éditoriale</option></select></label><label className="core-label">Genre / présentation<select value={gender} onChange={e=>setGender(e.target.value as CharacterGender)}>{['Femme','Homme','Androgyne','Personnage non humain'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Carnation<select value={skinTone} onChange={e=>setSkinTone(e.target.value as SkinTone)}>{['Porcelaine','Claire','Dorée','Mate','Brune','Ébène','Fantaisie'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Âge apparent<select value={age} onChange={e=>setAge(e.target.value as CharacterAge)}>{['Enfant','Adolescent','Adulte','Senior'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Couleur des yeux<select value={eyeColor} onChange={e=>setEyeColor(e.target.value as CharacterEyes)}>{['Marron','Noisette','Vert','Bleu','Gris'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Pilosité faciale<select value={facialHair} onChange={e=>setFacialHair(e.target.value as CharacterFacialHair)}>{['Aucune','Moustache','Barbe courte','Barbe complète'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Coiffure<select value={hairStyle} onChange={e=>setHairStyle(e.target.value as CharacterHair)}>{['Courts','Longs','Bouclés','Afro','Tresses','Rasés'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Tenue<select value={outfit} onChange={e=>setOutfit(e.target.value as CharacterOutfit)}>{['Costume','Décontracté','Traditionnel','Armure','Sport'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Expression<select value={expression} onChange={e=>setExpression(e.target.value as CharacterExpression)}>{['Serein','Sourire','Joie','Déterminé','Triste','Colère'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Pose<select value={pose} onChange={e=>setPose(e.target.value as CharacterPose)}>{['Face','Bras croisés','Marche'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Morphologie<select value={build} onChange={e=>setBuild(e.target.value as CharacterBuild)}>{['Fine','Athlétique','Moyenne','Large'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Accessoire<select value={accessory} onChange={e=>setAccessory(e.target.value as CharacterAccessory)}>{['Aucun','Lunettes','Boucles','Couronne'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Photo de référence (facultatif)<input type="file" accept="image/*" onChange={e=>loadReference(e.target.files?.[0])}/><small>Pour un rendu photo plus fidèle, charge une image dont tu as le droit d'utilisation. Maximum 1 Mo.</small></label>{photoData&&<button type="button" className="button-quiet" onClick={()=>setPhotoData('')}>Retirer la photo</button>}</div>}
    <label className="core-label">Cadrage<select value={shot} onChange={e=>setShot(e.target.value as Shot)}><option value="portrait">Portrait cinématographique</option><option value="closeup">Gros plan visage</option><option value="full">Plan en pied</option></select></label>
    <label className="core-label">Éclairage / palette<select value={paletteIndex} onChange={e=>setPaletteIndex(Number(e.target.value))}>{palettes.map((p,i)=><option value={i} key={p.name}>{p.name}</option>)}</select></label>
    <button className="button-quiet" type="button" onClick={()=>{const pick=<T,>(items:T[])=>items[Math.floor(Math.random()*items.length)];setHairStyle(pick(['Courts','Longs','Bouclés','Afro','Tresses','Rasés']));setOutfit(pick(['Costume','Décontracté','Traditionnel','Armure','Sport']));setExpression(pick(['Serein','Sourire','Joie','Déterminé','Triste','Colère']));setPose(pick(['Face','Bras croisés','Marche']));setBuild(pick(['Fine','Athlétique','Moyenne','Large']));setAccessory(pick(['Aucun','Lunettes','Boucles','Couronne']));setAge(pick(['Enfant','Adolescent','Adulte','Senior']));setEyeColor(pick(['Marron','Noisette','Vert','Bleu','Gris']));setFacialHair(pick(['Aucune','Moustache','Barbe courte','Barbe complète']));setStatus('Variation de personnage générée.')}}>✦ Générer une variation</button><button className="button-primary" type="button" onClick={save}>＋ Enregistrer le concept</button>
    <p className="core-footnote">Le moteur produit des concepts vectoriels stylisés et peut intégrer une photo de référence dans une composition Full HD. Les choix de style et de présentation sont proposés comme paramètres de direction artistique ; le moteur ne génère pas encore de nouveaux visages photoréalistes. Aucun service payant ni API externe n'est utilisé.</p>
   </div>
   <div className="panel visual-preview"><div className="visual-preview-head"><div><div className="eyebrow">APERÇU CINÉMA · FULL HD</div><h2>{name||'Nouvelle création'}</h2></div><span className="visual-kind">{kindLabels[kind]}</span></div>
    <img src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(preview)} alt={'Concept cinématographique : '+name}/>
    <div className="visual-actions"><button className="button-quiet" onClick={()=>download(preview,name||'kenneth-artwork')}>Exporter SVG</button><button className="button-primary" onClick={()=>void downloadPng(preview,name||'kenneth-cinema')}>Exporter PNG Full HD</button><button className="button-quiet" onClick={save}>Sauvegarder</button></div>
   </div>
  </div>
  <div className="panel visual-library"><div className="section-heading"><div><div className="eyebrow">ASSET LIBRARY</div><h2>Bibliothèque visuelle</h2></div><span className="visual-kind">{assets.length}/100 éléments</span></div>
   {assets.length===0?<div className="empty-state compact"><h3>Ta bibliothèque est vide.</h3><p>Crée un personnage, un lieu, un objet ou un univers pour commencer.</p></div>:<div className="asset-grid">{assets.map(asset=><article className={'asset-card '+(selected===asset.id?'asset-selected':'')} key={asset.id}><button className="asset-open" onClick={()=>setSelected(asset.id)}><img src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.svg)} alt={asset.name}/><b>{asset.name}</b><small>{kindLabels[asset.kind]} · {asset.style}</small></button><div className="asset-buttons"><button onClick={()=>download(asset.svg,asset.name)}>SVG</button><button onClick={()=>void downloadPng(asset.svg,asset.name)}>PNG HD</button><button onClick={()=>remove(asset.id)}>Supprimer</button></div></article>)}</div>}
   {selectedAsset&&<div className="asset-detail"><b>Élément sélectionné : {selectedAsset.name}</b><p>{selectedAsset.description}</p><button className="button-quiet" onClick={()=>download(selectedAsset.svg,selectedAsset.name)}>Exporter cet élément</button></div>}
  </div><p className="muted" role="status">{status}</p>
 </section>
}
