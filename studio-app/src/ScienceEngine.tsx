import { useState, type FormEvent } from 'react';

type Domain = 'math' | 'physics' | 'chemistry';
type Result = { result?: string; exact?: string; approximation?: string | null; unit?: string; steps?: string[]; engine?: string; detail?: string };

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
  const [chemOperation,setChemOperation] = useState('balance');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [result,setResult] = useState<Result|null>(null);

  async function calculate(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setResult(null);
    try {
      let payload: Record<string, unknown>;
      if (domain === 'math') {
        payload = {domain,operation,expression,variable,lower,upper,point};
      } else if (domain === 'physics') {
        let parsed: unknown;
        try { parsed = JSON.parse(values); } catch { throw new Error('Les valeurs doivent être au format JSON. Exemple : {"d":150,"t":3}'); }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Entre un objet JSON de valeurs.');
        payload = {domain,formula,values:parsed};
      } else {
        payload = chemOperation === 'balance' ? {domain,operation:chemOperation,equation} : {domain,operation:chemOperation,formula:chemicalFormula};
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
          <option value="evaluate">Évaluer une expression</option><option value="simplify">Simplifier</option><option value="factor">Factoriser</option><option value="expand">Développer</option><option value="solve">Résoudre f(x) = 0</option><option value="differentiate">Dérivée symbolique</option><option value="integrate">Primitive</option><option value="definite_integral">Intégrale définie</option><option value="limit">Limite</option>
        </select>
      </label>
      <label className="core-label">Expression / fonction
        <input value={expression} onChange={e=>setExpression(e.target.value)} placeholder="Ex. x^3 - 6*x^2 + 11*x - 6"/>
      </label>
      <label className="core-label">Variable
        <select value={variable} onChange={e=>setVariable(e.target.value)}>{['x','y','z','t','a','b'].map(v=><option key={v}>{v}</option>)}</select>
      </label>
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
      <label className="core-label">Opération<select value={chemOperation} onChange={e=>setChemOperation(e.target.value)}><option value="balance">Équilibrer une équation</option><option value="molar_mass">Calculer une masse molaire</option></select></label>
      {chemOperation==='balance'
        ? <label className="core-label">Équation chimique<input value={equation} onChange={e=>setEquation(e.target.value)} placeholder="H2 + O2 -> H2O"/></label>
        : <label className="core-label">Formule chimique<input value={chemicalFormula} onChange={e=>setChemicalFormula(e.target.value)} placeholder="H2SO4"/></label>}
      <p className="core-footnote">Éléments pris en charge pour les masses molaires : H, C, N, O, Na, Mg, Al, S, Cl, K, Ca, Fe, Cu, Zn, Ag, Au et plusieurs autres. Les parenthèses sont acceptées.</p>
    </>}
    <button className="button-primary" onClick={calculate} disabled={busy}>{busy?'Calcul scientifique en cours…':'Exécuter le calcul'}</button>
    {error&&<div className="core-warning" role="alert"><b>Calcul non effectué</b><span>{error}</span></div>}
    {result&&<div className="core-output" aria-live="polite">
      <b>Résultat scientifique</b>
      <h3 style={{overflowWrap:'anywhere'}}>{result.result}{result.unit?' '+result.unit:''}</h3>
      {result.approximation&&result.approximation!==result.result&&<p>Valeur approchée : {result.approximation}</p>}
      {result.steps?.map((step,i)=><p key={i}>{i+1}. {step}</p>)}
      <small>{result.engine}</small>
    </div>}
    <div className="core-warning"><b>Précision et limites</b><span>Le moteur utilise des méthodes symboliques et des constantes physiques. Pour une expérience réelle, vérifie les unités, les hypothèses et les données expérimentales. Les résultats ne remplacent pas une validation scientifique.</span></div>
  </div>;
}
