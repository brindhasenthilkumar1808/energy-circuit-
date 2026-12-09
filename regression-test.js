"use strict";

const fs = require("fs");

const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("styles.css", "utf8");
const js = fs.readFileSync("game.js", "utf8");

const checks = [
  [html.includes('<canvas id="game"'), "Canvas element"],
  [js.includes("LEVEL_ONE_DISTANCE"), "Level 1 distance"],
  [js.includes("LEVEL_TWO_DISTANCE"), "Level 2 distance"],
  [js.includes("updatePickups"), "Energy pickups"],
  [js.includes("resolveObstacleCollisions"), "Obstacle collisions"],
  [js.includes("resolveHazardCollisions"), "Dynamic hazard collisions"],
  [js.includes("localStorage"), "Local progress"],
  [js.includes("drawPausedOverlay"), "Pause state"],
  [css.includes("@media"), "Responsive styles"]
];

const failed = checks.filter(([passed]) => !passed);
if (failed.length > 0) {
  for (const [, name] of failed) console.error(`FAIL: ${name}`);
  process.exit(1);
}

console.log(`PASS: ${checks.length} regression checks`);
