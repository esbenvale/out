import * as THREE from "three";

export async function playMemory(scene, camera, renderer) {
  const memory = new THREE.Group();
  scene.add(memory);

  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x292d2b,
    roughness: 1
  });

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    groundMat
  );
  road.rotation.x = -Math.PI / 2;
  memory.add(road);

  const concrete = new THREE.MeshStandardMaterial({
    color: 0x454744,
    roughness: 1
  });

  const dark = new THREE.MeshStandardMaterial({
    color: 0x111718,
    roughness: 1
  });

  function block(x, y, z, sx, sy, sz, material, rotation = 0) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(sx, sy, sz),
      material
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotation;
    memory.add(mesh);
    return mesh;
  }

  // Ruined buildings
  block(-9, 4, -13, 7, 8, 7, concrete);
  block(10, 5, -16, 8, 10, 8, concrete);
  block(-12, 2, 2, 5, 4, 6, dark);
  block(13, 3, 5, 6, 6, 7, concrete);

  // Broken wall sections
  block(-4, 1, -8, 3, 2, .5, dark, .3);
  block(7, 1, -6, 4, 2, .5, dark, -.2);

  // Debris
  for (let i = 0; i < 35; i++) {
    const rubble = new THREE.Mesh(
      new THREE.BoxGeometry(
        .3 + Math.random() * 1.2,
        .2 + Math.random() * .7,
        .3 + Math.random() * 1.2
      ),
      concrete
    );

    rubble.position.set(
      (Math.random() - .5) * 30,
      .1,
      -12 + Math.random() * 25
    );

    rubble.rotation.set(
      Math.random(),
      Math.random() * 3,
      Math.random()
    );

    memory.add(rubble);
  }

  // Human character
  const human = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(.35, .8, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x777b75 })
  );
  body.position.y = 1;
  human.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(.24, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xb3a99b })
  );
  head.position.y = 1.75;
  human.add(head);

  human.position.set(1, 0, -10);
  memory.add(human);

  // Threat silhouette in the distance
  const creature = new THREE.Group();

  const creatureMat = new THREE.MeshStandardMaterial({
    color: 0x101515,
    roughness: 1
  });

  const creatureBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(.42, 1, 4, 8),
    creatureMat
  );
  creatureBody.position.y = 1.2;
  creature.add(creatureBody);

  const creatureHead = new THREE.Mesh(
    new THREE.SphereGeometry(.3, 12, 12),
    creatureMat
  );
  creatureHead.position.y = 2.1;
  creature.add(creatureHead);

  creature.position.set(-2, 0, -23);
  memory.add(creature);

  // Cinematic lighting
  const ambient = new THREE.HemisphereLight(0x9ba9aa, 0x171b19, 1.1);
  memory.add(ambient);

  const sun = new THREE.DirectionalLight(0xffd6a1, 2);
  sun.position.set(-8, 12, 3);
  memory.add(sun);

  camera.fov = 65;
  camera.updateProjectionMatrix();

  const captions = [
    [0, "THE CITY WAS ALREADY FALLING."],
    [3, "I HEARD SOMEONE CALLING FOR HELP."],
    [6, "I COULDN'T LEAVE THEM BEHIND."],
    [9, "THEN SOMETHING FOUND US."]
  ];

  const caption = document.getElementById("intro-caption");
  const start = performance.now();

  return new Promise(resolve => {
    function frame(now) {
      const t = (now - start) / 1000;

      // Smooth cinematic camera movement
      const progress = Math.min(t / 12, 1);
      const eased = progress * progress * (3 - 2 * progress);

      camera.position.set(
        0.5 + eased * 1.5,
        3.2 - eased * .7,
        8 - eased * 19
      );

      camera.lookAt(
        .5 - eased * .5,
        1.2,
        -10 - eased * 5
      );

      // Human notices the threat
      human.rotation.y = t > 5 ? Math.sin(t * 2) * .2 : 0;
      creature.position.z = -23 + Math.max(0, t - 7) * .65;

      // Subtle environmental movement
      sun.intensity = 1.7 + Math.sin(t * 1.5) * .12;

      let current = "";
      for (const [time, text] of captions) {
        if (t >= time) current = text;
      }

      caption.textContent = current;
      caption.style.opacity = current ? "1" : "0";

      renderer.render(scene, camera);

      if (t < 12) {
        requestAnimationFrame(frame);
      } else {
        caption.style.opacity = "0";
        scene.remove(memory);
        resolve();
      }
    }

    requestAnimationFrame(frame);
  });
}
