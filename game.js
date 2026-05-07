const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const bgMusic = document.getElementById("bgMusic");
const sfxGameOver = document.getElementById("sfxGameOver");

let currentUsername = "";
let isLoggedIn = false;
let authMode = "login";

let currentSeason = "spring";
let gameRunning = false;
let gameStarted = false;
let score = 0;
let frameCount = 0;
let spacePressed = false;

const BIRD_DEFAULT_WIDTH = 75;
const BIRD_DEFAULT_HEIGHT = 55;
const GRAVITY = 0.15;
const JUMP_STRENGTH = -4.5;
const CONTINUOUS_THRUST = -0.35;
const PIPE_SPEED = 2.5;
const PIPE_GAP = 300;
const PIPE_SPAWN_INTERVAL = 120;

let bird = {
  x: 0,
  y: 0,
  velocity: 0,
  width: BIRD_DEFAULT_WIDTH,
  height: BIRD_DEFAULT_HEIGHT,
  rotation: 0,
};

let pipes = [];

const images = {};
const IMAGE_SOURCES = {
  spring: "spring.png",
  autumn: "autumn.png",
  winter: "winter.png",
  bird_up: "bird_atas.png",
  bird_down: "bird_bawah.png",
};

const SEASONS_COLOR = {
  spring: {
    pipe: "#138b25ff",
    pipeDark: "#276521ff",
    pipeHighlight: "#5fa02dff",
  },
  autumn: {
    pipe: "#C0581A",
    pipeDark: "#8B4513",
    pipeHighlight: "#E07B3A",
  },
  winter: {
    pipe: "#6B7785",
    pipeDark: "#4B5563",
    pipeHighlight: "#94A3B8",
  },
};

function loadImages() {
  let loadedCount = 0;
  const total = Object.keys(IMAGE_SOURCES).length;

  for (const key in IMAGE_SOURCES) {
    images[key] = new Image();
    images[key].onload = () => {
      loadedCount++;
      if (key.includes("bird")) {
        bird.width = BIRD_DEFAULT_WIDTH;
        bird.height = BIRD_DEFAULT_HEIGHT;
      }
    };
    images[key].src = IMAGE_SOURCES[key];
  }
}
loadImages();

function toggleAuthMode(mode) {
  authMode = mode;

  document.getElementById("authTitle").textContent =
    mode === "login" ? "Masuk untuk melanjutkan:" : "Daftar Akun Baru:";
  document.getElementById("submitAuthButton").textContent =
    mode === "login" ? "MASUK" : "DAFTAR";

  const usernameInputEl = document.getElementById("usernameInput");
  if (mode === "register") {
    usernameInputEl.classList.remove("hidden-auth-input");
  } else {
    usernameInputEl.classList.add("hidden-auth-input");
  }

  document
    .getElementById("loginButton")
    .classList.toggle("active-auth", mode === "login");
  document
    .getElementById("registerButton")
    .classList.toggle("active-auth", mode === "register");

  document
    .getElementById("loginButton")
    .classList.toggle("secondaryAuthButton", mode !== "login");
  document
    .getElementById("registerButton")
    .classList.toggle("secondaryAuthButton", mode !== "register");

  document.getElementById("authError").classList.add("hidden");
}

function submitAuth() {
  const username = document.getElementById("usernameInput").value || "";
  const email = document.getElementById("emailInput").value || "";
  const password = document.getElementById("passwordInput").value || "";

  const errorEl = document.getElementById("authError");
  let dataToSend = { action: authMode, email, password };

  errorEl.classList.add("hidden");

  if (authMode === "register") {
    dataToSend.username = username;
    if (username.length < 3) {
      errorEl.textContent = "Nama pengguna minimal 3 karakter.";
      errorEl.classList.remove("hidden");
      return;
    }
  }

  if (email.length < 5 || password.length < 5) {
    errorEl.textContent = "Email/Password minimal 5 karakter.";
    errorEl.classList.remove("hidden");
    return;
  }

  fetch("auth.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dataToSend),
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.success) {
        isLoggedIn = true;
        currentUsername = data.username;
        updateUIForUser(currentUsername);
      } else {
        errorEl.textContent = data.message;
        errorEl.classList.remove("hidden");
      }
    })
    .catch((error) => {
      errorEl.textContent = "Terjadi kesalahan koneksi server.";
      errorEl.classList.remove("hidden");
      console.error("Fetch Error:", error);
    });
}

function handleLogout() {
  fetch("auth.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "logout" }),
  })
    .then(() => {
      isLoggedIn = false;
      currentUsername = "";
      updateUIForGuest();
    })
    .catch((error) => console.error("Logout error:", error));
}

function updateUIForUser(username) {
  document.getElementById("welcomeMessage").textContent =
    `Selamat Datang, ${username}!`;

  document.getElementById("authSection").classList.add("hidden");
  document.getElementById("gameMenuSection").classList.remove("hidden");
  document.getElementById("authError").classList.add("hidden");

  playBgMusic();
}

function updateUIForGuest() {
  isLoggedIn = false;
  currentUsername = "";
  document.getElementById("emailInput").value = "";
  document.getElementById("passwordInput").value = "";
  document.getElementById("usernameInput").value = "";

  document.getElementById("usernameInput").classList.add("hidden-auth-input");
  document.getElementById("authSection").classList.remove("hidden");
  document.getElementById("gameMenuSection").classList.add("hidden");
  document.getElementById("leaderboardScreen").classList.add("hidden");

  toggleAuthMode("login");

  stopGameOverMusic();
  bgMusic.pause();
}

function saveHighScore(newScore) {
  fetch("score.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "save", score: newScore }),
  })
    .then((response) => response.json())
    .then((data) => {
      const highScoreMessageEl = document.getElementById("highScoreMessage");
      if (data.success && data.new_high_score) {
        highScoreMessageEl.textContent = "REKOR BARU!";

        highScoreMessageEl.classList.remove("hidden");
      } else if (data.success) {
        highScoreMessageEl.classList.add("hidden");
      } else {
        highScoreMessageEl.textContent = `Gagal simpan skor: ${data.message}`;

        highScoreMessageEl.classList.remove("hidden");
        console.error("Gagal menyimpan skor:", data.message);
      }
    })
    .catch((error) => console.error("Error saat kirim skor:", error));
}

function showLeaderboard() {
  document.getElementById("menuScreen").classList.add("hidden");
  document.getElementById("leaderboardScreen").classList.remove("hidden");

  renderLeaderboard();
}

function renderLeaderboard() {
  const tableBody = document.querySelector("#leaderboardTable tbody");
  tableBody.innerHTML = '<tr><td colspan="3">Memuat data...</td></tr>';

  fetch("score.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "get_leaderboard" }),
  })
    .then((response) => response.json())
    .then((data) => {
      tableBody.innerHTML = "";

      if (data.success && data.leaderboard.length > 0) {
        data.leaderboard.forEach((entry, index) => {
          const row = tableBody.insertRow();
          row.insertCell().textContent = index + 1;
          row.insertCell().textContent = entry.username;
          row.insertCell().textContent = entry.high_score;

          if (isLoggedIn && entry.username === currentUsername) {
            row.style.backgroundColor = "rgba(255, 140, 0, 0.2)";
          }
        });
      } else if (data.success) {
        tableBody.innerHTML =
          '<tr><td colspan="3">Belum ada skor yang tercatat.</td></tr>';
      } else {
        tableBody.innerHTML = `<tr><td colspan="3">Error: ${data.message}</td></tr>`;
      }
    })
    .catch((error) => {
      tableBody.innerHTML =
        '<tr><td colspan="3">Gagal memuat leaderboard karena masalah koneksi.</td></tr>';
      console.error("Error saat ambil leaderboard:", error);
    });
}

function initializeGame() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  // posisi awal burung
  bird.x = canvas.width * 0.15;
  bird.y = canvas.height * 0.5;
  bird.velocity = 0;
  bird.rotation = 0;

  pipes = [];
  score = 0;
  frameCount = 0;
  spacePressed = false;
  gameStarted = false;
  gameRunning = true;

  gameLoop();
}

function createPipe() {
  const minTop = canvas.height * 0.15;
  const maxTop = canvas.height - PIPE_GAP - minTop;
  const topHeight = Math.random() * (maxTop - minTop) + minTop;

  pipes.push({
    x: canvas.width + 50,
    topHeight: topHeight,
    bottomY: topHeight + PIPE_GAP,
    width: 80,
    scored: false,
  });
}

function updatePhysics() {
  if (spacePressed) {
    bird.velocity += CONTINUOUS_THRUST;
    if (bird.velocity < JUMP_STRENGTH) bird.velocity = JUMP_STRENGTH;
  }

  bird.velocity += GRAVITY;
  bird.y += bird.velocity;

  bird.rotation = Math.min(Math.max(bird.velocity * 0.05, -0.5), 0.8);

  for (const p of pipes) {
    p.x -= PIPE_SPEED;

    if (!p.scored && p.x + p.width < bird.x) {
      score++;
      p.scored = true;
    }
  }

  pipes = pipes.filter((p) => p.x > -p.width - 50);

  if (frameCount > 60 && frameCount % PIPE_SPAWN_INTERVAL === 0) {
    createPipe();
  }
}

function checkCollision() {
  if (bird.width <= 1) return false;

  const topEdge = bird.y - bird.height / 2;
  const bottomEdge = bird.y + bird.height / 2;

  if (bottomEdge >= canvas.height || topEdge <= 0) return true;

  const hitBoxX = 10;
  const hitBoxY = 10;

  for (const p of pipes) {
    if (
      bird.x + bird.width / 2 - hitBoxX > p.x &&
      bird.x - bird.width / 2 + hitBoxX < p.x + p.width
    ) {
      if (topEdge + hitBoxY < p.topHeight || bottomEdge - hitBoxY > p.bottomY) {
        return true;
      }
    }
  }
  return false;
}

function gameLoop() {
  if (!gameRunning) return;

  if (gameStarted) {
    updatePhysics();

    if (checkCollision()) {
      gameOver();
      return;
    }
  } else {
    bird.y = canvas.height * 0.5 + Math.sin(Date.now() / 300) * 5;
  }

  frameCount++;
  drawScene();
  requestAnimationFrame(gameLoop);
}

function jump() {
  if (!gameRunning) return;
  if (!gameStarted) gameStarted = true;

  if (bird.velocity > 0) bird.velocity = JUMP_STRENGTH * 0.5;
}

function drawBackground() {
  const bg = images[currentSeason];
  if (bg && bg.complete) {
    ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#87CEEB";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function drawBird() {
  let img =
    bird.velocity < 0 || spacePressed ? images.bird_up : images.bird_down;

  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.rotation);

  if (img && img.complete) {
    ctx.drawImage(
      img,
      -bird.width / 2,
      -bird.height / 2,
      bird.width,
      bird.height,
    );
  } else {
    ctx.fillStyle = "gold";
    ctx.fillRect(-20, -20, 40, 40);
  }
  ctx.restore();
}

function drawPipe(x, y, width, height) {
  const colors = SEASONS_COLOR[currentSeason];
  let grad = ctx.createLinearGradient(x, 0, x + width, 0);
  grad.addColorStop(0, colors.pipeDark);
  grad.addColorStop(0.5, colors.pipe);
  grad.addColorStop(1, colors.pipeDark);

  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);

  ctx.lineWidth = 3;
  ctx.strokeStyle = "#000";
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = colors.pipeHighlight;
  ctx.fillRect(x + 10, y, 10, height);
}

function drawPipes() {
  for (const p of pipes) {
    drawPipe(p.x, 0, p.width, p.topHeight);

    ctx.fillStyle = SEASONS_COLOR[currentSeason].pipe;
    ctx.fillRect(p.x - 5, p.topHeight - 30, p.width + 10, 30);
    ctx.strokeRect(p.x - 5, p.topHeight - 30, p.width + 10, 30);

    const botHeight = canvas.height - p.bottomY;
    drawPipe(p.x, p.bottomY, p.width, botHeight);

    ctx.fillStyle = SEASONS_COLOR[currentSeason].pipe;
    ctx.fillRect(p.x - 5, p.bottomY, p.width + 10, 30);
    ctx.strokeRect(p.x - 5, p.bottomY, p.width + 10, 30);
  }
}

function drawUI() {
  if (gameRunning) {
    ctx.fillStyle = "#fff";
    ctx.font = "900 40px Fredoka, sans-serif";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 5;
    ctx.strokeText(score, canvas.width / 2 - 10, 80);
    ctx.fillText(score, canvas.width / 2 - 10, 80);
  }
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  drawPipes();
  drawBird();
  drawUI();
}

function selectSeason(season) {
  currentSeason = season;
  document
    .querySelectorAll(".seasonCard")
    .forEach((c) => c.classList.remove("selected"));
  document.getElementById(season + "Card").classList.add("selected");
}

function checkLoginStatus() {
  fetch("auth.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "status" }),
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.isLoggedIn) {
        isLoggedIn = true;
        currentUsername = data.username;
        updateUIForUser(currentUsername);
      } else {
        updateUIForGuest();
      }
    })
    .catch((error) => {
      console.error("Gagal memeriksa status login:", error);
      updateUIForGuest();
    });
}

function startGame() {
  if (!isLoggedIn) {
    alert("Anda harus login untuk memulai petualangan!");
    return;
  }

  document.getElementById("menuScreen").classList.add("hidden");
  document.getElementById("gameScreen").classList.remove("hidden");
  document.getElementById("gameOver").classList.add("hidden");
  document.getElementById("highScoreMessage").classList.add("hidden");

  playBgMusic();

  initializeGame();
}

function backToMenu() {
  document.getElementById("gameScreen").classList.add("hidden");
  document.getElementById("leaderboardScreen").classList.add("hidden");
  document.getElementById("menuScreen").classList.remove("hidden");
  document.getElementById("gameOver").classList.add("hidden");
  document.getElementById("highScoreMessage").classList.add("hidden");
  gameRunning = false;

  stopGameOverMusic();
  if (isLoggedIn) {
    playBgMusic();
  } else {
    bgMusic.pause();
  }
}

function restartGame() {
  document.getElementById("gameOver").classList.add("hidden");
  document.getElementById("highScoreMessage").classList.add("hidden");

  stopGameOverMusic();
  playBgMusic();

  initializeGame();
}

function gameOver() {
  gameRunning = false;

  bgMusic.pause();
  sfxGameOver.currentTime = 0;
  sfxGameOver.play().catch((e) => console.log("Audio error:", e));

  document.getElementById("finalScore").textContent = `Skor Anda: ${score}`;

  if (isLoggedIn) {
    saveHighScore(score);
  } else {
    const highScoreMessageEl = document.getElementById("highScoreMessage");
    highScoreMessageEl.textContent = "Skor tidak disimpan (Anda belum login)";
    highScoreMessageEl.classList.remove("hidden");
  }

  document.getElementById("gameOver").classList.remove("hidden");
}

bgMusic.volume = 1;
sfxGameOver.volume = 0.7;

function playBgMusic() {
  sfxGameOver.pause();
  sfxGameOver.currentTime = 0;

  if (bgMusic.paused) {
    bgMusic.play().catch((error) => {
      console.log("Autoplay prevented. Music will start on click.");
    });
  }
}

function stopGameOverMusic() {
  sfxGameOver.pause();
  sfxGameOver.currentTime = 0;
}

document.addEventListener(
  "click",
  () => {
    if (
      bgMusic.paused &&
      !document.getElementById("gameScreen").classList.contains("hidden")
    ) {
      bgMusic.play().catch(() => {});
    }
  },
  { once: true },
);

function handleInput(e) {
  if (e.type === "keydown" && e.code !== "Space") return;
  if (e.type === "keydown") e.preventDefault();

  if (!spacePressed) {
    jump();
    spacePressed = true;
  }
}

function stopInput(e) {
  if (e.type === "keyup" && e.code !== "Space") return;
  spacePressed = false;
}

document.addEventListener("keydown", handleInput);
document.addEventListener("keyup", stopInput);
canvas.addEventListener("mousedown", handleInput);
canvas.addEventListener("mouseup", stopInput);
canvas.addEventListener(
  "touchstart",
  (e) => {
    e.preventDefault();
    handleInput(e);
  },
  { passive: false },
);
canvas.addEventListener("touchend", stopInput);

window.addEventListener("resize", () => {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
});

document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("loginButton")
    .addEventListener("click", () => toggleAuthMode("login"));
  document
    .getElementById("registerButton")
    .addEventListener("click", () => toggleAuthMode("register"));
  document
    .getElementById("submitAuthButton")
    .addEventListener("click", submitAuth);

  document.getElementById("startButton").addEventListener("click", startGame);
  document
    .getElementById("leaderboardButton")
    .addEventListener("click", showLeaderboard);
  document
    .getElementById("logoutButton")
    .addEventListener("click", handleLogout);

  document.querySelectorAll(".seasonCard").forEach((card) => {
    card.addEventListener("click", function () {
      const season = this.getAttribute("data-season");
      selectSeason(season);
    });
  });

  document
    .getElementById("backToMenuBtn1")
    .addEventListener("click", backToMenu);
  document.getElementById("menuBtn").addEventListener("click", backToMenu);
  document.getElementById("restartBtn").addEventListener("click", restartGame);

  checkLoginStatus();
});
