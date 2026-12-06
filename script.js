const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#start-button");
const statusText = document.querySelector("#game-status");
const keys = new Set();
const pressed = new Set();

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const WORLD_WIDTH = 2800;
const GROUND_Y = 460;
const GRAVITY = 1750;

const platforms = [
  { x: 300, y: 375, w: 150, h: 16 },
  { x: 565, y: 320, w: 160, h: 16 },
  { x: 850, y: 390, w: 190, h: 16 },
  { x: 1190, y: 345, w: 170, h: 16 },
  { x: 1490, y: 295, w: 190, h: 16 },
  { x: 1810, y: 370, w: 190, h: 16 },
  { x: 2170, y: 325, w: 180, h: 16 },
];

const shardSpots = [
  { x: 365, y: 330 },
  { x: 625, y: 275 },
  { x: 935, y: 345 },
  { x: 1260, y: 300 },
  { x: 1580, y: 250 },
  { x: 1900, y: 325 },
  { x: 2240, y: 280 },
  { x: 2490, y: 420 },
];

let player;
let enemies;
let shards;
let cameraX = 0;
let gameState = "ready";
let lastTime = 0;
let elapsed = 0;
let collected = 0;
let lives = 3;
let shake = 0;

function resetGame() {
  player = {
    x: 70,
    y: GROUND_Y - 48,
    w: 34,
    h: 48,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    attackTimer: 0,
    attackCooldown: 0,
    invulnerable: 0,
    walkTime: 0,
  };
  enemies = [
    { x: 500, y: GROUND_Y - 34, w: 34, h: 34, min: 480, max: 680, dir: 1, alive: true },
    { x: 1080, y: GROUND_Y - 34, w: 34, h: 34, min: 1060, max: 1160, dir: -1, alive: true },
    { x: 1700, y: GROUND_Y - 34, w: 34, h: 34, min: 1690, max: 1780, dir: 1, alive: true },
    { x: 2050, y: GROUND_Y - 34, w: 34, h: 34, min: 2030, max: 2140, dir: -1, alive: true },
    { x: 2400, y: GROUND_Y - 34, w: 34, h: 34, min: 2380, max: 2490, dir: 1, alive: true },
  ];
  shards = shardSpots.map((shard) => ({ ...shard, collected: false }));
  cameraX = 0;
  elapsed = 0;
  collected = 0;
  lives = 3;
  shake = 0;
  updateHud();
}

function updateHud() {
  document.querySelector("#lives").textContent = String(lives);
  document.querySelector("#shards").textContent = `${collected} / 5`;
  document.querySelector("#distance").textContent = `${Math.max(0, Math.floor(player.x / 10))} m`;
}

function startGame() {
  resetGame();
  gameState = "running";
  overlay.hidden = true;
  statusText.textContent = "クリスタルを集めてゲートへ！";
  lastTime = performance.now();
}

function finishGame(won) {
  gameState = won ? "won" : "lost";
  overlay.hidden = false;
  document.querySelector("#overlay-eyebrow").textContent = won ? "MISSION COMPLETE" : "GAME OVER";
  document.querySelector("#overlay-title").textContent = won ? "ゲートに到着！" : "もう一度チャレンジ。";
  document.querySelector("#overlay-copy").textContent = won
    ? `クリスタルを ${collected} 個集めた！見事なランだったね。`
    : "ジャンプと攻撃を使って、もう一度ゲートを目指そう。";
  startButton.innerHTML = 'もう一度プレイ <span aria-hidden="true">↻</span>';
  startButton.focus();
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function update(dt) {
  elapsed += dt;
  const move = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
  const speed = 280;
  player.vx = move * speed;
  if (move) {
    player.facing = move;
    player.walkTime += dt * 12;
  }

  if (pressed.has("jump") && player.grounded) {
    player.vy = -640;
    player.grounded = false;
  }
  if (pressed.has("attack") && player.attackCooldown <= 0) {
    player.attackTimer = 0.22;
    player.attackCooldown = 0.38;
  }
  pressed.clear();

  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.vy += GRAVITY * dt;
  const previousBottom = player.y + player.h;
  player.x = Math.max(0, Math.min(WORLD_WIDTH - player.w, player.x + player.vx * dt));
  player.y += player.vy * dt;
  player.grounded = false;

  if (player.y + player.h >= GROUND_Y) {
    player.y = GROUND_Y - player.h;
    player.vy = 0;
    player.grounded = true;
  }
  for (const platform of platforms) {
    const crossedTop = previousBottom <= platform.y && player.y + player.h >= platform.y;
    const overlapsPlatform = player.x + player.w > platform.x && player.x < platform.x + platform.w;
    if (player.vy >= 0 && crossedTop && overlapsPlatform) {
      player.y = platform.y - player.h;
      player.vy = 0;
      player.grounded = true;
    }
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.x += enemy.dir * 72 * dt;
    if (enemy.x < enemy.min || enemy.x + enemy.w > enemy.max) enemy.dir *= -1;

    const attackBox = {
      x: player.facing === 1 ? player.x + player.w - 2 : player.x - 38,
      y: player.y + 8,
      w: 40,
      h: 30,
    };
    if (player.attackTimer > 0 && rectsOverlap(attackBox, enemy)) {
      enemy.alive = false;
      continue;
    }
    if (rectsOverlap(player, enemy) && player.invulnerable <= 0) {
      if (player.vy > 100 && previousBottom <= enemy.y + 12) {
        enemy.alive = false;
        player.vy = -370;
      } else {
        lives -= 1;
        player.invulnerable = 1.15;
        player.vx = -player.facing * 180;
        player.vy = -320;
        shake = 0.18;
        if (lives <= 0) {
          updateHud();
          finishGame(false);
          return;
        }
      }
    }
  }

  for (const shard of shards) {
    if (shard.collected) continue;
    const bobY = shard.y + Math.sin(elapsed * 4 + shard.x) * 5;
    if (rectsOverlap(player, { x: shard.x - 10, y: bobY - 10, w: 20, h: 20 })) {
      shard.collected = true;
      collected += 1;
    }
  }

  cameraX = Math.max(0, Math.min(WORLD_WIDTH - WIDTH, player.x - WIDTH * 0.36));
  shake = Math.max(0, shake - dt);
  updateHud();

  const atGate = player.x + player.w >= WORLD_WIDTH - 100;
  if (atGate) {
    if (collected >= 5) finishGame(true);
    else statusText.textContent = `あと ${5 - collected} 個クリスタルを集めよう！`;
  } else {
    statusText.textContent = "クリスタルを集めてゲートへ！";
  }
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#11152d");
  sky.addColorStop(0.65, "#25224c");
  sky.addColorStop(1, "#10182b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  for (let i = 0; i < 55; i += 1) {
    const x = ((i * 173 - cameraX * 0.12) % (WIDTH + 40) + WIDTH + 40) % (WIDTH + 40);
    const y = 28 + ((i * 83) % 205);
    ctx.globalAlpha = 0.35 + (i % 4) * 0.12;
    ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }
  ctx.globalAlpha = 1;

  for (let layer = 0; layer < 2; layer += 1) {
    const parallax = layer === 0 ? 0.2 : 0.38;
    const baseY = layer === 0 ? 360 : 410;
    const blockW = layer === 0 ? 95 : 70;
    for (let i = -1; i < 18; i += 1) {
      const worldX = i * (blockW + 12);
      const x = worldX - (cameraX * parallax) % (blockW + 12);
      const h = 70 + ((i * 47 + layer * 31 + 900) % 125);
      ctx.fillStyle = layer === 0 ? "#1c2040" : "#1a1e39";
      ctx.fillRect(x, baseY - h, blockW, h);
      ctx.fillStyle = layer === 0 ? "rgba(151, 117, 255, 0.2)" : "rgba(98, 244, 227, 0.15)";
      for (let wy = baseY - h + 16; wy < baseY - 8; wy += 19) {
        for (let wx = x + 12; wx < x + blockW - 8; wx += 18) {
          if (Math.floor(wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 4, 6);
        }
      }
    }
  }
}

function drawGround() {
  ctx.fillStyle = "#151a31";
  ctx.fillRect(-cameraX, GROUND_Y, WORLD_WIDTH, HEIGHT - GROUND_Y);
  ctx.fillStyle = "#4b3b83";
  ctx.fillRect(-cameraX, GROUND_Y, WORLD_WIDTH, 3);
  ctx.fillStyle = "rgba(98, 244, 227, 0.25)";
  ctx.fillRect(-cameraX, GROUND_Y, WORLD_WIDTH, 1);
  for (let x = 0; x < WORLD_WIDTH; x += 44) {
    ctx.fillStyle = "rgba(121, 135, 174, 0.13)";
    ctx.fillRect(x - cameraX, GROUND_Y + 18, 22, 2);
  }
}

function drawPlatforms() {
  for (const platform of platforms) {
    const x = platform.x - cameraX;
    ctx.fillStyle = "#28284b";
    ctx.fillRect(x, platform.y, platform.w, platform.h);
    ctx.fillStyle = "#a789ff";
    ctx.fillRect(x, platform.y, platform.w, 3);
    ctx.fillStyle = "rgba(98, 244, 227, 0.45)";
    ctx.fillRect(x + 8, platform.y + 8, platform.w - 16, 2);
  }
}

function drawShard(shard) {
  if (shard.collected) return;
  const x = shard.x - cameraX;
  const y = shard.y + Math.sin(elapsed * 4 + shard.x) * 5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.shadowColor = "#be9aff";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#d8c8ff";
  ctx.fillRect(-7, -7, 14, 14);
  ctx.fillStyle = "#9271ff";
  ctx.fillRect(-3, -3, 6, 6);
  ctx.restore();
}

function drawEnemy(enemy) {
  if (!enemy.alive) return;
  const x = enemy.x - cameraX;
  ctx.save();
  ctx.shadowColor = "#ff658e";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#f25383";
  ctx.beginPath();
  ctx.roundRect(x, enemy.y + 5, enemy.w, enemy.h - 5, 9);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#24172f";
  ctx.fillRect(x + 8, enemy.y + 14, 5, 5);
  ctx.fillRect(x + 22, enemy.y + 14, 5, 5);
  ctx.fillStyle = "#ffb0ca";
  ctx.fillRect(x + 8, enemy.y + 12, 4, 2);
  ctx.fillRect(x + 22, enemy.y + 12, 4, 2);
  ctx.restore();
}

function drawPlayer() {
  if (player.invulnerable > 0 && Math.floor(elapsed * 15) % 2 === 0) return;
  const x = player.x - cameraX;
  const y = player.y;
  const run = player.grounded && Math.abs(player.vx) > 0 ? Math.sin(player.walkTime) * 4 : 0;
  ctx.save();
  ctx.shadowColor = "#62f4e3";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#62f4e3";
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 9, 26, 34, 8);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = "#182039";
  ctx.beginPath();
  ctx.roundRect(x + 7, y, 22, 23, 8);
  ctx.fill();
  ctx.fillStyle = "#e9fbff";
  const eyeX = player.facing === 1 ? x + 21 : x + 10;
  ctx.fillRect(eyeX, y + 9, 5, 4);
  ctx.fillStyle = "#a98aff";
  ctx.fillRect(x + 6, y + 4, 22, 4);

  ctx.fillStyle = "#bf9cff";
  ctx.fillRect(x + 6, y + 40, 9, 8 + run);
  ctx.fillRect(x + 19, y + 40, 9, 8 - run);
  ctx.fillStyle = "#d9d3ff";
  ctx.fillRect(x + 4, y + 46 + run, 12, 3);
  ctx.fillRect(x + 18, y + 46 - run, 12, 3);

  if (player.attackTimer > 0) {
    const swordX = player.facing === 1 ? x + 27 : x - 20;
    ctx.shadowColor = "#fff4a8";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#fff4a8";
    ctx.save();
    ctx.translate(swordX + 10, y + 27);
    ctx.rotate(player.facing === 1 ? -0.5 : 0.5);
    ctx.fillRect(-2, -18, 4, 29);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-1, -17, 2, 22);
    ctx.restore();
  }
  ctx.restore();
}

function drawGate() {
  const x = WORLD_WIDTH - 108 - cameraX;
  ctx.save();
  ctx.shadowColor = collected >= 5 ? "#62f4e3" : "#a789ff";
  ctx.shadowBlur = collected >= 5 ? 26 : 15;
  ctx.strokeStyle = collected >= 5 ? "#62f4e3" : "#a789ff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x, GROUND_Y - 105, 58, 105, 24);
  ctx.stroke();
  ctx.fillStyle = collected >= 5 ? "rgba(98, 244, 227, 0.16)" : "rgba(167, 137, 255, 0.12)";
  ctx.fill();
  ctx.restore();
}

function render() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 5);
  drawBackground();
  drawGround();
  drawPlatforms();
  drawGate();
  shards.forEach(drawShard);
  enemies.forEach(drawEnemy);
  drawPlayer();
  ctx.restore();
}

function frame(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
  lastTime = time;
  if (gameState === "running") update(dt);
  render();
  requestAnimationFrame(frame);
}

function controlFromKey(key) {
  if (key === "ArrowLeft" || key.toLowerCase() === "a") return "left";
  if (key === "ArrowRight" || key.toLowerCase() === "d") return "right";
  if (key === " " || key === "ArrowUp" || key.toLowerCase() === "w") return "jump";
  if (key.toLowerCase() === "j") return "attack";
  return null;
}

window.addEventListener("keydown", (event) => {
  const control = controlFromKey(event.key);
  if (control) {
    event.preventDefault();
    if (!keys.has(control)) pressed.add(control);
    keys.add(control);
  }
  if ((event.key === "Enter" || event.key.toLowerCase() === "r") && gameState !== "running") startGame();
});

window.addEventListener("keyup", (event) => {
  const control = controlFromKey(event.key);
  if (control) keys.delete(control);
});

window.addEventListener("blur", () => keys.clear());
startButton.addEventListener("click", startGame);

document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  const release = () => {
    keys.delete(control);
    button.classList.remove("is-pressed");
  };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (!keys.has(control)) pressed.add(control);
    keys.add(control);
    button.classList.add("is-pressed");
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

resetGame();
requestAnimationFrame((time) => {
  lastTime = time;
  frame(time);
});
