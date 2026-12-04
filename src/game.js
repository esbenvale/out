
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";

const loading = document.querySelector("#loading");
const menu = document.querySelector("#menu");
const game = document.querySelector("#game");
const errorBox = document.querySelector("#error");
const message = document.querySelector("#message");

let scene, camera, renderer, clock;
let flashlight, flashlightOn = true;
let started = false;
let yaw = 0, pitch = 0;
let moveX = 0, moveY = 0;
let keys = {};
let door, card;
let hasCard = false;

const loader = new GLTFLoader();

function showError(error) {
  errorBox.textContent = "GAME ERROR: " + error.message;
  errorBox.classList.remove("hidden");
  console.error(error);
}

function makeMaterial(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addBox(x, y, z, sx, sy, sz, material) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    material
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function buildFallbackWard() {
  const wall = makeMaterial(0x68716c);
  const floor = makeMaterial(0x343b38);
  const ceiling = makeMaterial(0x424946);
  const dark = makeMaterial(0x171e1b);

  addBox(0, -0.15, 0, 8, 0.3, 34, floor);
  addBox(0, 3.2, 0, 8, 0.25, 34, ceiling);
  addBox(-4, 1.5, 0, 0.25, 3, 34, wall);
  addBox(4, 1.5, 0, 0.25, 3, 34, wall);
  addBox(0, 1.5, -17, 8, 3, 0.25, wall);

  // Repeating corridor panels and ceiling lights.
  for (let z = -13; z <= 13; z += 4) {
    addBox(-3.86, 1.55, z, 0.08, 2.5, 2.4, dark);
    addBox(3.86, 1.55, z, 0.08, 2.5, 2.4, dark);

    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.06, 0.5),
      new THREE.MeshBasicMaterial({ color: 0x9ca99d })
    );
    lamp.position.set(0, 3.02, z);
    scene.add(lamp);
  }

  // Ward equipment silhouettes.
  for (const z of [-8, -2, 5, 10]) {
    addBox(-2.8, 0.65, z, 1.5, 0.2, 2.4, makeMaterial(0x9a9b90));
    addBox(-2.8, 1.05, z, 1.3, 0.65, 1.8, makeMaterial(0x69716d));
  }

  // Exit door at the far end.
  door = addBox(0, 1.35, 15.5, 2.2, 2.7, 0.2, makeMaterial(0x202a26));
  door.userData.isDoor = true;

  // Keycard on a small table.
  addBox(2.5, 0.6, -8, 1.2, 0.15, 1.1, makeMaterial(0x454d49));
  card = addBox(2.5, 0.72, -8, 0.35, 0.025, 0.2, makeMaterial(0x9cbba5));
  card.userData.isCard = true;
}

function addLighting() {
  scene.add(new THREE.HemisphereLight(0x9aa9a2, 0x101614, 0.55));

  const ambient = new THREE.AmbientLight(0x718078, 0.22);
  scene.add(ambient);

  flashlight = new THREE.SpotLight(0xe0eadf, 35, 24, Math.PI / 7, 0.45, 1.2);
  flashlight.position.set(0, 1.6, 0);
  flashlight.target.position.set(0, 1.4, -1);
  camera.add(flashlight);
  camera.add(flashlight.target);
}

function setup() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111815);
  scene.fog = new THREE.FogExp2(0x111815, 0.035);

  camera = new THREE.PerspectiveCamera(
    75, window.innerWidth / window.innerHeight, 0.1, 100
  );
  camera.position.set(0, 1.65, 12);
  camera.rotation.order = "YXZ";

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  game.appendChild(renderer.domElement);

  clock = new THREE.Clock();
  buildFallbackWard();
  addLighting();

  scene.add(camera);
  window.addEventListener("resize", resize);
  animate();
}

function resize() {
  if (!camera || !renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

function animate() {
  requestAnimationFrame(animate);
  if (!started) return;

  const dt = Math.min(clock.getDelta(), 0.05);
  const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(
    new THREE.Vector3(0, 1, 0), yaw
  );
  const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(
    new THREE.Vector3(0, 1, 0), yaw
  );

  const speed = 3.0;
  camera.position.addScaledVector(forward, -moveY * speed * dt);
  camera.position.addScaledVector(right, moveX * speed * dt);

  if (keys["w"] || keys["arrowup"]) camera.position.addScaledVector(forward, speed * dt);
  if (keys["s"] || keys["arrowdown"]) camera.position.addScaledVector(forward, -speed * dt);
  if (keys["a"] || keys["arrowleft"]) camera.position.addScaledVector(right, -speed * dt);
  if (keys["d"] || keys["arrowright"]) camera.position.addScaledVector(right, speed * dt);

  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -3.45, 3.45);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -15.8, 14.5);
  camera.position.y = 1.65;

  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  flashlight.position.copy(camera.position);
  flashlight.target.position.copy(camera.position).add(forward);

  renderer.render(scene, camera);

  checkInteraction();
}

function checkInteraction() {
  const nearCard = card && camera.position.distanceTo(card.position) < 2;
  const nearDoor = door && camera.position.distanceTo(door.position) < 2.5;

  const interact = document.querySelector("#interact");
  interact.classList.toggle("hidden", !(nearCard || nearDoor));

  if (nearCard && !hasCard) {
    interact.textContent = "TAP TO COLLECT ACCESS CARD";
  } else if (nearDoor) {
    interact.textContent = hasCard ? "TAP TO OPEN EXIT" : "ACCESS CARD REQUIRED";
  }
}

function interact() {
  if (card && !hasCard && camera.position.distanceTo(card.position) < 2) {
    hasCard = true;
    scene.remove(card);
    card = null;
    message.textContent = "ACCESS CARD ACQUIRED";
    document.querySelector("#objective").textContent = "OBJECTIVE: REACH THE EXIT";
    return;
  }

  if (door && camera.position.distanceTo(door.position) < 2.5) {
    if (!hasCard) {
      message.textContent = "ACCESS DENIED";
      return;
    }
    message.textContent = "EXIT UNLOCKED — CHAPTER COMPLETE";
    door.material.color.set(0x627f6b);
  }
}

function setupControls() {
  window.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === "e" || e.key === " ") interact();
  });

  window.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
  });

  const stick = document.querySelector("#stick");
  const knob = document.querySelector("#stick-knob");
  let stickPointer = null;

  stick.addEventListener("pointerdown", e => {
    stickPointer = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    updateStick(e);
  });

  stick.addEventListener("pointermove", e => {
    if (e.pointerId === stickPointer) updateStick(e);
  });

  function updateStick(e) {
    const rect = stick.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const max = 35;
    const length = Math.max(1, Math.hypot(dx, dy));
    const scale = Math.min(1, max / length);
    const x = dx * scale;
    const y = dy * scale;

    knob.style.transform = `translate(${x}px, ${y}px)`;
    moveX = x / max;
    moveY = y / max;
  }

  function releaseStick(e) {
    if (e.pointerId !== stickPointer) return;
    stickPointer = null;
    moveX = moveY = 0;
    knob.style.transform = "";
  }

  stick.addEventListener("pointerup", releaseStick);
  stick.addEventListener("pointercancel", releaseStick);

  let lookPointer = null;
  let lastX = 0, lastY = 0;

  renderer.domElement.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    lookPointer = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  });

  renderer.domElement.addEventListener("pointermove", e => {
    if (e.pointerId !== lookPointer) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    yaw -= dx * 0.004;
    pitch -= dy * 0.003;
    pitch = THREE.MathUtils.clamp(pitch, -1.1, 1.1);
  });

  renderer.domElement.addEventListener("pointerup", () => lookPointer = null);
  renderer.domElement.addEventListener("pointercancel", () => lookPointer = null);

  document.querySelector("#flashlight").addEventListener("click", () => {
    flashlightOn = !flashlightOn;
    flashlight.visible = flashlightOn;
  });

  document.querySelector("#interact").addEventListener("click", interact);
}

document.querySelector("#start").addEventListener("click", () => {
  menu.classList.add("hidden");
  game.classList.remove("hidden");

  try {
    setup();
    setupControls();
    started = true;
    loading.classList.add("hidden");
    message.textContent = "Find an access card. Get out.";
  } catch (error) {
    showError(error);
  }
});

loading.classList.add("hidden");
    
