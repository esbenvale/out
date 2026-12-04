import * as THREE from "three";
import { loadModel, playAnimation } from "./models.js";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x89989a);
scene.fog = new THREE.FogExp2(0x89989a, 0.009);

const camera = new THREE.PerspectiveCamera(
  70, innerWidth / innerHeight, 0.1, 400
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xb8c9ca, 0x252a26, 2));

const sun = new THREE.DirectionalLight(0xffd5a3, 2.5);
sun.position.set(-30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  new THREE.MeshStandardMaterial({ color: 0x424641, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 180),
  new THREE.MeshStandardMaterial({ color: 0x252a29, roughness: 1 })
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.02;
scene.add(road);

// Building model loader
const buildingPaths = [
  "./assets/building_01.glb",
  "./assets/building_02.glb"
];

async function loadBuildings() {
  for (let i = 0; i < buildingPaths.length; i++) {
    try {
      const result = await loadModel(buildingPaths[i], 1);
      const building = result.model;
      building.position.set(i === 0 ? -17 : 17, 0, -15 - i * 25);
      scene.add(building);
    } catch (error) {
      console.error("Building model failed:", buildingPaths[i], error);
    }
  }
}

const player = await loadModel("./assets/vale.glb", 1);
player.model.position.set(0, 0, 5);
scene.add(player.model);
playAnimation(player, ["idle", "walk"]);

const zombie = await loadModel("./assets/zombie.glb", 1);
zombie.model.position.set(5, 0, -25);
scene.add(zombie.model);
playAnimation(zombie, ["idle", "walk"]);

await loadBuildings();

document.getElementById("loading").style.display = "none";

let yaw = 0;
let xInput = 0;
let yInput = 0;
let health = 100;
let missionComplete = false;
let gameOver = false;

const joystick = document.getElementById("joystick");
const stick = document.getElementById("stick");

let pointer = null;

joystick.addEventListener("pointerdown", e => {
  pointer = e.pointerId;
  joystick.setPointerCapture(pointer);
  moveStick(e);
});

joystick.addEventListener("pointermove", e => {
  if (e.pointerId === pointer) moveStick(e);
});

function moveStick(e) {
  const rect = joystick.getBoundingClientRect();
  let dx = e.clientX - rect.left - rect.width / 2;
  let dy = e.clientY - rect.top - rect.height / 2;

  const distance = Math.hypot(dx, dy);
  const max = 42;

  if (distance > max) {
    dx *= max / distance;
    dy *= max / distance;
  }

  xInput = dx / max;
  yInput = dy / max;

  stick.style.left = `calc(50% + ${dx}px)`;
  stick.style.top = `calc(50% + ${dy}px)`;
}

function release(e) {
  if (e.pointerId !== pointer) return;
  pointer = null;
  xInput = yInput = 0;
  stick.style.left = "50%";
  stick.style.top = "50%";
}

joystick.addEventListener("pointerup", release);
joystick.addEventListener("pointercancel", release);

// Camera rotation from right half of screen
let dragX = null;

renderer.domElement.addEventListener("pointerdown", e => {
  if (e.clientX > innerWidth * 0.4) dragX = e.clientX;
});

renderer.domElement.addEventListener("pointermove", e => {
  if (dragX === null) return;
  yaw -= (e.clientX - dragX) * 0.006;
  dragX = e.clientX;
});

renderer.domElement.addEventListener("pointerup", () => dragX = null);
renderer.domElement.addEventListener("pointercancel", () => dragX = null);

const keys = {};
window.addEventListener("keydown", e => keys[e.key.toLowerCase()] = true);
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

const clock = new THREE.Clock();

function update(delta) {
  if (gameOver) return;

  let forward = -yInput;
  let sideways = xInput;

  if (keys.w || keys.arrowup) forward += 1;
  if (keys.s || keys.arrowdown) forward -= 1;
  if (keys.a || keys.arrowleft) sideways -= 1;
  if (keys.d || keys.arrowright) sideways += 1;

  const magnitude = Math.hypot(forward, sideways);

  if (magnitude > 1) {
    forward /= magnitude;
    sideways /= magnitude;
  }

  const moving = magnitude > 0.1;

  const fx = Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = Math.sin(yaw);

  const speed = 5;

  player.model.position.x += (fx * forward + rx * sideways) * speed * delta;
  player.model.position.z += (fz * forward + rz * sideways) * speed * delta;

  if (moving) {
    player.model.rotation.y = Math.atan2(
      fx * forward + rx * sideways,
      -(fz * forward + rz * sideways)
    );
    playAnimation(player, ["walk", "run"]);
  }

  const distance = zombie.model.position.distanceTo(player.model.position);

  if (distance < 18) {
    zombie.model.lookAt(player.model.position.x, 0, player.model.position.z);

    const direction = new THREE.Vector3()
      .subVectors(player.model.position, zombie.model.position)
      .normalize();

    zombie.model.position.addScaledVector(direction, delta * 1.5);

    if (distance < 2) {
      health -= delta * 8;
      document.getElementById("health").textContent =
        `HEALTH ${Math.max(0, Math.floor(health))}%`;

      if (health <= 0) {
        gameOver = true;
        document.getElementById("mission").textContent = "MISSION FAILED";
      }
    }
  }

  if (moving) {
    player.mixer.update(delta);
  }

  zombie.mixer.update(delta);

  const target = new THREE.Vector3(
    player.model.position.x - Math.sin(yaw) * 6,
    3.5,
    player.model.position.z + Math.cos(yaw) * 6
  );

  camera.position.lerp(target, 1 - Math.pow(0.001, delta));
  camera.lookAt(
    player.model.position.x,
    1.3,
    player.model.position.z
  );

  if (!missionComplete && player.model.position.z < -30) {
    missionComplete = true;
    document.getElementById("objective").textContent = "MISSION COMPLETE";
    document.getElementById("mission").textContent =
      "You found the evacuation zone. More survivors may be nearby.";
  }
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);

  update(delta);
  renderer.render(scene, camera);
}

animate();

document.getElementById("interact").addEventListener("click", () => {
  document.getElementById("mission").textContent =
    "No usable object nearby.";
});

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
