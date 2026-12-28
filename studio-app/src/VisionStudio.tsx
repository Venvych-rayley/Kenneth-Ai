import {useState} from 'react';
import {analyzeImageFile,type VisionReport} from './core/visionEngine';
export default function VisionStudio(){
 const [report,setReport]=useState<VisionReport|null>(null),[preview,setPreview]=useState(''),[status,setStatus]=useState('Charge une image pour analyser ses pixels, ses couleurs et ses contours.'),[busy,setBusy]=useState(false);
 async function inspect(file?:File){
  if(!file)return;setBusy(true);setStatus('Analyse locale en cours…');setReport(null);
  const url=URL.createObjectURL(file);setPreview(url);
  try{const result=await analyzeImageFile(file);setReport(result);setStatus('Analyse terminée dans le navigateur. Aucun fichier envoyé à un serveur.');}
  catch(error){URL.revokeObjectURL(url);setPreview('');setStatus(error instanceof Error?error.message:'Analyse impossible.');}
  finally{setBusy(false);}
 }
 return <section className="panel core-panel">
  <div className="eyebrow">VISION ENGINE / ANALYSE PIXEL LOCALE</div><h2>Kenneth Vision Lab</h2>
  <p className="muted">Importe une image : le moteur mesure sa luminosité, son contraste, les couleurs dominantes et la densité des contours. Le traitement est effectué sur ton téléphone.</p>
  <label className="core-label">Image à analyser<input type="file" accept="image/*" onChange={e=>{void inspect(e.target.files?.[0]);e.currentTarget.value='';}}/><small>Maximum 12 Mo. L'image est réduite à 384 pixels maximum pour limiter la mémoire utilisée.</small></label>
  {busy&&<p className="muted">Calcul des caractéristiques…</p>}
  {preview&&<div className="art-preview"><img src={preview} alt="Image importée pour analyse"/></div>}
  {report&&<div className="model-memory"><h3>Résultats de l'analyse</h3>
   <div className="math-fields"><div><b>Dimensions originales</b><p>{report.width} × {report.height} px</p></div><div><b>Luminosité moyenne</b><p>{report.brightness}/255</p></div><div><b>Contraste</b><p>{report.contrast}</p></div><div><b>Contours détectés</b><p>{report.edgeDensity}%</p></div></div>
   <h3>Couleurs dominantes</h3><div className="voice-actions">{report.dominantColors.map(c=><div key={c.hex} style={{display:'flex',alignItems:'center',gap:8}}><span style={{display:'inline-block',width:24,height:24,borderRadius:6,background:c.hex,border:'1px solid #888'}}/><small>{c.hex} · {c.share}%</small></div>)}</div>
   <p className="muted">Diversité des couleurs quantifiées : {report.colorGroups} groupes.</p>
   <ul>{report.description.map((d,i)=><li key={i}>{d}</li>)}</ul>
  </div>}
  <p className="core-footnote" role="status">{status}</p>
  <p className="core-footnote">Limite importante : cette version analyse les pixels et les contours. Elle ne sait pas encore identifier de façon fiable un chat, une personne, une voiture ou un objet. La reconnaissance sémantique nécessitera ensuite un modèle visuel entraîné.</p>
 </section>;
}
