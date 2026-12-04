import * as THREE from "three";
import { playMemory } from "./memory.js";

const loading = document.getElementById("loading");
const startScreen = document.getElementById("start-screen");
const hud = document.getElementById("hud");
const startButton = document.getElementById("start-button");
const joystick = document.getElementById("joystick");
const stick = document.getElementById("stick");
const actionButton = document.getElementById("action");
const message = document.getElementById("message");
const status = document.getElementById("status");
const objective = document.getElementById("objective");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x829093);
scene.fog = new THREE.FogExp2(0x829093, 0.012);

const camera = new THREE.PerspectiveCamera(
  70,
  innerWidth / innerHeight,
  0.1,
  300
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
renderer.toneMappingExposure = 1.15;

document.getElementById("game").prepend(renderer.domElement);

// Lighting
scene.add(new THREE.HemisphereLight(0xc1d0d1, 0x292d29, 1.8));

const sunlight = new THREE.DirectionalLight(0xffd9b0, 2.2);
sunlight.position.set(-30, 50, 20);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(1024, 1024);
scene.add(sunlight);

// Materials
const materials = {
  ground: new THREE.MeshStandardMaterial({
    color: 0x343a36,
    roughness: 1
  }),
  road: new THREE.MeshStandardMaterial({
    color: 0x252a29,
    roughness: 1
  }),
  concrete: new THREE.MeshStandardMaterial({
    color: 0x555a56,
    roughness: 1
  }),
  dark: new THREE.MeshStandardMaterial({
    color: 0x202625,
    roughness: 1
  }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x182a30,
    metalness: 0.5,
    roughness: 0.25
  }),
  rust: new THREE.MeshStandardMaterial({
    color: 0x704b36,
    roughness: 1
  })
};

function box(x, y, z, sx, sy, sz, material, rotation = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    material
  );

  mesh.position.set(x, y, z);
  mesh.rotation.y = rotation;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  return mesh;
}

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  materials.ground
);

ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Main road
box(0, .025, 0, 15, .05, 180, materials.road);

// Road markings
for (let z = -80; z < 80; z += 12) {
  box(0, .06, z, .16, .02, 4, materials.concrete);
}

// Building generator
function building(x, z, width, height, depth, ruined = false) {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    materials.concrete
  );

  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Dark window panels
  const floors = Math.max(1, Math.floor(height / 3));

  for (let floor = 0; floor < floors; floor++) {
    for (let side = -1; side <= 1; side++) {
      const windowMesh = new THREE.Mesh(
        new THREE.BoxGeometry(width * .17, 1.25, .08),
        materials.glass
      );

      windowMesh.position.set(
        side * width * .28,
        2 + floor * 3,
        depth / 2 + .05
      );

      group.add(windowMesh);
    }
  }

  if (ruined) {
    const damage = new THREE.Mesh(
      new THREE.BoxGeometry(width * .55, height * .2, depth * .7),
      materials.dark
    );

    damage.position.set(
      width * .25,
      height * .7,
      depth * .1
    );

    damage.rotation.z = -.3;
    group.add(damage);
  }

  group.position.set(x, 0, z);
  scene.add(group);

  // Rubble around building
  for (let i = 0; i < 8; i++) {
    const rubble = new THREE.Mesh(
      new THREE.BoxGeometry(
        .5 + Math.random() * 1.4,
        .3 + Math.random() * .8,
        .5 + Math.random() * 1.4
      ),
      materials.dark
    );

    rubble.position.set(
      x + (Math.random() - .5) * (width + 7),
      .2,
      z + (Math.random() - .5) * (depth + 7)
    );

    rubble.rotation.set(
      Math.random(),
      Math.random() * 3,
      Math.random()
    );

    rubble.castShadow = true;
    scene.add(rubble);
  }
}

// Abandoned city blocks
building(-17, -10, 15, 15, 13, true);
building(18, -18, 17, 21, 15, true);
building(-20, -43, 14, 12, 14, true);
building(20, -50, 18, 17, 13, true);
building(-18, 24, 16, 18, 14, false);
building(18, 29, 14, 13, 12, true);
building(-35, -75, 18, 23, 16, true);
building(35, -82, 20, 19, 18, true);

// Damaged vehicles
function car(x, z, rotation = 0) {
  const vehicle = new THREE.Group();

  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, .7, 4.2),
    materials.rust
  );
  chassis.position.y = .8;
  vehicle.add(chassis);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, .8, 2),
    materials.dark
  );
  cabin.position.set(0, 1.45, -.2);
  vehicle.add(cabin);

  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x111313,
    roughness: 1
  });

  for (const wx of [-1.1, 1.1]) {
    for (const wz of [-1.3, 1.3]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(.42, .42, .25, 12),
        wheelMaterial
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, .48, wz);
      vehicle.add(wheel);
    }
  }

  vehicle.position.set(x, 0, z);
  vehicle.rotation.y = rotation;
  vehicle.traverse(obj => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  scene.add(vehicle);
}

car(-5, -12, .2);
car(5, -35, -.5);
car(-6, 20, .8);
car(8, -65, -.2);

// Broken streetlights
function streetlight(x, z) {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(.08, .13, 6, 8),
    materials.dark
  );

  pole.position.set(x, 3, z);
  pole.rotation.z = .12;
  scene.add(pole);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, .12, .12),
    materials.dark
  );

  arm.position.set(x + .7, 5.8, z);
  scene.add(arm);
}

streetlight(-9, -20);
streetlight(9, -48);
streetlight(-9, -75);

// Dead trees
function tree(x, z) {
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.15, .3, 5, 6),
    materials.rust
  );

  trunk.position.set(x, 2.5, z);
  trunk.rotation.z = .12;
  scene.add(trunk);

  for (let i = 0; i < 3; i++) {
    const branch = new THREE.Mesh(
      new THREE.CylinderGeometry(.04, .12, 2.5, 5),
      materials.rust
    );

    branch.position.set(
      x + (Math.random() - .5) * 2,
      4 + i * .3,
      z
    );

    branch.rotation.z = Math.random() * 1.5 - .75;
    scene.add(branch);
  }
}

tree(-12, -32);
tree(12, -58);
tree(-28, 8);
tree(30, -25);

// Player: Vale
const player = new THREE.Group();

const playerBody = new THREE.Mesh(
  new THREE.CapsuleGeometry(.38, .8, 4, 8),
  new THREE.MeshStandardMaterial({ color: 0x303b3b })
);
playerBody.position.y = 1;
player.add(playerBody);

const playerHead = new THREE.Mesh(
  new THREE.SphereGeometry(.25, 16, 16),
  new THREE.MeshStandardMaterial({ color: 0xb9a58f })
);
playerHead.position.y = 1.75;
player.add(playerHead);

scene.add(player);
player.position.set(0, 0, 4);

// Distant creature silhouette
const enemy = new THREE.Group();

const enemyMaterial = new THREE.MeshStandardMaterial({
  color: 0x171c1b,
  roughness: 1
});

const enemyBody = new THREE.Mesh(
  new THREE.CapsuleGeometry(.42, 1, 4, 8),
  enemyMaterial
);
enemyBody.position.y = 1.2;
enemy.add(enemyBody);

const enemyHead = new THREE.Mesh(
  new THREE.SphereGeometry(.28, 12, 12),
  enemyMaterial
);
enemyHead.position.y = 2.1;
enemy.add(enemyHead);

enemy.position.set(4, 0, -35);
scene.add(enemy);

// Movement state
let yaw = 0;
let moveX = 0;
let moveY = 0;
let running = false;
let playing = false;
let health = 100;

const keys = {};
let lastTouchX = null;

// Keyboard support
window.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
});

window.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

// Joystick
let joystickPointer = null;

joystick.addEventListener("pointerdown", e => {
  joystickPointer = e.pointerId;
  joystick.setPointerCapture(e.pointerId);
  updateJoystick(e);
});

joystick.addEventListener("pointermove", e => {
  if (e.pointerId === joystickPointer) updateJoystick(e);
});

function updateJoystick(e) {
  const rect = joystick.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let dx = e.clientX - cx;
  let dy = e.clientY - cy;

  const max = 42;
  const length = Math.hypot(dx, dy);

  if (length > max) {
    dx = dx / length * max;
    dy = dy / length * max;
  }

  moveX = dx / max;
  moveY = dy / max;

  stick.style.left = `calc(50% + ${dx}px)`;
  stick.style.top = `calc(50% + ${dy}px)`;
}

function releaseJoystick(e) {
  if (e.pointerId !== joystickPointer) return;

  joystickPointer = null;
  moveX = 0;
  moveY = 0;
  stick.style.left = "50%";
  stick.style.top = "50%";
}

joystick.addEventListener("pointerup", releaseJoystick);
joystick.addEventListener("pointercancel", releaseJoystick);

// Drag the right side of the screen to rotate the camera
renderer.domElement.addEventListener("pointerdown", e => {
  if (e.clientX > innerWidth * .4) {
    lastTouchX = e.clientX;
  }
});

renderer.domElement.addEventListener("pointermove", e => {
  if (lastTouchX === null) return;

  const delta = e.clientX - lastTouchX;
  yaw -= delta * .006;
  lastTouchX = e.clientX;
});

function stopCameraDrag() {
  lastTouchX = null;
}

renderer.domElement.addEventListener("pointerup", stopCameraDrag);
renderer.domElement.addEventListener("pointercancel", stopCameraDrag);

// Interaction
let messageTimeout;

function showMessage(text) {
  message.textContent = text;
  message.style.opacity = "1";

  clearTimeout(messageTimeout);
  messageTimeout = setTimeout(() => {
    message.style.opacity = "0";
  }, 2500);
}

actionButton.addEventListener("click", () => {
  showMessage("NOTHING HERE. KEEP MOVING.");
});

// Start game after memory
async function boot() {
  try {
    await playMemory(scene, camera, renderer);
    loading.classList.add("hidden");
    startScreen.classList.remove("hidden");
  } catch (error) {
    console.error(error);
    loading.classList.add("hidden");
    startScreen.classList.remove("hidden");
  }
}

startButton.addEventListener("click", () => {
  startScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  playing = true;
  showMessage("VALE. YOU'RE ALIVE.");
});

// Main game loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), .05);

  if (playing) {
    let forward = -moveY;
    let sideways = moveX;

    if (keys["w"] || keys["arrowup"]) forward += 1;
    if (keys["s"] || keys["arrowdown"]) forward -= 1;
    if (keys["a"] || keys["arrowleft"]) sideways -= 1;
    if (keys["d"] || keys["arrowright"]) sideways += 1;

    const magnitude = Math.hypot(forward, sideways);

    if (magnitude > 1) {
      forward /= magnitude;
      sideways /= magnitude;
    }

    running = magnitude > .1;

    const speed = 5.2;

    // Camera-relative movement.
    // At yaw 0, forward is negative Z.
    const forwardX = Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);

    const rightX = Math.cos(yaw);
    const rightZ = Math.sin(yaw);

    player.position.x +=
      (forwardX * forward + rightX * sideways) * speed * delta;

    player.position.z +=
      (forwardZ * forward + rightZ * sideways) * speed * delta;

    if (running) {
      player.rotation.y = Math.atan2(
        forwardX * forward + rightX * sideways,
        -(forwardZ * forward + rightZ * sideways)
      );
    }

    // Follow camera
    const cameraDistance = 6;
    const targetCamera = new THREE.Vector3(
      player.position.x - Math.sin(yaw) * cameraDistance,
      3.3,
      player.position.z + Math.cos(yaw) * cameraDistance
    );

    camera.position.lerp(targetCamera, 1 - Math.pow(.001, delta));
    camera.lookAt(
      player.position.x,
      player.position.y + 1.4,
      player.position.z
    );

    // Creature movement
    const distance = enemy.position.distanceTo(player.position);

    if (distance < 20) {
      enemy.lookAt(player.position.x, 0, player.position.z);
      enemy.position.x +=
        (player.position.x - enemy.position.x) * delta * .12;
      enemy.position.z +=
        (player.position.z - enemy.position.z) * delta * .12;
    }

    if (distance < 2.2) {
      health = Math.max(0, health - delta * 5);
      status.textContent = `HEALTH: ${Math.floor(health)}%`;

      if (health <= 0) {
        showMessage("VALE HAS FALLEN.");
        playing = false;
      }
    }

    if (player.position.z < -25) {
      objective.textContent = "SEARCH THE RUINS";
    }

    if (player.position.z < -65) {
      objective.textContent = "THE CITY IS NOT EMPTY";
    }
  }

  renderer.render(scene, camera);
}

animate();

// Resize
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Begin cinematic
boot();
