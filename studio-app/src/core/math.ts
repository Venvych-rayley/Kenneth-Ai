export type AngleMode = 'deg' | 'rad';
type Token = { type: 'number' | 'name' | 'operator'; value: string };
function tokenize(source: string): Token[] {
 source = source.trim(); if (!source) throw Error('Expression vide');\n const tokens: Token[] = [];
 const re = /\s*(?:(\d+(?:\.\d*)?|\.\d+)([eE][+-]?\d+)?|([a-zA-Z_][a-zA-Z_0-9]*)|(\*\*|[()+\-*/%^!,]))/y;
 let pos = 0;
 while (pos < source.length) {
  re.lastIndex = pos; const m = re.exec(source);
  if (!m) throw Error('Caractère invalide près de : ' + source.slice(pos, pos + 12));
  pos = re.lastIndex;
  if (m[1]) tokens.push({type:'number', value:m[1] + (m[2] || '')});
  else if (m[3]) tokens.push({type:'name', value:m[3].toLowerCase()});
  else if (m[4]) tokens.push({type:'operator', value:m[4]});
 }
 return tokens;
}
const funcs: Record<string, (...a:number[])=>number> = {
 sin:Math.sin, cos:Math.cos, tan:Math.tan, asin:Math.asin, acos:Math.acos, atan:Math.atan,
 sqrt:Math.sqrt, cbrt:Math.cbrt, abs:Math.abs, exp:Math.exp, ln:Math.log, log:Math.log10,
 log2:Math.log2, floor:Math.floor, ceil:Math.ceil, round:Math.round, trunc:Math.trunc,
 sinh:Math.sinh, cosh:Math.cosh, tanh:Math.tanh, asinh:Math.asinh, acosh:Math.acosh, atanh:Math.atanh,
 min:Math.min, max:Math.max, pow:Math.pow, hypot:Math.hypot
};
export function calculateExpression(source:string, variables:Record<string,number>={}, angleMode:AngleMode='deg'):number {
 const ts=tokenize(source); let i=0; const peek=()=>ts[i]?.value; const take=()=>ts[i++];
 const toRad=(v:number)=>angleMode==='deg'?v*Math.PI/180:v;
 const fromRad=(v:number)=>angleMode==='deg'?v*180/Math.PI:v;
 function expression():number { let v=term(); while(peek()==='+'||peek()==='-'){const op=take()?.value;const r=term();v=op==='+'?v+r:v-r;}return v; }
 function primary():number {
  const t=take(); if(!t)throw Error('Expression incomplète');
  if(t.value==='('){const v=expression();if(take()?.value!==')')throw Error('Parenthèse fermante manquante');return v;}
  if(t.type==='number')return Number(t.value);
  if(t.type==='name'){
   if(peek()==='('){take();const args:number[]=[];if(peek()!==')'){args.push(expression());while(peek()===','){take();args.push(expression());}}if(take()?.value!==')')throw Error('Parenthèse manquante après la fonction');const fn=funcs[t.value];if(!fn)throw Error('Fonction inconnue : '+t.value);if(['sin','cos','tan'].includes(t.value))args[0]=toRad(args[0]);const result=fn(...args);return ['asin','acos','atan'].includes(t.value)?fromRad(result):result;}
   if(t.value==='pi')return Math.PI;if(t.value==='e')return Math.E;if(t.value==='tau')return Math.PI*2;
   if(t.value==='ans'&&Number.isFinite(variables.ans))return variables.ans;
   if(Object.prototype.hasOwnProperty.call(variables,t.value))return variables[t.value];
   throw Error('Variable ou constante inconnue : '+t.value);
  }
  throw Error('Valeur attendue');
 }
 function postfix():number {let v=primary();while(peek()==='!'){take();if(v<0||!Number.isInteger(v)||v>170)throw Error('Factorielle : entier requis entre 0 et 170');let r=1;for(let k=2;k<=v;k++)r*=k;v=r;}return v;}
 function unary():number {if(peek()==='+'){take();return unary();}if(peek()==='-'){take();return -unary();}return power();}
 function power():number {const a=postfix();if(peek()==='^'||peek()==='**'){take();return a**unary();}return a;}
 function startsPrimary(){const t=ts[i];return !!t&&(t.type==='number'||t.type==='name'||t.value==='(');}
 function term():number {let v=unary();while(peek()==='*'||peek()==='/'||peek()==='%'||startsPrimary()){let op=peek();if(op==='*'||op==='/'||op==='%')take();else op='*';const r=unary();if((op==='/'||op==='%')&&r===0)throw Error('Division par zéro');v=op==='*'?v*r:op==='/'?v/r:v%r;}return v;}
 const result=expression();if(i!==ts.length)throw Error('Élément inattendu : '+peek());if(!Number.isFinite(result))throw Error('Résultat non fini : vérifie le domaine de la fonction');return result;
}
export function derivative(source:string,x:number,step=1e-5,angleMode:AngleMode='rad'):number {const h=Math.max(Math.abs(step),1e-8);return (calculateExpression(source,{x:x+h},angleMode)-calculateExpression(source,{x:x-h},angleMode))/(2*h);}
export function integrate(source:string,a:number,b:number,intervals=1000,angleMode:AngleMode='rad'):number {
 const n=Math.max(2,Math.min(20000,Math.floor(intervals)+(Math.floor(intervals)%2)));const h=(b-a)/n;let sum=calculateExpression(source,{x:a},angleMode)+calculateExpression(source,{x:b},angleMode);
 for(let i=1;i<n;i++)sum+=(i%2===0?2:4)*calculateExpression(source,{x:a+i*h},angleMode);return sum*h/3;
}
export function solveBisection(source:string,a:number,b:number,tolerance=1e-8,angleMode:AngleMode='rad'):{root:number;iterations:number} {
 let fa=calculateExpression(source,{x:a},angleMode),fb=calculateExpression(source,{x:b},angleMode);if(fa===0)return{root:a,iterations:0};if(fb===0)return{root:b,iterations:0};if(fa*fb>0)throw Error('Les bornes doivent encadrer un changement de signe.');
 let mid=a;for(let i=1;i<=200;i++){mid=(a+b)/2;const fm=calculateExpression(source,{x:mid},angleMode);if(Math.abs(fm)<tolerance||Math.abs(b-a)<tolerance)return{root:mid,iterations:i};if(fa*fm<0){b=mid;fb=fm;}else{a=mid;fa=fm;}}return{root:mid,iterations:200};
}
export function describeStatistics(values:number[]) {
 if(!values.length||values.some(v=>!Number.isFinite(v)))throw Error('Entre au moins un nombre valide.');const sorted=[...values].sort((a,b)=>a-b),sum=values.reduce((a,b)=>a+b,0),mean=sum/values.length,variance=values.reduce((a,b)=>a+(b-mean)**2,0)/values.length;
 return{count:values.length,sum,mean,median:sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2,min:sorted[0],max:sorted[sorted.length-1],variance,standardDeviation:Math.sqrt(variance)};
}
