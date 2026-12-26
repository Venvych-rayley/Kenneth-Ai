import type { Activation, Sample } from './neural';

export type NeuralParameters = { weights: number[][]; biases: number[][] };
export type SavedNeuralModel = {
  id: string;
  format: 'kenneth-neural-model-v1';
  name: string;
  createdAt: string;
  sizes: number[];
  activation: Activation;
  dataset: 'xor' | 'and' | 'or' | 'custom';
  customSamples?: Sample[];
  epochs: number;
  parameterCount: number;
  parameters: NeuralParameters;
};

const DB_NAME = 'kenneth-ai-studio';
const STORE_NAME = 'neural-models';
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB n’est pas disponible sur cet appareil.')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Impossible d’ouvrir la mémoire locale.'));
  });
}
export async function listSavedModels(): Promise<SavedNeuralModel[]> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result as SavedNeuralModel[]).sort((a,b) => b.createdAt.localeCompare(a.createdAt)));
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
export async function saveNeuralModel(model: SavedNeuralModel): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(model);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
export async function deleteNeuralModel(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
export function validateModelFile(value: unknown): SavedNeuralModel {
  if (!value || typeof value !== 'object') throw new Error('Fichier de modèle invalide.');
  const model = value as SavedNeuralModel;
  if (model.format !== 'kenneth-neural-model-v1' || !Array.isArray(model.sizes) || !Array.isArray(model.parameters?.weights) || !Array.isArray(model.parameters?.biases)) throw new Error('Format de modèle non reconnu.');
  if (!['sigmoid','tanh','relu'].includes(model.activation) || !['xor','and','or','custom'].includes(model.dataset) || model.sizes.length < 2 || model.sizes.some(n => !Number.isInteger(n) || n < 1)) throw new Error('Architecture ou activation invalide.');
  const neurons = model.sizes.reduce((a,b)=>a+b,0);
  const count = model.sizes.slice(1).reduce((sum,size,i)=>sum+size*model.sizes[i]+size,0);
  if (neurons > 4096 || count > 1_500_000) throw new Error('Ce modèle dépasse les limites de sécurité de cette version.');
  if (model.parameters.weights.length !== model.sizes.length-1 || model.parameters.biases.length !== model.sizes.length-1) throw new Error('Paramètres incomplets.');
  for (let i=0;i<model.sizes.length-1;i++) {
    if (model.parameters.weights[i].length !== model.sizes[i]*model.sizes[i+1] || model.parameters.biases[i].length !== model.sizes[i+1]) throw new Error('Dimensions des poids invalides.');
    for (const value of model.parameters.weights[i]) if (!Number.isFinite(value)) throw new Error('Le fichier contient des valeurs non numériques.');
    for (const value of model.parameters.biases[i]) if (!Number.isFinite(value)) throw new Error('Le fichier contient des valeurs non numériques.');
  }
  if (model.dataset === 'custom') {
    if (!Array.isArray(model.customSamples) || model.customSamples.length < 1 || model.customSamples.length > 1000) throw new Error('Le modèle personnalisé ne contient pas de jeu de données valide.');
    const inputSize = model.sizes[0], outputSize = model.sizes[model.sizes.length - 1];
    for (const sample of model.customSamples) {
      if (!sample || !Array.isArray(sample.input) || !Array.isArray(sample.target) || sample.input.length !== inputSize || sample.target.length !== outputSize || ![...sample.input, ...sample.target].every(n => Number.isFinite(n) && Math.abs(n) <= 1_000_000)) throw new Error('Les exemples du modèle personnalisé sont invalides.');
    }
  }
  return model;
}
