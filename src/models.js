import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();

export async function loadModel(path, scale = 1) {
  const gltf = await loader.loadAsync(path);
  const model = gltf.scene;

  model.scale.setScalar(scale);

  model.traverse(object => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  const mixer = new THREE.AnimationMixer(model);
  const clips = {};

  for (const clip of gltf.animations) {
    clips[clip.name.toLowerCase()] = mixer.clipAction(clip);
  }

  return { model, mixer, clips };
}

export function playAnimation(entity, searchTerms, fallback = 0) {
  const keys = Object.keys(entity.clips);
  const match = keys.find(key =>
    searchTerms.some(term => key.includes(term))
  );

  const action = match
    ? entity.clips[match]
    : Object.values(entity.clips)[fallback];

  if (!action) return;

  Object.values(entity.clips).forEach(clip => clip.fadeOut(0.2));
  action.reset().fadeIn(0.2).play();
}
