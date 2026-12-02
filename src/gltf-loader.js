/**
 * Gemeinsamer GLTFLoader mit lokalen Draco- und KTX2/Basis-Decodern (ohne CDN-Zugriff).
 */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const DRACO_PATH = new URL('../vendor/three/examples/jsm/libs/draco/gltf/', import.meta.url).href;
const BASIS_PATH = new URL('../vendor/three/examples/jsm/libs/basis/', import.meta.url).href;

let sharedDraco = null;
let sharedKtx2 = null;
let sharedLoader = null;
let hasRendererSupport = false;
const ktx2Cache = new WeakSet();

const EMPTY_KTX2_CONFIG = {
  astcSupported: false,
  astcHDRSupported: false,
  etc1Supported: false,
  etc2Supported: false,
  dxtSupported: false,
  bptcSupported: false,
  pvrtcSupported: false,
};

/**
 * Liefert eine gemeinsam genutzte GLTFLoader-Instanz inkl. Draco- und KTX2-Unterstützung.
 * Wenn `renderer` übergeben wird, werden die GPU-Texturformate automatisch erkannt.
 */
export function getSharedGLTFLoader(renderer = null) {
  if (!sharedDraco) {
    sharedDraco = new DRACOLoader();
    sharedDraco.setDecoderPath(DRACO_PATH);
  }
  if (!sharedKtx2) {
    sharedKtx2 = new KTX2Loader();
    sharedKtx2.setTranscoderPath(BASIS_PATH);
  }
  if (renderer && !ktx2Cache.has(renderer)) {
    sharedKtx2.detectSupport(renderer);
    ktx2Cache.add(renderer);
    hasRendererSupport = true;
  } else if (!hasRendererSupport && !sharedKtx2.workerConfig) {
    sharedKtx2.workerConfig = { ...EMPTY_KTX2_CONFIG };
  }
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    sharedLoader.setDRACOLoader(sharedDraco);
    sharedLoader.setKTX2Loader(sharedKtx2);
  }
  return sharedLoader;
}
