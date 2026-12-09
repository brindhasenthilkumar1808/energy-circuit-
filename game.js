"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");

const game = {
  lastFrame: 0,
  elapsed: 0,
  running: true
};

function update(deltaTime) {
  if (game.running) game.elapsed += deltaTime;
}

function render() {
  context.fillStyle = "#101a2b";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#54f5d2";
  context.font = "700 24px Segoe UI, sans-serif";
  context.textAlign = "center";
  context.fillText("ENERGY CIRCUIT", canvas.width / 2, canvas.height / 2);
}

function frame(timestamp) {
  const deltaTime = Math.min((timestamp - game.lastFrame) / 1000, 0.05);
  game.lastFrame = timestamp;
  update(deltaTime);
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
