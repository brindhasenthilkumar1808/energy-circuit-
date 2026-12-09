"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");

const game = {
  lastFrame: 0,
  elapsed: 0,
  running: true,
  player: { x: 480, y: 465 }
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

  drawPlayer();
}

function drawPlayer() {
  const { x, y } = game.player;
  context.save();
  context.translate(x, y);

  context.fillStyle = "#080d16";
  context.fillRect(-25, -28, 8, 20);
  context.fillRect(17, -28, 8, 20);
  context.fillRect(-25, 12, 8, 20);
  context.fillRect(17, 12, 8, 20);

  context.fillStyle = "#42f0cf";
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

function frame(timestamp) {
  const deltaTime = Math.min((timestamp - game.lastFrame) / 1000, 0.05);
  game.lastFrame = timestamp;
  update(deltaTime);
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
