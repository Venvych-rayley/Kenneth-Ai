import { useState } from 'react';
import { calculateExpression, describeStatistics } from './core/math';
import { createTaskPlan, type TaskPlan } from './core/taskPlanner';
import { generateProgram } from './core/codeGenerator';
import { analyzeCode } from './core/codeAnalyzer';

type Language = 'javascript' | 'python' | 'cpp' | 'java';
type StepResult = { id:number; title:string; output:string; expression?:string; ok:boolean };

const labels: Record<Language,string> = { javascript:'JavaScript', python:'Python', cpp:'C++', java:'Java' };

function extractExpression(task: string): string {
  const cleaned = task.trim()
    .replace(/^(s'il te plaît\s*)?(calcule|calculer|combien font|résous|resous|evaluate|calculate|what is|compute)\s*/i,'')
    .replace(/[?=]$/,'')
    .trim();
  if (!cleaned || !/[0-9]/.test(cleaned)) throw new Error('Expression numérique introuvable.');
  if (!/^[0-9a-zA-Z_\s.+*/%^(),!-]+$/.test(cleaned)) throw new Error('Cette expression contient des éléments non pris en charge.');
  return cleaned;
}

function makeCode(expression: string, language: Language): string {
  const jsExpression=expression.replace(/\^/g,'**');
  if (language === 'javascript') return `const result = ${jsExpression};\nconsole.log(result);`;
  if (language === 'python') return `result = ${jsExpression}\nprint(result)`;
  if (language === 'cpp') return `#include <iostream>\nusing namespace std;\nint main() {\n  double result = ${expression};\n  cout << result << endl;\n  return 0;\n}`;
  return `public class Main {\n  public static void main(String[] args) {\n    double result = ${expression};\n    System.out.println(result);\n  }\n}`;
}

function executeStep(instruction:string,id:number):StepResult {
  const lower=instruction.toLocaleLowerCase();
  if (/(moyenne|médiane|median|average|statistiques|écart.type|standard deviation)/.test(lower)) {
    const numbers=instruction.match(/-?\d+(?:[.,]\d+)?/g)?.map(v=>Number(v.replace(',','.')))??[];
    if(!numbers.length) return {id,title:'Analyse statistique',output:'Ajoute les nombres à analyser. Exemple : moyenne de 12, 15, 18.',ok:false};
    const s=describeStatistics(numbers);
    return {id,title:'Statistics Engine',output:`Valeurs : ${s.count}\nSomme : ${s.sum}\nMoyenne : ${s.mean}\nMédiane : ${s.median}\nMinimum : ${s.min}\nMaximum : ${s.max}\nÉcart-type : ${s.standardDeviation}`,ok:true};
  }
  if (/(code|programme|program|fonction|script|javascript|python|c\+\+|java)/.test(lower) && !/(calcule|calculer|combien font|compute|calculate)/.test(lower)) {
    return {id,title:'Code Generator',output:'Demande identifiée. La génération de programmes complets sera ajoutée dans une prochaine phase ; pour le moment, le moteur prépare uniquement du code à partir de calculs reconnus.',ok:false};
  }
  try {
    const expression=extractExpression(instruction);
    const value=calculateExpression(expression);
    return {id,title:'Math Engine',output:`Expression : ${expression}\nRésultat : ${value}`,expression,ok:true};
  } catch(e) {
    return {id,title:'Étape non exécutée',output:e instanceof Error?e.message:'Instruction non prise en charge.',ok:false};
  }
}

export default function UniversalComputationStudio() {
  const [task,setTask]=useState('Calcule 25 * (8 + 2) puis calcule 144 / 12');
  const [language,setLanguage]=useState<Language>('javascript');
  const [plan,setPlan]=useState<TaskPlan|null>(null);
  const [results,setResults]=useState<StepResult[]>([]);
  const [error,setError]=useState('');
  const [generated,setGenerated]=useState<ReturnType<typeof generateProgram>|null>(null);
  function processTask() {
    setError('');
    try {
      const nextPlan=createTaskPlan(task);
      setPlan(nextPlan);
      const codeStep=nextPlan.steps.find(step=>step.intent==='code-request');
      setGenerated(codeStep?generateProgram(codeStep.instruction):null);
      setResults(nextPlan.steps.filter(step=>step.intent!=='code-request').map(step=>executeStep(step.instruction,step.id)));
    } catch(e) { setPlan(null);setResults([]);setGenerated(null);setError(e instanceof Error?e.message:'Impossible de planifier cette demande.'); }
  }
  const lastExpression=[...results].reverse().find(item=>item.expression)?.expression;
  const codeReview=generated?.supported?analyzeCode(generated.code,generated.language):null;
  return <div className="panel core-panel">
    <div className="eyebrow">10 / UNIVERSAL COMPUTATION ENGINE</div>
    <h2>Universal Computation Engine</h2>
    <p className="muted">Le planificateur découpe une demande en étapes, choisit un moteur local et exécute les opérations reconnues.</p>
    <label className="core-label">Ta demande<textarea rows={3} value={task} onChange={e=>setTask(e.target.value)} placeholder="Ex. Calcule 25 * (8 + 2) puis calcule 144 / 12"/></label>
    <button className="button-primary" onClick={processTask}>Construire le plan et exécuter</button>
    {error&&<p className="muted" role="alert">{error}</p>}
    {plan&&<>
      <div className="core-output"><b>Plan d'exécution</b><p>{plan.summary}</p>{plan.steps.map(step=><div key={step.id} style={{padding:'9px 0',borderTop:'1px solid rgba(128,128,128,.25)'}}><b>{step.id}. {step.engine}</b><div>{step.instruction}</div><small>{step.status==='ready'?'Moteur identifié':'Aucun moteur disponible'}</small></div>)}</div>
      <h3>Résultats des étapes</h3>
      {generated&&<div className="core-output"><b>Code Generator — {generated.supported?'Programme généré':'Modèle non disponible'}</b><p>{generated.explanation}</p>{generated.supported&&<><p>Langage : {labels[generated.language]}</p><pre style={{whiteSpace:'pre-wrap',overflowX:'auto'}}>{generated.code}</pre><button className="button-secondary" onClick={()=>navigator.clipboard?.writeText(generated.code)}>Copier le code</button>{codeReview&&<div style={{marginTop:12}}><b>Analyse statique : {codeReview.valid?'Structure cohérente':'Erreurs détectées'} — {codeReview.score}/100</b>{codeReview.checks.map((check,i)=><p key={i}>✓ {check}</p>)}{codeReview.errors.map((item,i)=><p key={'e'+i}>Erreur : {item}</p>)}{codeReview.warnings.map((item,i)=><p key={'w'+i}>Attention : {item}</p>)}</div>}</>}</div>}
      {results.map(item=><div className="core-output" key={item.id}><b>{item.id}. {item.title} — {item.ok?'Terminé':'À compléter'}</b><pre style={{whiteSpace:'pre-wrap'}}>{item.output}</pre></div>)}
    </>}
    {lastExpression&&<>
      <label className="core-label">Générer un exemple de code<select value={language} onChange={e=>setLanguage(e.target.value as Language)}>{(Object.keys(labels) as Language[]).map(key=><option key={key} value={key}>{labels[key]}</option>)}</select></label>
      <pre className="core-output">{makeCode(lastExpression,language)}</pre>
      <p className="core-footnote">Le résultat mathématique est exécuté localement. Le code affiché est un exemple : Python, C++ et Java ne sont pas encore compilés ni exécutés ici.</p>
    </>}
    <div className="core-warning"><b>Sécurité et limites</b><span>Le générateur utilise des modèles pour quelques tâches courantes. L’analyse statique vérifie certains éléments de structure, mais ne remplace pas un compilateur ni des tests. Le code n’est jamais exécuté automatiquement.</span></div>
  </div>;
}
