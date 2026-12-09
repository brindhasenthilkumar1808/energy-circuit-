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
  context.fillStyle = "#09131f";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const roadLeft = 240;
  const roadWidth = 480;
  context.fillStyle = "#202c3b";
  context.fillRect(roadLeft, 0, roadWidth, canvas.height);

  context.fillStyle = "#40e9ce";
  context.fillRect(roadLeft - 4, 0, 4, canvas.height);
  context.fillRect(roadLeft + roadWidth, 0, 4, canvas.height);

  context.strokeStyle = "rgba(228, 243, 255, 0.6)";
  context.lineWidth = 3;
  context.setLineDash([34, 30]);
  context.lineDashOffset = -(game.elapsed * 150) % 64;
  context.beginPath();
  context.moveTo(canvas.width / 2, 0);
  context.lineTo(canvas.width / 2, canvas.height);
  context.stroke();
  context.setLineDash([]);

  context.fillStyle = "#142a30";
  context.fillRect(0, 0, roadLeft - 4, canvas.height);
  context.fillRect(roadLeft + roadWidth + 4, 0, canvas.width, canvas.height);
}

function frame(timestamp) {
  const deltaTime = Math.min((timestamp - game.lastFrame) / 1000, 0.05);
  game.lastFrame = timestamp;
  update(deltaTime);
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
