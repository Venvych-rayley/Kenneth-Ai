export function calculateExpression(source:string):number{
 const t=source.match(/\d+(?:\.\d+)?|[()+\-*/%^]/g)??[];if(t.join('')!==source.replace(/\s+/g,''))throw Error('Expression invalide');let i=0;const p=()=>t[i],n=()=>t[i++];
 function atom():number{if(p()==='+'||p()==='-'){const op=n(),v=atom();return op==='-'?-v:v;}if(p()==='('){n();const v=expr();if(n()!==')')throw Error('Parenthèse manquante');return v;}if(!p()||!/^\d/.test(p()))throw Error('Nombre attendu');return Number(n());}
 function pow():number{let v=atom();if(p()==='^'){n();v=v**pow();}return v;}
 function term():number{let v=pow();while(['*','/','%'].includes(p())){const op=n(),r=pow();if((op==='/'||op==='%')&&r===0)throw Error('Division par zéro');v=op==='*'?v*r:op==='/'?v/r:v%r;}return v;}
 function expr():number{let v=term();while(p()==='+'||p()==='-'){const op=n(),r=term();v=op==='+'?v+r:v-r;}return v;}
 const v=expr();if(i!==t.length||!Number.isFinite(v))throw Error('Calcul invalide');return v;
}