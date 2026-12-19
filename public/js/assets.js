// Carrega os assets CC0 (esqueleto animado do soldado) antes de entrar no jogo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { prepareTemplate } from './rig.js';
import { medePassos } from './passada.js';

export const A = { soldier: null, ok: false };

export async function loadAssets(onProgress = () => {}) {
  const loader = new GLTFLoader(), url = '/assets/modelos/soldado.glb';
  const g = await loader.loadAsync(url).catch(() => loader.loadAsync(url));   // a segunda tentativa cobre um engasgo da rede local
  A.soldier = prepareTemplate(g); medePassos(A.soldier);
  A.ok = true; onProgress(1);
  return A;
}
