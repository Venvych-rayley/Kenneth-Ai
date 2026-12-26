/// <reference lib="webworker" />
import { TinyNetwork, xorSamples, andSamples, orSamples, type Activation } from './neural';

type Request = { hidden: number[]; activation: Activation; dataset: 'xor' | 'and' | 'or'; epochs: number; rate: number };
type Response = { ok: true; architecture: string; parameterCount: number; epochs: number; history: number[]; predictions: number[]; parameters: ReturnType<TinyNetwork['exportParameters']> } | { ok: false; error: string };

self.onmessage = (event: MessageEvent<Request>) => {
  try {
    const { hidden, activation, dataset, epochs, rate } = event.data;
    const samples = dataset === 'and' ? andSamples : dataset === 'or' ? orSamples : xorSamples;
    const network = new TinyNetwork(2, hidden, 1, activation);
    const history = network.train(samples, epochs, rate);
    const response: Response = {
      ok: true,
      architecture: network.architecture,
      parameterCount: network.parameterCount,
      epochs: network.lastEpochs,
      history,
      predictions: samples.map(sample => network.predict(sample.input)[0]),
      parameters: network.exportParameters(),
    };
    self.postMessage(response);
  } catch (error) {
    const response: Response = { ok: false, error: error instanceof Error ? error.message : 'Erreur inconnue du réseau neuronal.' };
    self.postMessage(response);
  }
};

export {};
