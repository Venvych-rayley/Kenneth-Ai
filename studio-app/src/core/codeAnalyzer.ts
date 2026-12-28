import type { CodeLanguage } from './codeGenerator';

export type CodeAnalysis = { valid:boolean; score:number; errors:string[]; warnings:string[]; checks:string[] };

export function analyzeCode(source:string, language:CodeLanguage):CodeAnalysis {
  const errors:string[]=[];
  const warnings:string[]=[];
  const checks:string[]=[];
  if (!source.trim()) return {valid:false,score:0,errors:['Le code est vide.'],warnings:[],checks:['Présence du code : échec']};
  const stack:string[]=[];
  let quote:string|null=null, escaped=false, lineComment=false, blockComment=false;
  for (let i=0;i<source.length;i++) {
    const ch=source[i], next=source[i+1];
    if (lineComment) { if (ch==='\n') lineComment=false; continue; }
    if (blockComment) { if (ch==='*' && next==='/') { blockComment=false; i++; } continue; }
    if (quote) {
      if (escaped) { escaped=false; continue; }
      if (ch==='\\') { escaped=true; continue; }
      if (ch===quote) quote=null;
      continue;
    }
    if (language!=='python' && ch==='/' && next==='/') { lineComment=true; i++; continue; }
    if (language!=='python' && ch==='/' && next==='*') { blockComment=true; i++; continue; }
    if (language==='python' && ch==='#') { lineComment=true; continue; }
    if (ch==='"' || ch==="'" || (language==='javascript' && source.charCodeAt(i)===96)) { quote=ch; continue; }
    if (ch==='(' || ch==='[' || ch==='{') stack.push(ch);
    if (ch===')' || ch===']' || ch==='}') {
      const expected=ch===')'?'(':ch===']'?'[':'{';
      if (stack.pop()!==expected) errors.push('Délimiteurs incohérents : vérifie les parenthèses, crochets et accolades.');
    }
  }
  if (quote) errors.push('Une chaîne de caractères semble ne pas être fermée.');
  if (blockComment) warnings.push('Un commentaire de bloc semble ne pas être fermé.');
  if (stack.length) errors.push('Il manque un ou plusieurs délimiteurs fermants.');
  checks.push(errors.length===0?'Structure des délimiteurs : réussie':'Structure des délimiteurs : à corriger');
  if (language==='javascript') {
    if (!['console.log','function','const ','let ','class ','=>'].some(token=>source.includes(token))) warnings.push('Aucune instruction JavaScript courante détectée.');
    if (source.includes('eval(') || source.includes('new Function(')) warnings.push('Exécution dynamique détectée : examine soigneusement ce code avant utilisation.');
  } else if (language==='python') {
    if (!['print(','def ','class ','import ','for ','while ','if '].some(token=>source.includes(token))) warnings.push('Aucune instruction Python courante détectée.');
    if (source.includes('eval(') || source.includes('exec(')) warnings.push('Exécution dynamique détectée : examine soigneusement ce code avant utilisation.');
  } else if (language==='cpp') {
    if (!source.includes('#include') || !source.includes('main(')) warnings.push('Vérifie les inclusions et la fonction main du programme C++.');
    if (source.includes('system(') || source.includes('popen(')) warnings.push('Appel système détecté : vérifie son origine et ses effets.');
  } else {
    if (!source.includes('class ') || !source.includes('static void main(')) warnings.push('Vérifie la classe et le point d’entrée public static void main.');
    if (source.includes('Runtime.getRuntime(') || source.includes('ProcessBuilder')) warnings.push('Lancement de processus détecté : vérifie les commandes exécutées.');
  }
  checks.push('Motifs de base du langage : examinés');
  if (source.includes('TODO') || source.includes('FIXME') || source.includes('REPLACE_ME')) warnings.push('Le code contient un marqueur de travail à compléter.');
  const score=Math.max(0,100-errors.length*35-warnings.length*8);
  return {valid:errors.length===0,score,errors,warnings,checks};
}
