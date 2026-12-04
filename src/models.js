import * as THREE from "three";
import { GLTFLoader } from
  "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";

const loader = new GLTFLoader();

export function loadModel(path, targetHeight = 1.9) {
  return new Promise((resolve, reject) => {
    loader.load(
      path,
      (gltf) => {
        const model = gltf.scene;

        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;

            if (child.material) {
              child.material.side = THREE.FrontSide;
            }
          }
        });

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);

        const height = Math.max(size.y, 0.001);
        const scale = targetHeight / height;

        model.scale.multiplyScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(model);
        model.position.y -= scaledBox.min.y;

        resolve(model);
      },
      undefined,
      (error) => {
        reject(new Error(`Could not load ${path}: ${error.message || error}`));
      }
    );
  });
}

export function makeActor(model, position, rotation = Math.PI) {
  const actor = new THREE.Group();

  model.position.set(0, 0, 0);
  actor.add(model);
  actor.position.copy(position);
  actor.rotation.y = rotation;

  return actor;
}
