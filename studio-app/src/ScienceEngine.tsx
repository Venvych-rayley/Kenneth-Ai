import { useState, type FormEvent } from 'react';

type Domain = 'math' | 'physics' | 'chemistry';
type GraphPoint = { x: number; y: number | null };
type Result = { result?: string; exact?: string; approximation?: string | null; unit?: string; steps?: string[]; engine?: string; detail?: string; explanation?: string; graph?: { variable: string; expression: string; x_min: number; x_max: number; y_min: number; y_max: number; area_lower?: number; area_upper?: number; points: GraphPoint[] } | null };

const API = 'https://kenneth-ai-inference.onrender.com';
const physicsOptions = [
  ['speed','Vitesse : v = d / t'],['distance','Distance : d = v × t'],['time','Durée : t = d / v'],
  ['force','Force : F = m × a'],['weight','Poids : P = m × g'],['kinetic_energy','Énergie cinétique'],
  ['potential_energy','Énergie potentielle'],['work','Travail : W = F × d'],['power','Puissance : P = W / t'],
  ['density','Masse volumique'],['pressure','Pression'],['ohm_voltage','Loi d’Ohm : U = R × I'],
  ['ohm_current','Intensité électrique'],['ohm_resistance','Résistance électrique'],['electrical_power','Puissance électrique'],
  ['heat','Chaleur : Q = m × c × ΔT'],['wave_speed','Vitesse d’onde'],['gravitational_force','Gravitation universelle'],
] as const;

export default function ScienceEngine() {
  const [domain,setDomain] = useState<Domain>('math');
  const [operation,setOperation] = useState('differentiate');
  const [expression,setExpression] = useState('x^3 + 2*x^2 - 5*x + 1');
  const [variable,setVariable] = useState('x');
  const [lower,setLower] = useState('0');
  const [upper,setUpper] = useState('2');
  const [point,setPoint] = useState('0');
  const [formula,setFormula] = useState('speed');
  const [values,setValues] = useState('{"d": 150, "t": 3}');
  const [equation,setEquation] = useState('H2 + O2 -> H2O');
  const [chemicalFormula,setChemicalFormula] = useState('H2SO4');
  const [chemValues,setChemValues] = useState('{\"concentration\":0.001}');
  const [matrixText,setMatrixText] = useState('[[1,2],[3,4]]');
  const [matrixAction,setMatrixAction] = useState('determinant');
  const [statisticsText,setStatisticsText] = useState('12, 15, 18, 22, 30');
  const [chemOperation,setChemOperation] = useState('balance');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [result,setResult] = useState<Result|null>(null);

  async function calculate(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setResult(null);
    try {
      let payload: Record<string, unknown>;
      if (domain === 'math') {
        if (operation === 'matrix') {
          let matrix: unknown;
          try { matrix = JSON.parse(matrixText); } catch { throw new Error('La matrice doit être un tableau JSON, par exemple [[1,2],[3,4]].'); }
          payload = {domain,operation,expression:'0',matrix,matrix_action:matrixAction};
        } else if (operation === 'statistics') {
          const numbers = statisticsText.split(/[,;\s]+/).filter(Boolean).map(Number);
          if (!numbers.length || numbers.some(n=>!Number.isFinite(n))) throw new Error('Entre une liste de nombres valides.');
          payload = {domain,operation,expression:'0',numbers};
        } else payload = {domain,operation,expression,variable,lower,upper,point};
      } else if (domain === 'physics') {
        let parsed: unknown;
        try { parsed = JSON.parse(values); } catch { throw new Error('Les valeurs doivent être au format JSON. Exemple : {"d":150,"t":3}'); }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Entre un objet JSON de valeurs.');
        payload = {domain,formula,values:parsed};
      } else {
        if (chemOperation === 'balance') payload = {domain,operation:chemOperation,equation};
        else if (chemOperation === 'molar_mass') payload = {domain,operation:chemOperation,formula:chemicalFormula};
        else { let parsed: unknown; try { parsed=JSON.parse(chemValues); } catch { throw new Error('Les données de chimie doivent être au format JSON.'); } payload={domain,operation:chemOperation,...(parsed as object)}; }
      }
      const response = await fetch(API + '/calculate', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload),
        signal:AbortSignal.timeout(90000),
      });
      const data = await response.json() as Result;
      if (!response.ok) throw new Error(data.detail || 'Le moteur scientifique a refusé cette opération.');
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de calcul.');
    } finally { setBusy(false); }
  }

  return <div className="panel core-panel">
    <div className="eyebrow">11 / SCIENTIFIC COMPUTATION LAB</div>
    <h2>Scientific Engine Pro</h2>
    <p className="muted">Calcul symbolique et scientifique sur le serveur : mathématiques avancées, physique appliquée et chimie. Les opérations déterministes ne dépendent pas du modèle conversationnel.</p>
    <label className="core-label">Domaine scientifique
      <select value={domain} onChange={e=>{setDomain(e.target.value as Domain);setResult(null);setError('');}}>
        <option value="math">Mathématiques avancées</option><option value="physics">Physique</option><option value="chemistry">Chimie</option>
      </select>
    </label>
    {domain==='math'&&<>
      <label className="core-label">Opération
        <select value={operation} onChange={e=>setOperation(e.target.value)}>
          <option value="evaluate">Évaluer une expression</option><option value="simplify">Simplifier</option><option value="factor">Factoriser</option><option value="expand">Développer</option><option value="solve">Résoudre f(x) = 0</option><option value="differentiate">Dérivée symbolique</option><option value="integrate">Primitive</option><option value="definite_integral">Intégrale définie</option><option value="limit">Limite</option><option value="matrix">Algèbre matricielle</option><option value="statistics">Statistiques descriptives</option>
        </select>
      </label>
      <label className="core-label">Expression / fonction
        <input value={expression} onChange={e=>setExpression(e.target.value)} placeholder="Ex. x^3 - 6*x^2 + 11*x - 6"/>
      </label>
      <label className="core-label">Variable
        <select value={variable} onChange={e=>setVariable(e.target.value)}>{['x','y','z','t','a','b'].map(v=><option key={v}>{v}</option>)}</select>
      </label>
      {operation==='matrix'&&<><label className="core-label">Matrice JSON<textarea rows={3} value={matrixText} onChange={e=>setMatrixText(e.target.value)}/></label><label className="core-label">Opération matricielle<select value={matrixAction} onChange={e=>setMatrixAction(e.target.value)}><option value="determinant">Déterminant</option><option value="inverse">Inverse</option><option value="transpose">Transposée</option><option value="rank">Rang</option><option value="rref">Forme échelonnée réduite</option></select></label></>}
      {operation==='statistics'&&<label className="core-label">Valeurs numériques<textarea rows={3} value={statisticsText} onChange={e=>setStatisticsText(e.target.value)}/></label>}
      {operation==='definite_integral'&&<div className="math-fields"><label className="core-label">Borne inférieure<input value={lower} onChange={e=>setLower(e.target.value)}/></label><label className="core-label">Borne supérieure<input value={upper} onChange={e=>setUpper(e.target.value)}/></label></div>}
      {operation==='limit'&&<label className="core-label">Point de limite<input value={point} onChange={e=>setPoint(e.target.value)}/></label>}
      <p className="core-footnote">Fonctions : sin, cos, tan, sqrt, log, exp. Constantes : pi, E. Multiplication : 2*x. Puissance : x^2.</p>
    </>}
    {domain==='physics'&&<>
      <label className="core-label">Formule physique<select value={formula} onChange={e=>setFormula(e.target.value)}>{physicsOptions.map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
      <label className="core-label">Valeurs connues (JSON)<textarea rows={4} value={values} onChange={e=>setValues(e.target.value)} spellCheck={false}/></label>
      <p className="core-footnote">Exemples : vitesse {"{"}"d":150,"t":3{"}"} · force {"{"}"m":5,"a":9.8{"}"} · loi d’Ohm {"{"}"R":10,"I":2{"}"} . Les unités doivent être cohérentes (SI).</p>
    </>}
    {domain==='chemistry'&&<>
      <label className="core-label">Opération<select value={chemOperation} onChange={e=>setChemOperation(e.target.value)}><option value="balance">Équilibrer une équation</option><option value="molar_mass">Calculer une masse molaire</option><option value="ph">Calculer le pH</option><option value="concentration">Concentration molaire</option><option value="amount">Quantité de matière</option><option value="dilution">Dilution (C1V1 = C2V2)</option></select></label>
      {chemOperation==='balance'
        ? <label className="core-label">Équation chimique<input value={equation} onChange={e=>setEquation(e.target.value)} placeholder="H2 + O2 -> H2O"/></label>
        : chemOperation==='molar_mass' ? <label className="core-label">Formule chimique<input value={chemicalFormula} onChange={e=>setChemicalFormula(e.target.value)} placeholder="H2SO4"/></label>
        : <label className="core-label">Valeurs connues (JSON)<textarea rows={4} value={chemValues} onChange={e=>setChemValues(e.target.value)}/></label>}
      <p className="core-footnote">Masses atomiques disponibles pour plusieurs éléments courants. Exemple pH : concentration en H+ = 0,001 mol/L. Pour les autres opérations, entre les valeurs nécessaires en JSON.</p>
    </>}
    <button className="button-primary" onClick={calculate} disabled={busy}>{busy?'Calcul scientifique en cours…':'Exécuter le calcul'}</button>
    {error&&<div className="core-warning" role="alert"><b>Calcul non effectué</b><span>{error}</span></div>}
    {result&&<div className="core-output" aria-live="polite">
      <b>RÉSOLUTION DÉTAILLÉE</b>
      <h3 style={{overflowWrap:'anywhere'}}>{result.result}{result.unit?' '+result.unit:''}</h3>
      {result.approximation&&result.approximation!==result.result&&<p><b>Valeur approchée :</b> {result.approximation}</p>}
      {result.steps?.length ? <div className="science-solution-steps">
        <h4>Étapes de la solution</h4>
        {result.steps.map((step,i)=><div className="science-solution-step" key={i}><span>{i+1}</span><p>{step}</p></div>)}
      </div> : null}
      {result.graph&&<div className="science-graph">
        <h4>Représentation graphique</h4>
        <p>Courbe de f({result.graph.variable}) = {result.graph.expression}</p>
        <svg viewBox="0 0 640 340" role="img" aria-label="Graphique de la fonction" className="science-graph-svg">
          {(() => {
            const g=result.graph!;
            const left=48,right=612,top=22,bottom=292;
            const ySpan=Math.max(1e-9,g.y_max-g.y_min);
            const pad=ySpan*0.08;
            const ymin=g.y_min-pad,ymax=g.y_max+pad;
            const px=(x:number)=>left+(x-g.x_min)/(g.x_max-g.x_min)*(right-left);
            const py=(y:number)=>bottom-(y-ymin)/(ymax-ymin)*(bottom-top);
            const zeroX=g.x_min<=0&&g.x_max>=0?px(0):null;
            const zeroY=ymin<=0&&ymax>=0?py(0):null;
            let drawing=false;
            const path=g.points.map(point=>{
              if(point.y===null){drawing=false;return '';}
              const segment=(drawing?'L':'M')+px(point.x).toFixed(2)+','+py(point.y).toFixed(2);
              drawing=true;return segment;
            }).filter(Boolean).join(' ');
            const areaPoints=g.points.filter(point=>point.y!==null&&g.area_lower!==undefined&&g.area_upper!==undefined&&point.x>=g.area_lower&&point.x<=g.area_upper);
            const areaPath=areaPoints.length>1
              ? 'M'+px(areaPoints[0].x)+','+py(0)+' '+areaPoints.map(point=>'L'+px(point.x)+','+py(point.y as number)).join(' ')+' L'+px(areaPoints[areaPoints.length-1].x)+','+py(0)+' Z'
              : '';
            return <g>
              {Array.from({length:6},(_,i)=><line key={'h'+i} x1={left} x2={right} y1={top+i*(bottom-top)/5} y2={top+i*(bottom-top)/5} className="science-grid-line"/>)}
              {Array.from({length:7},(_,i)=><line key={'v'+i} y1={top} y2={bottom} x1={left+i*(right-left)/6} x2={left+i*(right-left)/6} className="science-grid-line"/>)}
              {zeroX!==null&&<line x1={zeroX} x2={zeroX} y1={top} y2={bottom} className="science-axis"/>}
              {zeroY!==null&&<line x1={left} x2={right} y1={zeroY} y2={zeroY} className="science-axis"/>}
              {areaPath&&<path d={areaPath} className="science-area" />}
              <path d={path} className="science-curve" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
              <text x={left} y="320" className="science-axis-label">{g.x_min}</text>
              <text x={right} y="320" textAnchor="end" className="science-axis-label">{g.x_max}</text>
              <text x={left+4} y="15" className="science-axis-label">y max : {g.y_max.toPrecision(4)}</text>
              <text x={left+4} y="306" className="science-axis-label">y min : {g.y_min.toPrecision(4)}</text>
            </g>;
          })()}
        </svg>
        <small>{result.graph.area_lower!==undefined?'La zone colorée représente l’aire algébrique entre les bornes de l’intégrale. ':''}Courbe échantillonnée numériquement. Les discontinuités et valeurs non réelles sont laissées sans tracé.</small>
      </div>}
      {result.explanation&&<p className="science-explanation">{result.explanation}</p>}
      <div className="science-help-prompt"><b>Besoin d'un accompagnement supplémentaire ?</b><p>Tu peux demander une explication plus simple, un autre exemple, une vérification de tes étapes ou un exercice similaire corrigé.</p></div>
      <small>{result.engine}</small>
    </div>}
    <div className="core-warning"><b>Précision et limites</b><span>Le moteur utilise des méthodes symboliques et des constantes physiques. Pour une expérience réelle, vérifie les unités, les hypothèses et les données expérimentales. Les résultats ne remplacent pas une validation scientifique.</span></div>
  </div>;
}
