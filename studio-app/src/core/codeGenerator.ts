export type CodeLanguage = 'javascript' | 'python' | 'cpp' | 'java';
export type GeneratedProgram = { supported:boolean; language:CodeLanguage; code:string; explanation:string; task:string };

function detectLanguage(text:string):CodeLanguage {
  if (/\bpython\b/i.test(text)) return 'python';
  if (/\bc\+\+\b|\bcpp\b/i.test(text)) return 'cpp';
  if (/\bjava\b/i.test(text)) return 'java';
  return 'javascript';
}

export function generateProgram(prompt:string):GeneratedProgram {
  const text=prompt.trim();
  const lower=text.toLocaleLowerCase();
  const language=detectLanguage(text);
  const hello=/(bonjour|hello|salut|affiche|print|écris|ecris|display).*(monde|world|message)|hello.?world/.test(lower);
  const arraySum=/(somme|additionne|sum).*(tableau|liste|array|nombres)/.test(lower);
  const calculator=/(calculatrice|calculator)/.test(lower);
  const fn=/(fonction|function)/.test(lower);
  const programs:Record<string,Record<CodeLanguage,string>> = {
    hello: {
      javascript:'console.log("Hello, world!");',
      python:'print("Hello, world!")',
      cpp:'#include <iostream>\nint main() { std::cout << "Hello, world!" << std::endl; }',
      java:'public class Main { public static void main(String[] args) { System.out.println("Hello, world!"); } }'
    },
    sum: {
      javascript:'const numbers = [3, 5, 7, 9];\nconst total = numbers.reduce((a, b) => a + b, 0);\nconsole.log(total);',
      python:'numbers = [3, 5, 7, 9]\nprint(sum(numbers))',
      cpp:'#include <iostream>\nint main() { int n[] = {3,5,7,9}; int s=0; for(int x:n) s+=x; std::cout << s; }',
      java:'public class Main { public static void main(String[] args) { int[] n={3,5,7,9}; int s=0; for(int x:n) s+=x; System.out.println(s); } }'
    },
    calculator: {
      javascript:'function calculate(a, op, b) {\n  if (op === "+") return a + b;\n  if (op === "-") return a - b;\n  if (op === "*") return a * b;\n  if (op === "/" && b !== 0) return a / b;\n  throw new Error("Invalid operation");\n}\nconsole.log(calculate(12, "*", 4));',
      python:'def calculate(a, op, b):\n    if op == "+": return a + b\n    if op == "-": return a - b\n    if op == "*": return a * b\n    if op == "/" and b != 0: return a / b\n    raise ValueError("Invalid operation")\nprint(calculate(12, "*", 4))',
      cpp:'#include <iostream>\nint main() { double a=12,b=4; char op=\'*\'; double r=(op==\'+\')?a+b:(op==\'-\')?a-b:(op==\'*\')?a*b:a/b; std::cout << r; }',
      java:'public class Main { static double calculate(double a, char op, double b) { switch(op) { case \'+\': return a+b; case \'-\': return a-b; case \'*\': return a*b; case \'/\': if(b!=0) return a/b; default: throw new IllegalArgumentException(); } } public static void main(String[] args) { System.out.println(calculate(12, \'*\', 4)); } }'
    },
    function: {
      javascript:'function greet(name) {\n  return "Hello, " + name + "!";\n}\nconsole.log(greet("Kenneth"));',
      python:'def greet(name):\n    return "Hello, " + name + "!"\nprint(greet("Kenneth"))',
      cpp:'#include <iostream>\n#include <string>\nstd::string greet(std::string name) { return "Hello, " + name + "!"; }\nint main() { std::cout << greet("Kenneth"); }',
      java:'public class Main { static String greet(String name) { return "Hello, " + name + "!"; } public static void main(String[] args) { System.out.println(greet("Kenneth")); } }'
    }
  };
  const key=hello?'hello':arraySum?'sum':calculator?'calculator':fn?'function':'';
  if (!key) return {supported:false,language,code:'',explanation:'Modèles disponibles : affichage d’un message, calculatrice, somme d’un tableau et fonction simple.',task:'Demande non reconnue'};
  const explanations:Record<string,string>={hello:'Affiche un message dans la console.',sum:'Additionne les éléments d’un tableau d’exemple.',calculator:'Effectue les quatre opérations de base et protège la division par zéro.',function:'Déclare une fonction simple et montre comment l’appeler.'};
  return {supported:true,language,code:programs[key][language],explanation:explanations[key],task:key};
}
