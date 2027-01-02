import { useMemo, useRef, useState } from 'react'
type Outfit={id:string;name:string;group:string;description:string;detail:string}
const OUTFITS:Outfit[]=[
['street','Streetwear premium','Quotidien','Veste oversize, t-shirt net, pantalon cargo et baskets modernes.','streetwear photographique premium'],
['casual','Casual élégant','Quotidien','Chemise ajustée, pantalon chino et chaussures sobres.','tenue casual chic'],
['denim','Denim moderne','Quotidien','Veste en jean, jean assorti et t-shirt minimaliste.','ensemble denim réaliste'],
['sport','Sport technique','Sport','Vêtement sportif respirant, coupe athlétique et sneakers.','tenue sport technique'],
['business','Costume professionnel','Élégant','Costume bien taillé, chemise, cravate et chaussures en cuir.','costume professionnel sur mesure'],
['tuxedo','Smoking de soirée','Élégant','Smoking noir, revers satinés et chemise blanche.','smoking de cérémonie'],
['dress','Robe de soirée','Élégant','Robe longue élégante, tissu fluide et finitions raffinées.','robe de soirée haute couture'],
['traditional','Tenue traditionnelle','Traditionnel','Tenue inspirée des textiles et coupes traditionnels africains.','tenue traditionnelle africaine en textile riche'],
['boubou','Grand boubou','Traditionnel','Grand boubou ample, broderies soignées et tissu de qualité.','grand boubou africain brodé'],
['uniform','Uniforme professionnel','Uniformes','Uniforme propre avec chemise, pantalon et accessoires métier.','uniforme professionnel réaliste'],
['medical','Tenue médicale','Uniformes','Blouse ou scrubs médicaux propres, badge discret.','tenue médicale professionnelle'],
['pilot','Uniforme de pilote','Uniformes','Veste structurée, épaulettes et insignes génériques.','uniforme de pilote civil'],
['military','Tenue militaire fictive','Uniformes','Uniforme tactique de fiction, sans insigne réel.','costume militaire fictif de cinéma'],
['scifi','Combinaison science-fiction','Cinéma','Combinaison futuriste structurée, panneaux techniques et détails lumineux.','costume science-fiction cinématographique'],
['space','Armure spatiale','Cinéma','Combinaison spatiale crédible, casque et matériaux composites.','combinaison spatiale photoréaliste'],
['hero','Costume de super-héros original','Cinéma','Combinaison héroïque originale, cape optionnelle et emblème personnalisé.','costume de super-héros original'],
['fantasy','Tenue fantasy','Cinéma','Cuir travaillé, tissu épais, cape et accessoires de personnage.','costume fantasy de cinéma'],
['royal','Tenue royale','Élégant','Manteau cérémoniel, broderies, étoffes nobles et accessoires.','costume royal de cérémonie'],
['winter','Manteau d’hiver','Quotidien','Manteau chaud, écharpe et bottes.','tenue hivernale réaliste'],
['leather','Veste en cuir','Quotidien','Blouson en cuir, haut sombre et pantalon ajusté.','look cuir contemporain']
].map(([id,name,group,description,detail])=>({id,name,group,description,detail}))
const GROUPS=['Tous','Quotidien','Élégant','Traditionnel','Sport','Uniformes','Cinéma']
export default function CharacterStudio(){
 const photoInput=useRef<HTMLInputElement>(null),garmentInput=useRef<HTMLInputElement>(null)
 const [photo,setPhoto]=useState(''),[photoName,setPhotoName]=useState(''),[garmentRef,setGarmentRef]=useState(''),[garmentName,setGarmentName]=useState('')
 const [group,setGroup]=useState('Tous'),[selected,setSelected]=useState('business')
 const [primary,setPrimary]=useState('#18243a'),[accent,setAccent]=useState('#c7a66b'),[fabric,setFabric]=useState('Tissu premium'),[fit,setFit]=useState('Ajustée'),[extras,setExtras]=useState('Sans accessoire supplémentaire'),[cape,setCape]=useState(false),[notes,setNotes]=useState('')
 const [status,setStatus]=useState('Importe une vraie photo pour commencer.')
 const outfit=OUTFITS.find(x=>x.id===selected)!
 const visible=OUTFITS.filter(x=>group==='Tous'||x.group===group)
 const prompt=useMemo(()=>['ÉDITION PHOTOGRAPHIQUE PHOTORÉALISTE. Utiliser la photo fournie comme identité de référence.','Conserver exactement la même personne, le visage, les traits, l’âge apparent, la carnation, la coiffure, la morphologie, la pose et le cadrage.','Modifier uniquement les vêtements pour créer : '+outfit.detail+'.','Couleur principale '+primary+', accent '+accent+', matière '+fabric+', coupe '+fit+'.',cape?'Ajouter une cape élégante.':'','Accessoires : '+extras+'.',notes,garmentName?'Utiliser aussi la photo du vêtement importée comme référence de design.':'','Résultat : photographie de plateau de cinéma, anatomie naturelle, textile crédible, coutures, plis et ombres cohérents, détails fins, lumière réaliste.','Aucun style cartoon, aucun avatar, aucune illustration, aucun rendu 3D, aucune modification du visage.'].filter(Boolean).join(' '),[outfit,primary,accent,fabric,fit,extras,cape,notes,garmentName])
 const upload=(file:File|null,kind:'photo'|'garment')=>{if(!file)return;if(!file.type.startsWith('image/')){setStatus('Choisis un fichier image.');return}const url=URL.createObjectURL(file);if(kind==='photo'){if(photo)URL.revokeObjectURL(photo);setPhoto(url);setPhotoName(file.name);setStatus('Photo de référence chargée.')}else{if(garmentRef)URL.revokeObjectURL(garmentRef);setGarmentRef(url);setGarmentName(file.name);setStatus('Référence de vêtement chargée.')}}
 const copyPrompt=async()=>{try{await navigator.clipboard.writeText(prompt);setStatus('Consigne photo copiée. Elle est prête pour un moteur de retouche IA compatible.')}catch{setStatus('Copie impossible dans ce navigateur. Tu peux sélectionner le texte de la consigne.')}}
 return <section className="photo-character-studio">
  <header className="photo-studio-head"><div><b>KENNETH PHOTO CHARACTER STUDIO</b><small>Atelier de personnages photographiques · sans mannequin 3D</small></div><span>PHOTO RÉALISTE</span></header>
  <div className="photo-studio-grid">
   <section className="photo-stage"><div className="photo-stage-head"><b>Personnage de référence</b><small>Photo réelle · identité à préserver</small></div>
    {photo?<img className="photo-person-preview" src={photo} alt="Photo de référence du personnage"/>:<button className="photo-empty" type="button" onClick={()=>photoInput.current?.click()}><span>＋</span><b>Importer une photo réelle</b><small>Portrait ou photo en pied, nette et bien éclairée</small></button>}
    <input ref={photoInput} hidden type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0]||null,'photo')}/>
    <div className="photo-stage-actions"><button type="button" className="button-primary" onClick={()=>photoInput.current?.click()}>{photo?'Changer la photo':'Importer une photo'}</button>{photo&&<button type="button" className="button-quiet" onClick={()=>{URL.revokeObjectURL(photo);setPhoto('');setPhotoName('');setStatus('Importe une vraie photo pour commencer.')}}>Retirer</button>}</div>
    {photoName&&<small className="photo-file-name">{photoName}</small>}
   </section>
   <section className="photo-editor"><div className="photo-editor-heading"><b>Choisir une tenue</b><small>{OUTFITS.length} modèles de vêtements</small></div>
    <div className="photo-outfit-filters">{GROUPS.map(g=><button key={g} className={group===g?'active':''} onClick={()=>setGroup(g)} type="button">{g}</button>)}</div>
    <div className="photo-outfit-grid">{visible.map(o=><button type="button" key={o.id} onClick={()=>setSelected(o.id)} className={'photo-outfit-card '+(selected===o.id?'selected':'')}><span className="photo-outfit-swatch" style={{background:o.id==='scifi'?'linear-gradient(135deg,#182a48,#51b7d2)':o.id==='traditional'?'linear-gradient(135deg,#a52c28,#e2b64b)':o.id==='dress'?'linear-gradient(135deg,#45203e,#b77b9d)':o.id==='military'?'linear-gradient(135deg,#394936,#777b50)':'linear-gradient(135deg,#18243a,#c7a66b)'}}>✦</span><b>{o.name}</b><small>{o.description}</small></button>)}</div>
    <div className="photo-custom-options"><b>Personnaliser : {outfit.name}</b><div className="photo-color-row"><label>Couleur principale<input type="color" value={primary} onChange={e=>setPrimary(e.target.value)}/></label><label>Couleur secondaire<input type="color" value={accent} onChange={e=>setAccent(e.target.value)}/></label></div>
     <label>Matière<select value={fabric} onChange={e=>setFabric(e.target.value)}>{['Tissu premium','Coton','Laine','Cuir','Soie','Denim','Métal et composite','Tissu technique futuriste','Bazin riche / brodé'].map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Coupe<select value={fit} onChange={e=>setFit(e.target.value)}>{['Ajustée','Ample','Sur mesure','Oversize','Longue et fluide'].map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Accessoires<select value={extras} onChange={e=>setExtras(e.target.value)}>{['Sans accessoire supplémentaire','Ceinture et chaussures assorties','Bijoux discrets','Gants et bottes','Casque et accessoires techniques','Sac et accessoires de ville'].map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="photo-check"><input type="checkbox" checked={cape} onChange={e=>setCape(e.target.checked)}/> Ajouter une cape (si adaptée)</label>
     <label>Détails supplémentaires<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Ex. col montant, manches longues, broderie dorée…"/></label>
    </div>
    <div className="photo-garment-reference"><b>Référence de vêtement personnelle</b><small>Ajoute une photo d’une tenue précise à reproduire comme inspiration.</small><input ref={garmentInput} type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0]||null,'garment')}/>{garmentRef&&<div className="photo-garment-thumb"><img src={garmentRef} alt="Référence vêtement"/><span>{garmentName}</span><button type="button" onClick={()=>{URL.revokeObjectURL(garmentRef);setGarmentRef('');setGarmentName('')}}>Retirer</button></div>}</div>
   </section>
  </div>
  <section className="photo-generation-panel"><div><b>Préparer la transformation photoréaliste</b><p>La sélection et la personnalisation sont prêtes. Le moteur de retouche photo IA n’est pas encore connecté : cette version ne prétend pas modifier réellement les pixels de ta photo.</p></div><button className="button-primary" type="button" disabled={!photo} onClick={copyPrompt}>Copier la consigne de retouche IA</button><label>Consigne générée<textarea readOnly rows={6} value={prompt}/></label></section>
  <p className="photo-studio-status" role="status">{status}</p>
  <p className="photo-studio-footnote">Aucun modèle 3D n’est chargé ici. Pour changer réellement les vêtements en conservant le même visage, il faudra connecter un moteur de virtual try-on / image-to-image. Le catalogue actuel définit les styles et réglages ; il ne simule pas encore leur application sur la photo.</p>
 </section>
}
