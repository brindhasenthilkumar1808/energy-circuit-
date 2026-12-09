"use strict";

const canvas = document.querySelector("#game");
const context = canvas.getContext("2d");

context.fillStyle = "#101a2b";
context.fillRect(0, 0, canvas.width, canvas.height);
context.fillStyle = "#54f5d2";
context.font = "700 24px Segoe UI, sans-serif";
context.textAlign = "center";
context.fillText("PROJECT SETUP COMPLETE", canvas.width / 2, canvas.height / 2);
