export type AngleMode = 'deg' | 'rad';
type Token = { type: 'number' | 'name' | 'operator'; value: string };

function tokenize(source: string): Token[] {
  source = source.trim();
  if (!source) throw Error('Expression vide');
  const tokens: Token[] = [];
  const re = /\\s*(?:(\\d+(?:\\.\\d*)?|\\.\\d+)([eE][+-]?\\d+)?|([a-zA-Z_][a-zA-Z_0-9]*)|(\\*\\*|[()+\\-*/%^!,]))/y;
  let pos = 0;
  while (pos < source.length) {
    re.lastIndex = pos;
    const m = re.exec(source);
    if (!m) throw Error('Caractère invalide près de : ' + source.slice(pos, pos + 12));
    pos = re.lastIndex;
    if (m[1]) tokens.push({type:'number',value:m[1] + (m[2] || '')});
    else if (m[3]) tokens.push({type:'name',value:m[3].toLowerCase()});
    else if (m[4]) tokens.push({type:'operator',value:m[4]});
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

export function derivative(source:string,x:number,step=1e-5,angleMode:AngleMode='rad'):number {
  const h=Math.max(Math.abs(step),1e-8);
  return (calculateExpression(source,{x:x+h},angleMode)-calculateExpression(source,{x:x-h},angleMode))/(2*h);
}
export function integrate(source:string,a:number,b:number,intervals=1000,angleMode:AngleMode='rad'):number {
  const n=Math.max(2,Math.min(20000,Math.floor(intervals)+(Math.floor(intervals)%2))),h=(b-a)/n;
  let sum=calculateExpression(source,{x:a},angleMode)+calculateExpression(source,{x:b},angleMode);
  for(let i=1;i<n;i++)sum+=(i%2===0?2:4)*calculateExpression(source,{x:a+i*h},angleMode);
  return sum*h/3;
}
export function solveBisection(source:string,a:number,b:number,tolerance=1e-8,angleMode:AngleMode='rad'):{root:number;iterations:number} {
  let fa=calculateExpression(source,{x:a},angleMode),fb=calculateExpression(source,{x:b},angleMode);
  if(fa===0)return{root:a,iterations:0};if(fb===0)return{root:b,iterations:0};
  if(fa*fb>0)throw Error('Les bornes doivent encadrer un changement de signe.');
  let mid=a;
  for(let i=1;i<=200;i++){mid=(a+b)/2;const fm=calculateExpression(source,{x:mid},angleMode);if(Math.abs(fm)<tolerance||Math.abs(b-a)<tolerance)return{root:mid,iterations:i};if(fa*fm<0){b=mid;fb=fm;}else{a=mid;fa=fm;}}
  return{root:mid,iterations:200};
}
export function solveNewton(source:string,initial:number,tolerance=1e-9,maxIterations=100):{root:number;iterations:number} {
  let x=initial;
  for(let i=1;i<=maxIterations;i++){const y=calculateExpression(source,{x},'rad');if(Math.abs(y)<tolerance)return{root:x,iterations:i};const slope=derivative(source,x,1e-6,'rad');if(!Number.isFinite(slope)||Math.abs(slope)<1e-14)throw Error('La dérivée est trop proche de zéro pour continuer Newton.');const next=x-y/slope;if(!Number.isFinite(next))throw Error('La méthode de Newton diverge.');if(Math.abs(next-x)<tolerance)return{root:next,iterations:i};x=next;}
  return{root:x,iterations:maxIterations};
}
export function integrateTrapezoid(source:string,a:number,b:number,intervals=1000,angleMode:AngleMode='rad'):number {
  const n=Math.max(1,Math.min(50000,Math.floor(intervals))),h=(b-a)/n;let sum=(calculateExpression(source,{x:a},angleMode)+calculateExpression(source,{x:b},angleMode))/2;
  for(let i=1;i<n;i++)sum+=calculateExpression(source,{x:a+i*h},angleMode);return sum*h;
}
export function parseMatrix(source:string):number[][] {
  const rows=source.trim().split(';').map(row=>row.split(/[ ,]+/).filter(Boolean).map(Number));
  if(!rows.length||rows.some(r=>!r.length||r.some(v=>!Number.isFinite(v))))throw Error('Matrice invalide. Exemple : 1,2;3,4');
  if(rows.some(r=>r.length!==rows[0].length))throw Error('Toutes les lignes doivent avoir le même nombre de colonnes.');
  if(rows.length>20||rows[0].length>20)throw Error('Limite locale : matrices de 20 × 20.');
  return rows;
}
export function matrixMultiply(a:number[][],b:number[][]):number[][] {
  if(a[0].length!==b.length)throw Error('Dimensions incompatibles pour le produit matriciel.');
  return a.map(row=>b[0].map((_,j)=>row.reduce((sum,v,k)=>sum+v*b[k][j],0)));
}
export function determinant(matrix:number[][]):number {
  if(matrix.length!==matrix[0].length)throw Error('Le déterminant exige une matrice carrée.');
  const a=matrix.map(r=>[...r]);let det=1;
  for(let i=0;i<a.length;i++){let pivot=i;for(let r=i+1;r<a.length;r++)if(Math.abs(a[r][i])>Math.abs(a[pivot][i]))pivot=r;
    if(Math.abs(a[pivot][i])<1e-12)return 0;if(pivot!==i){[a[i],a[pivot]]=[a[pivot],a[i]];det*=-1;}
    const p=a[i][i];det*=p;for(let r=i+1;r<a.length;r++){const factor=a[r][i]/p;for(let c=i+1;c<a.length;c++)a[r][c]-=factor*a[i][c];}}
  return det;
}
export function inverseMatrix(matrix:number[][]):number[][] {
  if(matrix.length!==matrix[0].length)throw Error('L’inverse exige une matrice carrée.');
  const n=matrix.length,a=matrix.map((r,i)=>[...r,...Array.from({length:n},(_,j)=>i===j?1:0)]);
  for(let i=0;i<n;i++){let pivot=i;for(let r=i+1;r<n;r++)if(Math.abs(a[r][i])>Math.abs(a[pivot][i]))pivot=r;
    if(Math.abs(a[pivot][i])<1e-12)throw Error('Matrice singulière : pas d’inverse.');
    [a[i],a[pivot]]=[a[pivot],a[i]];const p=a[i][i];for(let c=0;c<2*n;c++)a[i][c]/=p;
    for(let r=0;r<n;r++)if(r!==i){const f=a[r][i];for(let c=0;c<2*n;c++)a[r][c]-=f*a[i][c];}}
  return a.map(r=>r.slice(n));
}
export function describeStatistics(values:number[]) {
  if(!values.length||values.some(v=>!Number.isFinite(v)))throw Error('Entre au moins un nombre valide.');
  const sorted=[...values].sort((a,b)=>a-b),sum=values.reduce((a,b)=>a+b,0),mean=sum/values.length,variance=values.reduce((a,b)=>a+(b-mean)**2,0)/values.length;
  return{count:values.length,sum,mean,median:sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2,min:sorted[0],max:sorted[sorted.length-1],variance,standardDeviation:Math.sqrt(variance)};
}
