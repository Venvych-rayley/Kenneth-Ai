export type Sample = { input: number[]; target: number[] };
export type Activation = 'sigmoid' | 'tanh' | 'relu';
export type NeuralParameters = { weights: number[][]; biases: number[][] };

export const MAX_NEURONS = 4096;
export const MAX_PARAMETERS = 1_500_000;
const MAX_TRAINING_OPERATIONS = 12_000_000;
const randomWeight = () => (Math.random() * 2 - 1) * 0.7;

function activate(x: number, kind: Activation): number {
  if (kind === 'relu') return Math.max(0, x);
  if (kind === 'tanh') return Math.tanh(x);
  return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))));
}
function derivativeFromOutput(y: number, kind: Activation): number {
  if (kind === 'relu') return y > 0 ? 1 : 0;
  if (kind === 'tanh') return 1 - y * y;
  return y * (1 - y);
}

/** Dense multilayer perceptron. Allocation is refused before it can exhaust a mobile browser. */
export class TinyNetwork {
  private weights: Float32Array[];
  private biases: Float32Array[];
  readonly sizes: number[];
  readonly parameterCount: number;
  lastEpochs = 0;

  constructor(readonly inputSize: number, hiddenSizes: number[], readonly outputSize: number, readonly activation: Activation = 'sigmoid') {
    this.sizes = [inputSize, ...hiddenSizes, outputSize];
    if (this.sizes.some(n => !Number.isInteger(n) || n < 1)) throw Error('Chaque couche doit contenir au moins un neurone.');
    const neurons = this.sizes.reduce((a, b) => a + b, 0);
    if (neurons > MAX_NEURONS) throw Error('Limite de sécurité : 4 096 neurones au total sur cette version locale.');
    const parameters = this.sizes.slice(1).reduce((sum, size, i) => sum + size * this.sizes[i] + size, 0);
    if (parameters > MAX_PARAMETERS) throw Error('Réseau trop volumineux pour la mémoire locale : limite de 1 500 000 paramètres entraînables. Réduis la largeur ou le nombre de couches.');
    this.parameterCount = parameters;
    this.weights = this.sizes.slice(1).map((size, l) => {
      const layer = new Float32Array(size * this.sizes[l]);
      for (let i = 0; i < layer.length; i++) layer[i] = randomWeight();
      return layer;
    });
    this.biases = this.sizes.slice(1).map(size => {
      const layer = new Float32Array(size);
      for (let i = 0; i < size; i++) layer[i] = randomWeight();
      return layer;
    });
  }

  private forward(input: number[]): number[][] {
    if (input.length !== this.inputSize) throw Error('Le nombre de valeurs d’entrée ne correspond pas au réseau.');
    const activations: number[][] = [input];
    for (let l = 0; l < this.weights.length; l++) {
      const prev = activations[l], width = this.sizes[l + 1], fanIn = this.sizes[l], weights = this.weights[l], bias = this.biases[l];
      const current = new Array<number>(width);
      for (let j = 0; j < width; j++) {
        let sum = bias[j], offset = j * fanIn;
        for (let k = 0; k < fanIn; k++) sum += weights[offset + k] * prev[k];
        current[j] = activate(sum, this.activation);
      }
      activations.push(current);
    }
    return activations;
  }

  predict(input: number[]): number[] { return this.forward(input).at(-1)!; }

  train(data: Sample[], epochs = 2000, rate = 0.25, shuffle = true): number[] {
    if (!data.length) throw Error('Le jeu de données est vide.');
    if (data.some(s => s.input.length !== this.inputSize || s.target.length !== this.outputSize)) throw Error('Les dimensions des données ne correspondent pas.');
    const history: number[] = [], order = data.map((_, i) => i);
    const requested = Math.max(1, Math.min(10000, Math.floor(epochs)));
    const estimatedWork = Math.max(1, this.parameterCount * data.length * 2);
    const loops = Math.max(1, Math.min(requested, Math.floor(MAX_TRAINING_OPERATIONS / estimatedWork)));
    this.lastEpochs = loops;
    for (let epoch = 0; epoch < loops; epoch++) {
      if (shuffle) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      let loss = 0;
      for (const index of order) {
        const sample = data[index], acts = this.forward(sample.input), last = acts.length - 1;
        const deltas: number[][] = Array(last);
        const output = acts[last];
        for (let j = 0; j < output.length; j++) loss += (output[j] - sample.target[j]) ** 2 / output.length;
        deltas[last - 1] = output.map((v, j) => 2 * (v - sample.target[j]) * derivativeFromOutput(v, this.activation) / output.length);
        for (let l = last - 2; l >= 0; l--) {
          const width = this.sizes[l + 1], nextWidth = this.sizes[l + 2], nextWeights = this.weights[l + 1];
          deltas[l] = new Array<number>(width);
          for (let j = 0; j < width; j++) {
            let sum = 0;
            for (let k = 0; k < nextWidth; k++) sum += deltas[l + 1][k] * nextWeights[k * width + j];
            deltas[l][j] = derivativeFromOutput(acts[l + 1][j], this.activation) * sum;
          }
        }
        for (let l = 0; l < this.weights.length; l++) {
          const width = this.sizes[l + 1], fanIn = this.sizes[l], weights = this.weights[l], bias = this.biases[l];
          for (let j = 0; j < width; j++) {
            const offset = j * fanIn, delta = deltas[l][j];
            for (let k = 0; k < fanIn; k++) weights[offset + k] -= rate * delta * acts[l][k];
            bias[j] -= rate * delta;
          }
        }
      }
      if (epoch % Math.max(1, Math.floor(loops / 100)) === 0 || epoch === loops - 1) history.push(loss / data.length);
    }
    return history;
  }

  exportParameters(): NeuralParameters {
    return { weights: this.weights.map(layer => Array.from(layer)), biases: this.biases.map(layer => Array.from(layer)) };
  }

  importParameters(parameters: NeuralParameters): void {
    if (parameters.weights.length !== this.weights.length || parameters.biases.length !== this.biases.length) throw Error('Le modèle sauvegardé ne correspond pas à cette architecture.');
    for (let i = 0; i < this.weights.length; i++) {
      if (parameters.weights[i].length !== this.weights[i].length || parameters.biases[i].length !== this.biases[i].length) throw Error('Dimensions des paramètres invalides.');
      if (![...parameters.weights[i], ...parameters.biases[i]].every(Number.isFinite)) throw Error('Le modèle contient des paramètres non numériques.');
      this.weights[i].set(parameters.weights[i]);
      this.biases[i].set(parameters.biases[i]);
    }
  }

  get architecture(): string { return this.sizes.join(' → '); }
}

export const xorSamples: Sample[] = [{input:[0,0],target:[0]},{input:[0,1],target:[1]},{input:[1,0],target:[1]},{input:[1,1],target:[0]}];
export const andSamples: Sample[] = [{input:[0,0],target:[0]},{input:[0,1],target:[0]},{input:[1,0],target:[0]},{input:[1,1],target:[1]}];
export const orSamples: Sample[] = [{input:[0,0],target:[0]},{input:[0,1],target:[1]},{input:[1,0],target:[1]},{input:[1,1],target:[1]}];
