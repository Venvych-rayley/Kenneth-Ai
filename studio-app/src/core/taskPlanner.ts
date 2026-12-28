export type TaskIntent = 'statistics' | 'calculation' | 'code-request' | 'unknown';
export type PlannedStep = { id:number; intent:TaskIntent; instruction:string; engine:string; status:'ready'|'unsupported' };
export type TaskPlan = { original:string; steps:PlannedStep[]; summary:string };

function classify(instruction:string):TaskIntent {
  const text=instruction.toLocaleLowerCase();
  if (/(moyenne|médiane|median|average|statistiques|écart.type|standard deviation)/.test(text)) return 'statistics';
  if (/(code|programme|program|fonction|script|javascript|python|c\+\+|java)/.test(text) && !/calcule|calculer|combien font|compute|calculate/.test(text)) return 'code-request';
  if (/[0-9]/.test(text) && /(calcule|calculer|combien font|résous|resous|evaluate|calculate|what is|compute|^[0-9(])/.test(text)) return 'calculation';
  return 'unknown';
}

export function createTaskPlan(input:string):TaskPlan {
  const original=input.trim();
  if (!original) throw new Error('Écris une demande avant de lancer le planificateur.');
  const parts=original
    .split(/\s*(?:;|\bpuis\b|\bensuite\b|\bet après\b|\bafter that\b|\bthen\b)\s*/i)
    .map(part=>part.trim())
    .filter(Boolean);
  if (parts.length>5) throw new Error('La première version accepte jusqu’à 5 étapes par demande.');
  const steps=parts.map((instruction,index)=>{
    const intent=classify(instruction);
    return {
      id:index+1,
      intent,
      instruction,
      engine:intent==='calculation'?'Math Engine':intent==='statistics'?'Statistics Engine':intent==='code-request'?'Code Generator':'No matching engine',
      status:intent==='calculation'||intent==='statistics'||intent==='code-request'?'ready' as const:'unsupported' as const
    };
  });
  const supported=steps.filter(step=>step.status==='ready').length;
  return {original,steps,summary:`${steps.length} étape(s) détectée(s), dont ${supported} prise(s) en charge par les moteurs actuels.`};
}
