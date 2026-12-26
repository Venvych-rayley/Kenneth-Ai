/// <reference lib="webworker" />
import { TinyNetwork, xorSamples, andSamples, orSamples, type Activation } from './neural';

type Request = { hidden: number[]; activation: Activation; dataset: 'xor' | 'and' | 'or' | 'custom'; customSamples?: { input: number[]; target: number[] }[]; epochs: number; rate: number };
type Response = { ok: true; architecture: string; parameterCount: number; epochs: number; history: number[]; predictions: number[][]; parameters: ReturnType<TinyNetwork['exportParameters']> } | { ok: false; error: string };

self.onmessage = (event: MessageEvent<Request>) => {
  try {
    const { hidden, activation, dataset, customSamples, epochs, rate } = event.data;
    const samples = dataset === 'custom' ? customSamples : dataset === 'and' ? andSamples : dataset === 'or' ? orSamples : xorSamples;
    if (!samples || !samples.length || samples.length > 1000) throw Error('Le jeu personnalisé doit contenir entre 1 et 1 000 exemples.');
    const inputSize = samples[0].input.length, outputSize = samples[0].target.length;
    if (inputSize < 1 || inputSize > 256 || outputSize < 1 || outputSize > 256) throw Error('Chaque exemple doit contenir entre 1 et 256 entrées et sorties.');
    for (const sample of samples) {
      if (sample.input.length !== inputSize || sample.target.length !== outputSize) throw Error('Tous les exemples doivent avoir les mêmes dimensions.');
      if (![...sample.input, ...sample.target].every(value => Number.isFinite(value) && Math.abs(value) <= 1_000_000)) throw Error('Les données doivent être numériques et comprises entre -1 000 000 et 1 000 000.');
    }
    const network = new TinyNetwork(inputSize, hidden, outputSize, activation);
    const history = network.train(samples, epochs, rate);
    const response: Response = {
      ok: true,
      architecture: network.architecture,
      parameterCount: network.parameterCount,
      epochs: network.lastEpochs,
      history,
      predictions: samples.map(sample => network.predict(sample.input)),
      parameters: network.exportParameters(),
    };
    self.postMessage(response);
  } catch (error) {
    const response: Response = { ok: false, error: error instanceof Error ? error.message : 'Erreur inconnue du réseau neuronal.' };
    self.postMessage(response);
  }
};

export {};
