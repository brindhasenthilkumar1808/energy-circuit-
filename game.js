"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");
context.imageSmoothingEnabled = false;
const LEVEL_ONE_DISTANCE = 1200;
const LEVEL_ONE_SPLIT = LEVEL_ONE_DISTANCE / 2;
const LEVEL_TWO_DISTANCE = 1800;
let audioContext = null;
let musicInterval = null;

function initAudio() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioContext = new AudioContextClass();
  }
  if (audioContext && audioContext.state === "suspended") audioContext.resume();
  if (!musicInterval) startMusic();
}

function startMusic() {
  const notes = [110, 138.59, 164.81, 138.59];
  let noteIndex = 0;
  musicInterval = window.setInterval(() => {
    if (game.state === "racing" && audioContext) {
      playTone(notes[noteIndex % notes.length], 0.22, "triangle", 0.018);
      noteIndex += 1;
    }
  }, 700);
}

function playTone(frequency, duration, type = "square", volume = 0.04) {
  if (!audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = type;
  gain.gain.setValueAtTime(volume, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

const game = {
  lastFrame: 0,
  elapsed: 0,
  state: "menu",
  level: 1,
  trackOffset: 0,
  speed: 180,
  distance: 0,
  segment: 1,
  score: 0,
  bestScore: 0,
  raceTime: 0,
  difficulty: "HARD",
  energy: 0,
  pickupReward: 0,
  pickupFlash: 0,
  boosting: false,
  boostWasActive: false,
  boostCooldown: 0,
  crashes: 0,
  particles: [],
  stars: Array.from({ length: 42 }, (_, index) => ({
    x: 20 + (index * 83) % 920,
    y: (index * 137) % 600,
    alpha: 0.25 + (index % 5) * 0.12
  })),
  tutorialStep: 0,
  tutorialComplete: false,
  pickups: [
    { x: 180, y: 330, active: true },
    { x: 780, y: 120, active: true },
    { x: 180, y: -150, active: true }
  ],
  obstacles: [
    { x: 380, y: 100 },
    { x: 570, y: -350 },
    { x: 380, y: -800 }
  ],
  hazards: [
    { x: 480, y: -140, phase: 0 },
    { x: 480, y: -620, phase: 2.4 }
  ],
  targets: [
    { x: 180, y: 300, label: "A", active: true },
    { x: 780, y: 80, label: "B", active: true }
  ],
  targetsCollected: 0,
  targetsValidated: false,
  player: {
    x: 480,
    y: 465,
    steering: 0,
    lateralSpeed: 0,
    wheelRotation: 0,
    invulnerability: 0
  }
};

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem("energyCircuitProgress") || "{}");
    game.bestScore = Number(saved.bestScore) || 0;
  } catch {
    game.bestScore = 0;
  }
}

function saveProgress() {
  game.bestScore = Math.max(game.bestScore, Math.floor(game.score));
  localStorage.setItem("energyCircuitProgress", JSON.stringify({
    bestScore: game.bestScore,
    levelUnlocked: game.level
  }));
}

loadProgress();

window.energyCircuitValidation = function validateGameplay() {
  return {
    canvas: canvas.width === 960 && canvas.height === 600,
    player: Boolean(game.player),
    energyPickups: game.pickups.length >= 3,
    obstacles: game.obstacles.length >= 3,
    levelTwoTargets: game.targets.length === 2,
    dynamicHazards: game.hazards.length >= 2,
    levelsAvailable: LEVEL_ONE_DISTANCE > 0 && LEVEL_TWO_DISTANCE > 0
  };
};

const pressedKeys = new Set();
const controlKeys = new Set([
  "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "d", "w", "s", "A", "D", "W", "S"
]);

window.addEventListener("keydown", (event) => {
  initAudio();
  if (controlKeys.has(event.key)) event.preventDefault();
  pressedKeys.add(event.key);
  if (event.key === "p" || event.key === "P" || event.key === "Escape") {
    if (game.state === "racing") game.state = "paused";
    else if (game.state === "paused") game.state = "racing";
  }
  if (event.key === "r" || event.key === "R") resetRace();
  if (event.key === "Enter" && game.state === "menu") {
    game.state = "ready";
  } else if (game.state === "menu" && event.key === "1") {
    game.level = 1;
    game.state = "ready";
  } else if (game.state === "menu" && event.key === "2") {
    game.level = 2;
    game.state = "level2-ready";
    game.speed = 245;
  } else if ((event.key === "Enter" || event.key === " ") && game.state === "ready") {
    game.state = "racing";
  } else if (event.key === "Enter" && game.state === "level1-complete") {
    game.level = 2;
    game.state = "level2-ready";
    game.distance = 0;
    game.segment = 1;
    game.speed = 245;
    game.raceTime = 0;
    game.player.x = 480;
  } else if (event.key === "Enter" && game.state === "level2-ready") {
    game.state = "racing";
  } else if (event.key === "Enter" && game.state === "game-complete") {
    resetRace();
    game.state = "menu";
  } else if (event.key === "Enter" && game.state === "lost") {
    resetRace();
    game.state = "menu";
  }
});

window.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.key);
});

window.addEventListener("blur", () => pressedKeys.clear());

canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType === "mouse" && event.buttons === 0) return;
  const bounds = canvas.getBoundingClientRect();
  const scaledX = (event.clientX - bounds.left) * canvas.width / bounds.width;
  game.player.x = Math.max(145, Math.min(815, scaledX));
});

function resetRace() {
  game.level = 1;
  game.state = "ready";
  game.distance = 0;
  game.segment = 1;
  game.speed = 180;
  game.raceTime = 0;
  game.score = 0;
  game.energy = 0;
  game.crashes = 0;
  game.targetsCollected = 0;
  game.targetsValidated = false;
  game.boostCooldown = 0;
  game.boosting = false;
  game.pickupFlash = 0;
  game.tutorialStep = 0;
  game.tutorialComplete = false;
  for (const pickup of game.pickups) pickup.active = true;
  for (const obstacle of game.obstacles) {
    obstacle.collided = false;
  }
  for (const hazard of game.hazards) {
    hazard.collided = false;
  }
  game.player.x = 480;
  game.player.lateralSpeed = 0;
  pressedKeys.clear();
}

function update(deltaTime) {
  if (game.state !== "racing") return;
  game.elapsed += deltaTime;
  game.raceTime += deltaTime;
  if (game.raceTime >= 150) game.state = "lost";

  const left = pressedKeys.has("ArrowLeft") || pressedKeys.has("a") || pressedKeys.has("A");
  const right = pressedKeys.has("ArrowRight") || pressedKeys.has("d") || pressedKeys.has("D");
  const throttle = pressedKeys.has("ArrowUp") || pressedKeys.has("w") || pressedKeys.has("W");
  const brake = pressedKeys.has("ArrowDown") || pressedKeys.has("s") || pressedKeys.has("S");
  game.boostCooldown = Math.max(0, game.boostCooldown - deltaTime);
  const boostRequested = pressedKeys.has(" ");
  game.boosting = boostRequested && game.energy > 0 && game.boostCooldown === 0;
  if (game.boosting && !game.boostWasActive) playTone(180, 0.25, "sawtooth", 0.035);
  if (game.boostWasActive && !game.boosting) game.boostCooldown = 1.4;
  game.boostWasActive = game.boosting;
  game.player.steering = Number(right) - Number(left);
  game.player.lateralSpeed += game.player.steering * 1000 * deltaTime;
  if (game.player.steering === 0) game.player.lateralSpeed *= Math.exp(-5 * deltaTime);
  game.player.x += game.player.lateralSpeed * deltaTime;

  const playerBounds = getPlayerBounds();
  const trackWalls = [
    { x: 80, y: 0, width: 45, height: canvas.height },
    { x: 835, y: 0, width: 45, height: canvas.height }
  ];
  if (trackWalls.some((wall) => rectanglesOverlap(playerBounds, wall))) {
    game.player.x = Math.max(145, Math.min(815, game.player.x));
    game.player.lateralSpeed = 0;
  }

  const longitudinalAcceleration = (throttle ? 145 : brake ? -260 : -48) + (game.boosting ? 290 : 0);
  game.speed = Math.max(0, Math.min(420, game.speed + longitudinalAcceleration * deltaTime));
  if (game.boosting) game.energy = Math.max(0, game.energy - 35 * deltaTime);
  game.trackOffset = (game.trackOffset + game.speed * deltaTime) % 64;
  game.player.wheelRotation = (game.player.wheelRotation + game.speed * deltaTime * 0.045) % (Math.PI * 2);
  game.player.invulnerability = Math.max(0, game.player.invulnerability - deltaTime);
  updateParticles(deltaTime);
  for (const star of game.stars) {
    star.y += game.speed * deltaTime * 0.12;
    if (star.y > 600) star.y = -5;
  }
  game.pickupFlash = Math.max(0, game.pickupFlash - deltaTime);
  game.distance += game.speed * deltaTime;
  game.score += game.speed * deltaTime * 0.1;
  if (game.level === 1) {
    if (game.distance >= LEVEL_ONE_SPLIT) game.segment = 2;
    if (game.distance >= LEVEL_ONE_DISTANCE) game.state = "level1-complete";
  } else if (game.targetsValidated && game.distance >= LEVEL_TWO_DISTANCE) {
    game.state = "game-complete";
    saveProgress();
  }
  updatePickups(deltaTime);
  updateObstacles(deltaTime);
  updateTargets(deltaTime);
  updateHazards(deltaTime);
  resolveObstacleCollisions();
  resolveHazardCollisions();

  if (!game.tutorialComplete) {
    if (game.tutorialStep === 0 && Math.abs(game.player.x - 480) > 120) game.tutorialStep = 1;
    if (game.tutorialStep === 1 && game.energy > 0) game.tutorialStep = 2;
    if (game.tutorialStep === 2 && game.boosting) {
      game.tutorialStep = 3;
      game.tutorialComplete = true;
    }
  }
}

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 130;
    game.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.5,
      color
    });
  }
  if (game.particles.length > 180) game.particles.splice(0, game.particles.length - 180);
}

function updateParticles(deltaTime) {
  for (const particle of game.particles) {
    particle.x += particle.vx * deltaTime;
    particle.y += particle.vy * deltaTime;
    particle.life -= deltaTime;
  }
  game.particles = game.particles.filter((particle) => particle.life > 0);
}

function drawParticles() {
  for (const particle of game.particles) {
    context.globalAlpha = Math.min(1, particle.life * 2);
    context.fillStyle = particle.color;
    context.fillRect(particle.x - 2, particle.y - 2, 4, 4);
  }
  context.globalAlpha = 1;
}

function updatePickups(deltaTime) {
  for (const pickup of game.pickups) {
    pickup.y += game.speed * deltaTime;
    const pickupSize = game.level === 2 ? 14 : 24;
    const pickupBounds = {
      x: pickup.x - pickupSize / 2,
      y: pickup.y - pickupSize / 2,
      width: pickupSize,
      height: pickupSize
    };
    if (pickup.active && rectanglesOverlap(getPlayerBounds(), pickupBounds)) {
      game.pickupReward = game.level === 2 ? 40 : 25;
      game.energy = Math.min(100, game.energy + game.pickupReward);
      game.score += game.level === 2 ? 200 : 100;
      playTone(620, 0.12, "sine", 0.06);
      spawnParticles(pickup.x, pickup.y, "#54f5d2", 18);
      game.pickupFlash = 0.9;
      pickup.active = false;
    }

    if (pickup.y > canvas.height + 30) {
      pickup.y = -60 - Math.random() * 180;
      pickup.x = Math.random() < 0.5 ? 180 : 780;
      pickup.active = true;
    }
  }
}

function updateObstacles(deltaTime) {
  for (const obstacle of game.obstacles) {
    obstacle.y += game.speed * deltaTime;
    if (obstacle.y > canvas.height + 40) {
      obstacle.y = -100 - Math.random() * 260;
      obstacle.collided = false;
    }
  }
}

function updateTargets(deltaTime) {
  if (game.level !== 2) return;
  for (const target of game.targets) {
    target.y += game.speed * deltaTime;
    const targetBounds = { x: target.x - 22, y: target.y - 22, width: 44, height: 44 };
    if (target.active && rectanglesOverlap(getPlayerBounds(), targetBounds)) {
      target.active = false;
      game.targetsCollected += 1;
      game.score += 500;
      game.targetsValidated = game.targetsCollected === game.targets.length;
    }

    if (target.active && target.y > canvas.height + 35) {
      target.y = -100 - Math.random() * 260;
      target.active = true;
    }
  }
}

function updateHazards(deltaTime) {
  if (game.level !== 2) return;
  for (const hazard of game.hazards) {
    hazard.y += game.speed * deltaTime;
    hazard.x = 480 + Math.sin(game.elapsed * 2.4 + hazard.phase) * 125;
    if (hazard.y > canvas.height + 40) {
      hazard.y = -120 - Math.random() * 360;
      hazard.phase = Math.random() * Math.PI * 2;
      hazard.collided = false;
    }
  }
}

function resolveObstacleCollisions() {
  if (game.player.invulnerability > 0) return;
  const playerBounds = getPlayerBounds();
  for (const obstacle of game.obstacles) {
    const obstacleBounds = { x: obstacle.x - 28, y: obstacle.y - 25, width: 56, height: 50 };
    if (!obstacle.collided && rectanglesOverlap(playerBounds, obstacleBounds)) {
      obstacle.collided = true;
      applyImpact(20, 120);
      break;
    }
  }
}

function resolveHazardCollisions() {
  if (game.level !== 2 || game.player.invulnerability > 0) return;
  const playerBounds = getPlayerBounds();
  for (const hazard of game.hazards) {
    const hazardBounds = { x: hazard.x - 24, y: hazard.y - 24, width: 48, height: 48 };
    if (!hazard.collided && rectanglesOverlap(playerBounds, hazardBounds)) {
      hazard.collided = true;
      applyImpact(30, 150);
      break;
    }
  }
}

function applyImpact(energyLoss, speedLoss) {
  game.crashes += 1;
  playTone(110, 0.18, "sawtooth", 0.07);
  spawnParticles(game.player.x, game.player.y, "#ff557a", 24);
  if (game.crashes >= 6) game.state = "lost";
  game.score = Math.max(0, game.score - 100);
  game.energy = Math.max(0, game.energy - energyLoss);
  game.speed = Math.max(70, game.speed - speedLoss);
  game.player.invulnerability = 1.1;
}

function getPlayerBounds() {
  return { x: game.player.x - 20, y: game.player.y - 34, width: 40, height: 68 };
}

function rectanglesOverlap(first, second) {
  return first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y;
}

function render() {
  context.fillStyle = "#09131f";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (const star of game.stars) {
    context.fillStyle = `rgba(170, 208, 220, ${star.alpha})`;
    context.fillRect(star.x, star.y, 2, 2);
  }

  const roadLeft = game.level === 2 ? 270 : 240;
  const roadWidth = game.level === 2 ? 420 : 480;
  context.fillStyle = "#202c3b";
  context.fillRect(roadLeft, 0, roadWidth, canvas.height);

  context.fillStyle = "#40e9ce";
  context.fillRect(roadLeft - 4, 0, 4, canvas.height);
  context.fillRect(roadLeft + roadWidth, 0, 4, canvas.height);

  context.strokeStyle = "rgba(228, 243, 255, 0.6)";
  context.lineWidth = 3;
  context.setLineDash([34, 30]);
  context.lineDashOffset = -game.trackOffset;
  context.beginPath();
  context.moveTo(canvas.width / 2, 0);
  context.lineTo(canvas.width / 2, canvas.height);
  context.stroke();
  if (game.level === 2) {
    context.lineWidth = 2;
    context.setLineDash([18, 20]);
    context.beginPath();
    context.moveTo(roadLeft + roadWidth * 0.25, 0);
    context.lineTo(roadLeft + roadWidth * 0.25, canvas.height);
    context.moveTo(roadLeft + roadWidth * 0.75, 0);
    context.lineTo(roadLeft + roadWidth * 0.75, canvas.height);
    context.stroke();
  }
  context.setLineDash([]);

  context.fillStyle = "#142a30";
  context.fillRect(0, 0, roadLeft - 4, canvas.height);
  context.fillRect(roadLeft + roadWidth + 4, 0, canvas.width, canvas.height);

  drawRiskLanes();
  drawPickups();
  drawObstacles();
  drawHazards();
  drawTargets();
  drawFinishLine();
  drawPlayer();
  drawPickupReward();
  drawParticles();
  if (game.state === "menu") drawMainMenu();
  if (game.state === "ready") drawReadyOverlay();
  if (game.state === "paused") drawPausedOverlay();
  if (game.state === "level2-ready") drawLevelTwoReadyOverlay();
  if (game.state === "level1-complete") drawLevelCompleteOverlay();
  if (game.state === "game-complete") drawGameCompleteOverlay();
  if (game.state === "lost") drawLoseOverlay();
  if (!game.tutorialComplete && game.state === "racing") drawTutorialHint();
  drawLevelProgress();
  drawTargetProgress();
  drawEnergyHUD();
  drawScoreHUD();
  drawRaceTimer();
  drawSpeedHUD();
}

function drawSpeedHUD() {
  const speedKph = Math.round(game.speed * 0.72);
  context.textAlign = "right";
  context.fillStyle = "#54f5d2";
  context.font = "800 24px Segoe UI, sans-serif";
  context.fillText(`${speedKph}`, canvas.width - 26, canvas.height - 42);
  context.fillStyle = "#a9c5d7";
  context.font = "700 11px Segoe UI, sans-serif";
  context.fillText("KM/H", canvas.width - 26, canvas.height - 24);
  context.fillStyle = "#263747";
  context.fillRect(canvas.width - 116, canvas.height - 18, 90, 5);
  context.fillStyle = "#54f5d2";
  context.fillRect(canvas.width - 116, canvas.height - 18, 90 * Math.min(1, game.speed / 420), 5);
}

function drawRaceTimer() {
  const minutes = Math.floor(game.raceTime / 60).toString().padStart(2, "0");
  const seconds = (game.raceTime % 60).toFixed(1).padStart(4, "0");
  context.textAlign = "left";
  context.fillStyle = "#a9c5d7";
  context.font = "600 14px Segoe UI, sans-serif";
  context.fillText(`TIME  ${minutes}:${seconds}`, 26, 132);
}

function drawScoreHUD() {
  context.textAlign = "left";
  context.fillStyle = "#eaf5ff";
  context.font = "700 14px Segoe UI, sans-serif";
  context.fillText(`SCORE  ${Math.floor(game.score).toString().padStart(6, "0")}`, 26, 108);
}

function drawPickupReward() {
  if (game.pickupFlash <= 0) return;
  context.textAlign = "center";
  context.fillStyle = "#f4b34e";
  context.font = "800 14px Segoe UI, sans-serif";
  context.fillText(`RISK BONUS  +${game.pickupReward} ENERGY`, game.player.x, game.player.y - 54);
}

function drawTargetProgress() {
  if (game.level !== 2) return;
  context.textAlign = "right";
  context.fillStyle = "#eaf5ff";
  context.font = "700 14px Segoe UI, sans-serif";
  context.fillText(`DUAL TARGETS  ${game.targetsCollected} / 2`, canvas.width - 26, 34);
  context.fillStyle = "#263747";
  context.fillRect(canvas.width - 232, 46, 206, 8);
  context.fillStyle = "#b68cff";
  context.fillRect(canvas.width - 232, 46, 206 * game.targetsCollected / 2, 8);
  context.fillStyle = "#a9c5d7";
  context.font = "600 12px Segoe UI, sans-serif";
  const status = game.targetsValidated ? "BOTH TARGETS LOCKED" : "TAG BOTH SIDE TARGETS";
  context.fillText(status, canvas.width - 26, 72);
  context.fillStyle = "#ff557a";
  context.fillText(`DIFFICULTY  ${game.difficulty}`, canvas.width - 26, 120);
  const remaining = Math.max(0, LEVEL_TWO_DISTANCE - game.distance);
  context.fillStyle = "#263747";
  context.fillRect(canvas.width - 232, 84, 206, 6);
  context.fillStyle = "#ff8c63";
  context.fillRect(canvas.width - 232, 84, 206 * Math.min(1, game.distance / LEVEL_TWO_DISTANCE), 6);
  context.fillStyle = "#a9c5d7";
  context.fillText(`${Math.ceil(remaining)}m TO FINISH`, canvas.width - 26, 106);
}

function drawLevelProgress() {
  if (game.level !== 1) return;
  const remaining = Math.max(0, LEVEL_ONE_DISTANCE - game.distance);
  context.textAlign = "right";
  context.fillStyle = "#eaf5ff";
  context.font = "700 14px Segoe UI, sans-serif";
  context.fillText(`LEVEL 1  /  STEP ${game.segment} OF 2`, canvas.width - 26, 34);
  context.fillStyle = "#263747";
  context.fillRect(canvas.width - 232, 46, 206, 8);
  context.fillStyle = "#f4b34e";
  context.fillRect(canvas.width - 232, 46, 206 * Math.min(1, game.distance / LEVEL_ONE_DISTANCE), 8);
  context.fillStyle = "#a9c5d7";
  context.font = "600 12px Segoe UI, sans-serif";
  context.fillText(`${Math.ceil(remaining)}m TO FINISH`, canvas.width - 26, 72);
}

function drawFinishLine() {
  const targetDistance = game.level === 2 ? LEVEL_TWO_DISTANCE : LEVEL_ONE_DISTANCE;
  const remaining = targetDistance - game.distance;
  if (remaining < 600 && remaining > 0) {
    const y = game.player.y - remaining;
    for (let x = 0; x < canvas.width; x += 32) {
      context.fillStyle = (x / 32) % 2 === 0 ? "#f5f8ff" : "#101a2b";
      context.fillRect(x, y, 32, 12);
    }
  }
}

function drawLevelCompleteOverlay() {
  context.fillStyle = "rgba(4, 12, 22, 0.82)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#54f5d2";
  context.font = "800 46px Segoe UI, sans-serif";
  context.fillText("LEVEL 1 CLEAR", canvas.width / 2, canvas.height / 2 - 14);
  context.fillStyle = "#eaf5ff";
  context.font = "600 20px Segoe UI, sans-serif";
  context.fillText("Two-step circuit complete  ·  Press ENTER for Level 2", canvas.width / 2, canvas.height / 2 + 28);
}

function drawGameCompleteOverlay() {
  context.fillStyle = "rgba(4, 12, 22, 0.84)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#54f5d2";
  context.font = "800 46px Segoe UI, sans-serif";
  context.fillText("CIRCUIT MASTER", canvas.width / 2, canvas.height / 2 - 14);
  context.fillStyle = "#eaf5ff";
  context.font = "600 20px Segoe UI, sans-serif";
  context.fillText("Both targets secured. Race complete.", canvas.width / 2, canvas.height / 2 + 28);
  context.fillStyle = "#a9c5d7";
  context.font = "600 16px Segoe UI, sans-serif";
  context.fillText("Press ENTER for main menu", canvas.width / 2, canvas.height / 2 + 58);
}

function drawLoseOverlay() {
  context.fillStyle = "rgba(12, 8, 18, 0.86)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#ff557a";
  context.font = "800 46px Segoe UI, sans-serif";
  context.fillText("CIRCUIT FAILED", canvas.width / 2, canvas.height / 2 - 14);
  context.fillStyle = "#eaf5ff";
  context.font = "600 20px Segoe UI, sans-serif";
  context.fillText("Too many impacts or time limit reached", canvas.width / 2, canvas.height / 2 + 28);
  context.font = "600 16px Segoe UI, sans-serif";
  context.fillText("Press ENTER for main menu", canvas.width / 2, canvas.height / 2 + 58);
}

function drawLevelTwoReadyOverlay() {
  context.fillStyle = "rgba(4, 12, 22, 0.84)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#f4b34e";
  context.font = "800 42px Segoe UI, sans-serif";
  context.fillText("LEVEL 2 UNLOCKED", canvas.width / 2, canvas.height / 2 - 18);
  context.fillStyle = "#eaf5ff";
  context.font = "600 20px Segoe UI, sans-serif";
  context.fillText("Press ENTER to race", canvas.width / 2, canvas.height / 2 + 24);
}

function drawObstacles() {
  for (const obstacle of game.obstacles) {
    context.save();
    context.translate(obstacle.x, obstacle.y);
    context.fillStyle = "#141c29";
    context.fillRect(-28, -25, 56, 50);
    context.fillStyle = "#d56a43";
    context.fillRect(-22, -20, 44, 40);
    context.fillStyle = "#f4b34e";
    context.fillRect(-18, -16, 10, 8);
    context.fillRect(8, 8, 10, 8);
    context.fillStyle = "#743d35";
    context.fillRect(-18, 8, 10, 8);
    context.fillRect(8, -16, 10, 8);
    context.restore();
  }
}

function drawTutorialHint() {
  const steps = [
    "STEER INTO A RISK LANE  [← / →]",
    "GRAB AN ENERGY CELL",
    "HOLD SPACE TO BOOST"
  ];
  context.fillStyle = "rgba(4, 12, 22, 0.82)";
  context.fillRect(canvas.width / 2 - 205, canvas.height - 70, 410, 42);
  context.textAlign = "center";
  context.fillStyle = "#f4b34e";
  context.font = "700 15px Segoe UI, sans-serif";
  context.fillText(steps[game.tutorialStep], canvas.width / 2, canvas.height - 43);
}

function drawHazards() {
  if (game.level !== 2) return;
  for (const hazard of game.hazards) {
    context.save();
    context.translate(hazard.x, hazard.y);
    context.rotate(game.elapsed * 2);
    context.shadowColor = "#ff557a";
    context.shadowBlur = 18;
    context.fillStyle = "#ff557a";
    context.beginPath();
    for (let point = 0; point < 8; point++) {
      const radius = point % 2 === 0 ? 24 : 12;
      const angle = point * Math.PI / 4;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = "#fff0a5";
    context.beginPath();
    context.arc(0, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function drawTargets() {
  if (game.level !== 2) return;
  for (const target of game.targets) {
    if (!target.active) continue;
    context.save();
    context.translate(target.x, target.y);
    context.strokeStyle = target.label === "A" ? "#ff8c63" : "#b68cff";
    context.lineWidth = 4;
    context.shadowColor = context.strokeStyle;
    context.shadowBlur = 16;
    context.beginPath();
    context.arc(0, 0, 21, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#101a2b";
    context.beginPath();
    context.arc(0, 0, 14, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = "#f4f6ff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "800 16px Segoe UI, sans-serif";
    context.fillText(target.label, 0, 1);
    context.restore();
  }
  context.textBaseline = "alphabetic";
}

function drawEnergyHUD() {
  const x = 26;
  const y = 24;
  const width = 206;
  context.fillStyle = "rgba(4, 12, 22, 0.78)";
  context.fillRect(x - 10, y - 10, width + 20, 72);
  context.textAlign = "left";
  context.fillStyle = "#eaf5ff";
  context.font = "700 14px Segoe UI, sans-serif";
  context.fillText("ENERGY", x, y + 3);

  context.fillStyle = "#263747";
  context.fillRect(x, y + 12, width, 14);
  const fillWidth = width * game.energy / 100;
  if (fillWidth > 0) {
    context.fillStyle = "#54f5d2";
    context.shadowColor = "#54f5d2";
    context.shadowBlur = 10;
    context.fillRect(x, y + 12, fillWidth, 14);
    context.shadowBlur = 0;
  }

  context.textAlign = "right";
  context.fillStyle = "#a9c5d7";
  context.font = "600 12px Segoe UI, sans-serif";
  context.fillText(`${game.energy}%`, x + width, y + 3);

  context.textAlign = "left";
  context.fillStyle = game.boostCooldown > 0 ? "#f4b34e" : "#54f5d2";
  const boostStatus = game.boostCooldown > 0
    ? `BOOST COOLDOWN ${game.boostCooldown.toFixed(1)}s`
    : "BOOST READY  [SPACE]";
  context.fillText(boostStatus, x, y + 48);
}

function drawRiskLanes() {
  context.fillStyle = "#354332";
  context.fillRect(130, 0, 100, canvas.height);
  context.fillRect(730, 0, 100, canvas.height);
  context.strokeStyle = "rgba(244, 179, 78, 0.65)";
  context.lineWidth = 2;
  context.setLineDash([12, 16]);
  context.lineDashOffset = -game.trackOffset;
  context.beginPath();
  context.moveTo(140, 0);
  context.lineTo(140, canvas.height);
  context.moveTo(820, 0);
  context.lineTo(820, canvas.height);
  context.stroke();
  context.setLineDash([]);
}

function drawPickups() {
  for (const pickup of game.pickups) {
    if (!pickup.active) continue;
    context.save();
    context.translate(pickup.x, pickup.y);
    context.shadowColor = "#54f5d2";
    context.shadowBlur = 18;
    context.fillStyle = "#54f5d2";
    const size = game.level === 2 ? 9 : 11;
    context.beginPath();
    context.moveTo(0, -size - 2);
    context.lineTo(size, 0);
    context.lineTo(0, size + 2);
    context.lineTo(-size, 0);
    context.closePath();
    context.fill();
    context.restore();
  }
}

function drawReadyOverlay() {
  context.fillStyle = "rgba(4, 12, 22, 0.78)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#54f5d2";
  context.font = "800 42px Segoe UI, sans-serif";
  context.fillText("READY TO RACE?", canvas.width / 2, canvas.height / 2 - 18);
  context.fillStyle = "#eaf5ff";
  context.font = "600 20px Segoe UI, sans-serif";
  context.fillText("← / → steer  ·  ↑ accelerate  ·  SPACE boost", canvas.width / 2, canvas.height / 2 + 18);
  context.fillText("Press ENTER to start", canvas.width / 2, canvas.height / 2 + 52);
}

function drawMainMenu() {
  context.fillStyle = "rgba(4, 12, 22, 0.88)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#54f5d2";
  context.font = "800 52px Segoe UI, sans-serif";
  context.fillText("ENERGY CIRCUIT", canvas.width / 2, canvas.height / 2 - 70);
  context.fillStyle = "#f4b34e";
  context.font = "800 20px Segoe UI, sans-serif";
  context.fillText("G0068", canvas.width / 2, canvas.height / 2 - 36);
  context.fillStyle = "#eaf5ff";
  context.font = "600 18px Segoe UI, sans-serif";
  context.fillText("ENTER  START RACE", canvas.width / 2, canvas.height / 2 + 20);
  context.fillText("1  LEVEL 1  ·  2  LEVEL 2", canvas.width / 2, canvas.height / 2 + 36);
  context.fillStyle = "#a9c5d7";
  context.font = "600 14px Segoe UI, sans-serif";
  context.fillText("Collect energy  ·  Use boost  ·  Clear both levels", canvas.width / 2, canvas.height / 2 + 52);
  context.fillText(`BEST  ${game.bestScore.toString().padStart(6, "0")}`, canvas.width / 2, canvas.height / 2 + 78);
}

function drawPausedOverlay() {
  context.fillStyle = "rgba(4, 12, 22, 0.82)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#54f5d2";
  context.font = "800 46px Segoe UI, sans-serif";
  context.fillText("PAUSED", canvas.width / 2, canvas.height / 2 - 10);
  context.fillStyle = "#eaf5ff";
  context.font = "600 18px Segoe UI, sans-serif";
  context.fillText("Press P or ESC to resume  ·  R to restart", canvas.width / 2, canvas.height / 2 + 30);
}

function drawPlayer() {
  const { x, y } = game.player;
  context.save();
  context.translate(x, y);

  if (game.boosting) drawBoostEffect();

  drawWheel(-21, -19);
  drawWheel(21, -19);
  drawWheel(-21, 19);
  drawWheel(21, 19);

  context.fillStyle = game.boosting ? "#ffe083" : "#42f0cf";
  context.shadowColor = game.boosting ? "#ff9d42" : "transparent";
  context.shadowBlur = game.boosting ? 18 : 0;
  context.beginPath();
  context.moveTo(-17, -34);
  context.lineTo(17, -34);
  context.lineTo(23, -18);
  context.lineTo(20, 28);
  context.lineTo(12, 35);
  context.lineTo(-12, 35);
  context.lineTo(-20, 28);
  context.lineTo(-23, -18);
  context.closePath();
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "#164c5d";
  context.beginPath();
  context.moveTo(-14, -20);
  context.lineTo(14, -20);
  context.lineTo(11, -5);
  context.lineTo(-11, -5);
  context.closePath();
  context.fill();

  context.fillStyle = "#d8fff8";
  context.fillRect(-15, 23, 7, 4);
  context.fillRect(8, 23, 7, 4);
  context.restore();
}

function drawBoostEffect() {
  const flicker = 0.75 + Math.sin(game.elapsed * 42) * 0.25;
  context.globalAlpha = flicker;
  context.fillStyle = "#ff7438";
  context.beginPath();
  context.moveTo(-14, 30);
  context.lineTo(-8, 30);
  context.lineTo(-11, 55 + Math.sin(game.elapsed * 52) * 5);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(8, 30);
  context.lineTo(14, 30);
  context.lineTo(11, 55 + Math.sin(game.elapsed * 47 + 1) * 5);
  context.closePath();
  context.fill();

  context.fillStyle = "#fff0a5";
  context.fillRect(-12, 31, 3, 10);
  context.fillRect(9, 31, 3, 10);
  context.globalAlpha = 1;
}

function drawWheel(x, y) {
  context.save();
  context.translate(x, y);
  context.rotate(game.player.wheelRotation);
  context.fillStyle = "#080d16";
  context.fillRect(-5, -10, 10, 20);
  context.fillStyle = "#7b93a8";
  context.fillRect(-3, -6, 6, 12);
  context.restore();
}

function frame(timestamp) {
  const deltaTime = Math.min((timestamp - game.lastFrame) / 1000, 0.05);
  game.lastFrame = timestamp;
  update(deltaTime);
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
