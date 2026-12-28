import { useState } from 'react';
import { calculateExpression, describeStatistics } from './core/math';

type Language = 'javascript' | 'python' | 'cpp' | 'java';
type Result = { kind: string; output: string; expression?: string };

const labels: Record<Language,string> = { javascript:'JavaScript', python:'Python', cpp:'C++', java:'Java' };

function extractExpression(task: string): string {
  const cleaned = task.trim()
    .replace(/^(s'il te plaît\\s*)?(calcule|calculer|combien font|résous|resous|evaluate|calculate|what is|compute)\\s*/i,'')
    .replace(/[?=]$/,'')
    .trim();
  if (!cleaned || !/[0-9]/.test(cleaned)) throw new Error('Je n’ai pas trouvé d’expression numérique. Exemple : « Calcule 25 * (8 + 2) ».');
  if (!/^[0-9a-zA-Z_\\s.+*/%^(),!-]+$/.test(cleaned)) throw new Error('Pour cette première version, utilise une expression mathématique simple.');
  return cleaned;
}

function makeCode(expression: string, language: Language): string {
  if (language === 'javascript') return `const result = ${expression.replace(/\\^/g,'**')};\\nconsole.log(result);`;
  if (language === 'python') return `result = ${expression.replace(/\\^/g,'**')}\\nprint(result)`;
  if (language === 'cpp') return `#include <iostream>\\nusing namespace std;\\nint main() {\\n  double result = ${expression.replace(/\\^/g,'/* use pow() for powers */')};\\n  cout << result << endl;\\n  return 0;\\n}`;
  return `public class Main {\\n  public static void main(String[] args) {\\n    double result = ${expression.replace(/\\^/g,'/* use Math.pow(a,b) for powers */')};\\n    System.out.println(result);\\n  }\\n}`;
}

export default function UniversalComputationStudio() {
  const [task,setTask] = useState('Calcule 25 * (8 + 2)');
  const [language,setLanguage] = useState<Language>('javascript');
  const [result,setResult] = useState<Result|null>(null);
  const [error,setError] = useState('');
  function processTask() {
    setError('');
    try {
      const lower = task.toLocaleLowerCase();
      if (/(moyenne|médiane|median|average|statistiques)/.test(lower)) {
        const numbers = task.match(/-?\\d+(?:[.,]\\d+)?/g)?.map(v=>Number(v.replace(',','.'))) ?? [];
        if (!numbers.length) throw new Error('Ajoute les nombres à analyser, par exemple : moyenne de 12, 15, 18.');
        const stats = describeStatistics(numbers);
        setResult({kind:'Analyse statistique locale',output:`Nombre de valeurs : ${stats.count}\\nSomme : ${stats.sum}\\nMoyenne : ${stats.mean}\\nMédiane : ${stats.median}\\nMinimum : ${stats.min}\\nMaximum : ${stats.max}\\nÉcart-type : ${stats.standardDeviation}`});
        return;
      }
      const expression = extractExpression(task);
      const value = calculateExpression(expression);
      setResult({kind:'Calcul effectué par le moteur mathématique local',expression,output:String(value)});
    } catch(e) { setResult(null); setError(e instanceof Error ? e.message : 'La tâche n’a pas pu être traitée.'); }
  }
  const expression = result?.expression;
  return <div className="panel core-panel">
    <div className="eyebrow">10 / UNIVERSAL COMPUTATION ENGINE</div>
    <h2>Universal Computation Engine</h2>
    <p className="muted">Décris une tâche. Le moteur détecte une première catégorie, traite les calculs localement et peut préparer un exemple de code dans plusieurs langages.</p>
    <label className="core-label">Ta demande<textarea rows={3} value={task} onChange={e=>setTask(e.target.value)} placeholder="Ex. Calcule 25 * (8 + 2)"/></label>
    <button className="button-primary" onClick={processTask}>Analyser et exécuter</button>
    {error && <p className="muted" role="alert">{error}</p>}
    {result && <pre className="core-output"><b>{result.kind}</b>{'\\n'}{result.output}</pre>}
    {expression && <>
      <label className="core-label">Langage pour le code généré<select value={language} onChange={e=>setLanguage(e.target.value as Language)}>{(Object.keys(labels) as Language[]).map(key=><option key={key} value={key}>{labels[key]}</option>)}</select></label>
      <pre className="core-output">{makeCode(expression,language)}</pre>
      <p className="core-footnote">Le calcul ci-dessus a été exécuté dans le moteur local. Le code affiché est un exemple généré : cette version ne compile ni n’exécute encore les programmes Python, C++ ou Java.</p>
    </>}
    <div className="core-warning"><b>Limites et sécurité</b><span>Cette version n’exécute aucun code arbitraire. Elle reconnaît seulement quelques tâches mathématiques et statistiques. Les prochaines étapes ajouteront un planificateur, des outils spécialisés et des environnements d’exécution isolés.</span></div>
  </div>;
}
