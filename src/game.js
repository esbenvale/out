import * as THREE from "three";
import { loadModel, makeActor } from "./models.js";

const $ = (id) => document.getElementById(id);

const gameElement = $("game");
const loading = $("loading");
const loadingMessage = $("loading-message");
const loadingProgress = $("loading-progress");
const intro = $("intro");
const introText = $("intro-text");
const hud = $("hud");
const ending = $("ending");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87918c);
scene.fog = new THREE.FogExp2(0x87918c, 0.012);

const camera = new THREE.PerspectiveCamera(
  65,
  window.innerWidth / window.innerHeight,
  0.1,
  350
);

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: "high-performance"
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

gameElement.appendChild(renderer.domElement);

// Lighting
scene.add(new THREE.HemisphereLight(0xdce7e5, 0x30342f, 2.0));

const sunlight = new THREE.DirectionalLight(0xffe8ce, 2.2);
sunlight.position.set(-25, 45, 20);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(1024, 1024);
sunlight.shadow.camera.left = -70;
sunlight.shadow.camera.right = 70;
sunlight.shadow.camera.top = 70;
sunlight.shadow.camera.bottom = -70;
scene.add(sunlight);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(240, 240),
  new THREE.MeshStandardMaterial({
    color: 0x555b53,
    roughness: 1
  })
);

ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.04;
ground.receiveShadow = true;
scene.add(ground);

// Road
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 210),
  new THREE.MeshStandardMaterial({
    color: 0x303536,
    roughness: 1
  })
);

road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.005, -50);
road.receiveShadow = true;
scene.add(road);

// Road markings
for (let z = 35; z > -150; z -= 13) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 5),
    new THREE.MeshBasicMaterial({ color: 0x9b9a83 })
  );

  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.015, z);
  scene.add(line);
}

// Game state
const clock = new THREE.Clock();

let player;
let survivor;
let zombie;
let house;
let hospital;

let started = false;
let gameOver = false;
let rescued = false;
let completed = false;

let health = 100;
let cameraYaw = 0;
let cameraPitch = 0.18;

const input = {
  x: 0,
  y: 0,
  running: false
};

const playerSpeed = 4.0;
const runSpeed = 6.5;

const survivorPosition = new THREE.Vector3(5, 0, -32);
const hospitalPosition = new THREE.Vector3(-5, 0, -105);

let messageTimer = 0;
let damageTimer = 0;
let introTimer = 0;

// UI helpers
function showMessage(text, duration = 3) {
  $("message").textContent = text;
  messageTimer = duration;
}

function setObjective(text) {
  $("objective").textContent = text;
}

function setHealth(value) {
  health = Math.max(0, Math.min(100, value));
  $("health-fill").style.width = health + "%";

  if (health <= 0) {
    endGame();
  }
}

// Load all models
async function loadWorld() {
  try {
    loadingMessage.textContent = "LOADING CHARACTER MODELS...";
    loadingProgress.style.width = "15%";

    const valeModel = await loadModel("./assets/vale.glb", 1.9);
    player = makeActor(valeModel, new THREE.Vector3(0, 0, 12));
    scene.add(player);

    loadingProgress.style.width = "35%";

    const survivorModel = await loadModel(
      "./assets/survivor.glb",
      1.9
    );

    survivor = makeActor(
      survivorModel,
      survivorPosition.clone()
    );
    scene.add(survivor);

    loadingMessage.textContent = "LOADING THREAT...";
    loadingProgress.style.width = "50%";

    const zombieModel = await loadModel(
      "./assets/zombie.glb",
      1.9
    );

    zombie = makeActor(
      zombieModel,
      new THREE.Vector3(-8, 0, -48)
    );
    scene.add(zombie);

    loadingProgress.style.width = "70%";

    loadingMessage.textContent = "LOADING ENVIRONMENT...";

    const houseModel = await loadModel(
      "./assets/house.glb",
      12
    );

    house = makeActor(
      houseModel,
      new THREE.Vector3(13, 0, -32),
      -Math.PI / 2
    );
    scene.add(house);

    loadingProgress.style.width = "85%";

    const hospitalModel = await loadModel(
      "./assets/hospital.glb",
      22
    );

    hospital = makeActor(
      hospitalModel,
      hospitalPosition.clone(),
      Math.PI
    );
    scene.add(hospital);

    loadingProgress.style.width = "100%";
    loadingMessage.textContent = "ENVIRONMENT READY";

    setTimeout(() => {
      loading.classList.add("hidden");
      intro.classList.remove("hidden");
      introText.textContent =
        "I was trying to get him out. I remember that much.";
    }, 500);

    setupControls();
    animate();

  } catch (error) {
    console.error(error);

    loadingMessage.textContent =
      "MODEL ERROR: " + error.message;

    loadingProgress.style.width = "0%";
  }
}
// Controls
function setupControls() {
  const joystick = $("joystick");
  const stick = $("stick");

  let joystickPointer = null;
  let joystickCenter = { x: 0, y: 0 };

  function moveStick(event) {
    const rect = joystick.getBoundingClientRect();

    joystickCenter = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };

    const dx = event.clientX - joystickCenter.x;
    const dy = event.clientY - joystickCenter.y;

    const max = 36;
    const distance = Math.min(Math.hypot(dx, dy), max);
    const angle = Math.atan2(dy, dx);

    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;

    stick.style.transform = `translate(${x}px, ${y}px)`;

    input.x = x / max;
    input.y = y / max;
  }

  joystick.addEventListener("pointerdown", (event) => {
    joystickPointer = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    moveStick(event);
  });

  joystick.addEventListener("pointermove", (event) => {
    if (event.pointerId === joystickPointer) {
      moveStick(event);
    }
  });

  function releaseJoystick(event) {
    if (event.pointerId !== joystickPointer) return;

    joystickPointer = null;
    input.x = 0;
    input.y = 0;
    stick.style.transform = "translate(0px, 0px)";
  }

  joystick.addEventListener("pointerup", releaseJoystick);
  joystick.addEventListener("pointercancel", releaseJoystick);

  const runButton = $("run-button");

  runButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    input.running = true;
  });

  runButton.addEventListener("pointerup", () => {
    input.running = false;
  });

  runButton.addEventListener("pointercancel", () => {
    input.running = false;
  });

  runButton.addEventListener("pointerleave", () => {
    input.running = false;
  });

  $("interact-button").addEventListener("click", interact);

  // Desktop keyboard
  const keys = {};

  window.addEventListener("keydown", (event) => {
    keys[event.code] = true;

    if (event.code === "KeyE") interact();
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
      input.running = true;
    }
  });

  window.addEventListener("keyup", (event) => {
    keys[event.code] = false;

    if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
      input.running = false;
    }
  });

  window.addEventListener("blur", () => {
    input.running = false;
    input.x = 0;
    input.y = 0;
  });

  // Expose keyboard state to movement
  window.gameKeys = keys;

  // Drag to rotate camera
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  renderer.domElement.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" || event.clientX > innerWidth * 0.35) {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    }
  });

  renderer.domElement.addEventListener("pointermove", (event) => {
    if (!dragging) return;

    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;

    cameraYaw -= dx * 0.006;
    cameraPitch = THREE.MathUtils.clamp(
      cameraPitch + dy * 0.003,
      -0.05,
      0.75
    );

    lastX = event.clientX;
    lastY = event.clientY;
  });

  renderer.domElement.addEventListener("pointerup", () => {
    dragging = false;
  });

  renderer.domElement.addEventListener("pointercancel", () => {
    dragging = false;
  });
}

// Intro sequence
$("begin-button").addEventListener("click", () => {
  if (started) return;

  const memories = [
    "I was trying to get him out.",
    "The street was already lost.",
    "Then I heard something behind me.",
    "I remember falling...",
    "And then nothing."
  ];

  let index = 0;
  $("begin-button").disabled = true;
  $("begin-button").textContent = "REMEMBERING...";

  function nextMemory() {
    if (index >= memories.length) {
      intro.classList.add("hidden");
      hud.classList.remove("hidden");
      started = true;

      showMessage("WAKE UP, VALE.", 4);
      setObjective("FIND THE SURVIVOR");
      return;
    }

    introText.textContent = memories[index];
    index++;

    setTimeout(nextMemory, 2300);
  }

  nextMemory();
});

// Interaction
function interact() {
  if (!started || gameOver || completed) return;

  const distanceToSurvivor = survivor
    ? player.position.distanceTo(survivor.position)
    : Infinity;

  const distanceToHospital = player
    ? player.position.distanceTo(hospitalPosition)
    : Infinity;

  if (!rescued && distanceToSurvivor < 4.5) {
    rescued = true;

    setObjective("GET THE SURVIVOR TO THE HOSPITAL");
    showMessage("SURVIVOR: You came back for me...", 4);

    $("interact-button").textContent = "KEEP MOVING";
    return;
  }

  if (rescued && distanceToHospital < 12) {
    completeChapter();
    return;
  }

  if (!rescued) {
    showMessage("GET CLOSER TO THE SURVIVOR.", 2);
  } else {
    showMessage("THE HOSPITAL IS AHEAD.", 2);
  }
}

// Movement
function updatePlayer(delta) {
  if (!player || !started || gameOver || completed) return;

  const keys = window.gameKeys || {};

  let forward = -input.y;
  let sideways = input.x;

  if (keys.KeyW || keys.ArrowUp) forward += 1;
  if (keys.KeyS || keys.ArrowDown) forward -= 1;
  if (keys.KeyA || keys.ArrowLeft) sideways -= 1;
  if (keys.KeyD || keys.ArrowRight) sideways += 1;

  const movement = new THREE.Vector3(
    sideways,
    0,
    -forward
  );

  if (movement.lengthSq() > 1) movement.normalize();

  // Movement follows camera direction
  const forwardVector = new THREE.Vector3(
    -Math.sin(cameraYaw),
    0,
    -Math.cos(cameraYaw)
  );

  const rightVector = new THREE.Vector3(
    Math.cos(cameraYaw),
    0,
    -Math.sin(cameraYaw)
  );

  const direction = new THREE.Vector3()
    .addScaledVector(forwardVector, forward)
    .addScaledVector(rightVector, sideways);

  if (direction.lengthSq() > 1) direction.normalize();

  if (direction.lengthSq() > 0.001) {
    const speed = input.running ? runSpeed : playerSpeed;

    player.position.addScaledVector(direction, speed * delta);

    const targetRotation = Math.atan2(
      direction.x,
      direction.z
    );

    player.rotation.y = THREE.MathUtils.lerp(
      player.rotation.y,
      targetRotation,
      Math.min(1, delta * 9)
    );
  }

  // Keep player within the playable area
  player.position.x = THREE.MathUtils.clamp(
    player.position.x,
    -35,
    35
  );

  player.position.z = THREE.MathUtils.clamp(
    player.position.z,
    -145,
    45
  );
}

// Survivor follows after rescue
function updateSurvivor(delta) {
  if (!rescued || !survivor || !player) return;

  const followTarget = new THREE.Vector3(
    player.position.x,
    0,
    player.position.z + 2.2
  );

  survivor.position.lerp(
    followTarget,
    Math.min(1, delta * 2.2)
  );

  const direction = new THREE.Vector3()
    .subVectors(player.position, survivor.position);

  if (direction.lengthSq() > 0.01) {
    survivor.rotation.y = Math.atan2(
      direction.x,
      direction.z
    );
  }
}

// Zombie behaviour
function updateZombie(delta) {
  if (!zombie || !player || !started || gameOver || completed) {
    return;
  }

  const distance = zombie.position.distanceTo(player.position);

  // Chase when Vale comes within range
  if (distance < 24) {
    const direction = new THREE.Vector3()
      .subVectors(player.position, zombie.position);

    direction.y = 0;

    if (direction.lengthSq() > 0.01) {
      direction.normalize();

      zombie.position.addScaledVector(
        direction,
        1.65 * delta
      );

      zombie.rotation.y = Math.atan2(
        direction.x,
        direction.z
      );
    }
  }

  // Damage at close range, with a cooldown
  if (distance < 2.1) {
    damageTimer -= delta;

    if (damageTimer <= 0) {
      setHealth(health - 8);
      damageTimer = 1.25;
      showMessage("KEEP MOVING!", 1.2);
    }
  } else {
    damageTimer = Math.min(damageTimer, 0.3);
  }
}

// Camera
function updateCamera(delta) {
  if (!player) return;

  const distance = 6.5;
  const height = 2.7;

  const offset = new THREE.Vector3(
    Math.sin(cameraYaw) * distance,
    height + cameraPitch * 3,
    Math.cos(cameraYaw) * distance
  );

  const targetPosition = player.position.clone().add(offset);

  camera.position.lerp(
    targetPosition,
    Math.min(1, delta * 7)
  );

  const lookTarget = player.position.clone();
  lookTarget.y += 1.35;

  camera.lookAt(lookTarget);
}

// Chapter completion
function completeChapter() {
  if (completed) return;

  completed = true;
  hud.classList.add("hidden");
  ending.classList.remove("hidden");
}

// Retry
function endGame() {
  if (gameOver) return;

  gameOver = true;
  showMessage("YOU DID NOT MAKE IT.", 5);

  setTimeout(() => {
    if (gameOver) {
      ending.classList.remove("hidden");
      ending.querySelector("h1").textContent = "LOST IN THE OUTBREAK";
      ending.querySelector("p").textContent =
        "The survivor is still waiting.";
      ending.querySelector(".eyebrow").textContent =
        "MISSION FAILED";
    }
  }, 1800);
}

// Main loop
function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  if (started && !gameOver && !completed) {
    updatePlayer(delta);
    updateSurvivor(delta);
    updateZombie(delta);

    if (messageTimer > 0) {
      messageTimer -= delta;

      if (messageTimer <= 0) {
        $("message").textContent = "";
      }
    }
  }

  updateCamera(delta);

  renderer.render(scene, camera);
}

// Resize
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
});

// Start loading
loadWorld();
