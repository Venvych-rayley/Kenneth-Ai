export type Sample={input:number[];target:number[]};
export type Activation='sigmoid'|'tanh'|'relu';
const randomWeight=()=>((Math.random()*2)-1)*0.7;
function activate(x:number,kind:Activation){if(kind==='relu')return Math.max(0,x);if(kind==='tanh')return Math.tanh(x);return 1/(1+Math.exp(-Math.max(-30,Math.min(30,x))));}
function derivativeFromOutput(y:number,kind:Activation){if(kind==='relu')return y>0?1:0;if(kind==='tanh')return 1-y*y;return y*(1-y);}
export class TinyNetwork{
 private weights:number[][][];private biases:number[][];readonly sizes:number[];lastEpochs=0;
 constructor(readonly inputSize:number,hiddenSizes:number[],readonly outputSize:number,readonly activation:Activation='sigmoid'){
  this.sizes=[inputSize,...hiddenSizes,outputSize];
  if(this.sizes.some(n=>!Number.isInteger(n)||n<1)||this.sizes.reduce((a,b)=>a+b,0)>512)throw Error('Architecture invalide : maximum 512 neurones au total.');
  this.weights=this.sizes.slice(1).map((size,l)=>Array.from({length:size},()=>Array.from({length:this.sizes[l]},randomWeight)));
  this.biases=this.sizes.slice(1).map(size=>Array.from({length:size},randomWeight));
 }
 private forward(input:number[]){if(input.length!==this.inputSize)throw Error('Le nombre de valeurs d’entrée ne correspond pas au réseau.');const activations=[input];for(let l=0;l<this.weights.length;l++){const prev=activations[l];activations.push(this.weights[l].map((row,j)=>activate(row.reduce((s,w,k)=>s+w*prev[k],this.biases[l][j]),this.activation)));}return activations;}
 predict(input:number[]){return this.forward(input).at(-1)!;}
 get parameterCount(){return this.weights.reduce((sum,layer)=>sum+layer.reduce((n,row)=>n+row.length,0),0)+this.biases.reduce((sum,layer)=>sum+layer.length,0);}\n train(data:Sample[],epochs=2000,rate=.25,shuffle=true){
  if(!data.length)throw Error('Le jeu de données est vide.');if(data.some(s=>s.input.length!==this.inputSize||s.target.length!==this.outputSize))throw Error('Les dimensions des données ne correspondent pas au réseau.');
  const history:number[]=[];const order=data.map((_,i)=>i);const requested=Math.max(1,Math.min(10000,Math.floor(epochs)));const estimatedWork=this.parameterCount*data.length*2;const loops=Math.max(1,Math.min(requested,Math.floor(12000000/Math.max(1,estimatedWork))));this.lastEpochs=loops;
  for(let epoch=0;epoch<loops;epoch++){
   if(shuffle)for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
   let loss=0;
   for(const index of order){const sample=data[index],acts=this.forward(sample.input),last=acts.length-1;const deltas:Array<number[]>=Array(last);
    const output=acts[last];loss+=output.reduce((s,v,j)=>s+(v-sample.target[j])**2,0)/output.length;
    deltas[last-1]=output.map((v,j)=>2*(v-sample.target[j])*derivativeFromOutput(v,this.activation)/output.length);
    for(let l=last-2;l>=0;l--){deltas[l]=acts[l+1].map((v,j)=>derivativeFromOutput(v,this.activation)*deltas[l+1].reduce((s,d,k)=>s+d*this.weights[l+1][k][j],0));}
    for(let l=0;l<this.weights.length;l++){for(let j=0;j<this.weights[l].length;j++){for(let k=0;k<this.weights[l][j].length;k++)this.weights[l][j][k]-=rate*deltas[l][j]*acts[l][k];this.biases[l][j]-=rate*deltas[l][j];}}
   }
   if(epoch%Math.max(1,Math.floor(loops/100))===0||epoch===loops-1)history.push(loss/data.length);
  }
  return history;
 }
 get architecture(){return this.sizes.join(' → ');}
}
export const xorSamples:Sample[]=[{input:[0,0],target:[0]},{input:[0,1],target:[1]},{input:[1,0],target:[1]},{input:[1,1],target:[0]}];
export const andSamples:Sample[]=[{input:[0,0],target:[0]},{input:[0,1],target:[0]},{input:[1,0],target:[0]},{input:[1,1],target:[1]}];
export const orSamples:Sample[]=[{input:[0,0],target:[0]},{input:[0,1],target:[1]},{input:[1,0],target:[1]},{input:[1,1],target:[1]}];
