const birthdayGirl = "Алина";
const birthdayAge = 18;

document.title = `${birthdayGirl}, с ${birthdayAge}-летием`;
document.querySelectorAll("[data-birthday-name]").forEach((node) => {
  node.textContent = birthdayGirl;
});

const steps = ["intro", "letter", "game", "final"];
const stageCounter = document.querySelector("#stageCounter");
const stageNodes = [...document.querySelectorAll(".stage")];
const progressDots = [...document.querySelectorAll(".progress-dot")];

const startQuestButton = document.querySelector("#startQuest");
const openLetterButton = document.querySelector("#openLetter");
const toGameButton = document.querySelector("#toGame");
const startGameButton = document.querySelector("#startGame");
const toFinalButton = document.querySelector("#toFinal");
const replayQuestButton = document.querySelector("#replayQuest");

const letterQuest = document.querySelector("#letterQuest");
const letterHint = document.querySelector("#letterHint");

const gameBoard = document.querySelector("#gameBoard");
const gameOverlay = document.querySelector("#gameOverlay");
const catcher = document.querySelector("#catcher");
const gameScore = document.querySelector("#gameScore");
const gameTimer = document.querySelector("#gameTimer");
const gameBest = document.querySelector("#gameBest");
const gameStatus = document.querySelector("#gameStatus");
const finalGameScore = document.querySelector("#finalGameScore");
const finalMessage = document.querySelector("#finalMessage");

const BEST_SCORE_KEY = "birthday-quest-best-score";
const GAME_DURATION = 18;
const GAME_TARGET = 67;

const questState = {
  currentStepIndex: 0,
  letterOpened: false,
  gamePlayed: false,
  gameScore: 0,
};

const itemPool = [
  { symbol: "💖", points: 2, tone: "good", weight: 3 },
  { symbol: "💌", points: 2, tone: "good", weight: 3 },
  { symbol: "🎀", points: 1, tone: "good", weight: 4 },
  { symbol: "🌹", points: 3, tone: "good", weight: 1 },
  { symbol: "⏰", points: -2, tone: "bad", weight: 3 },
];

const weightedPool = itemPool.flatMap((item) =>
  Array.from({ length: item.weight }, () => item)
);

const gameState = {
  animationId: 0,
  countdownId: 0,
  catcherX: 0,
  items: [],
  lastFrame: 0,
  running: false,
  score: 0,
  spawnDelay: 0,
  timeLeft: GAME_DURATION,
};

const savedBestScore = Number.parseInt(localStorage.getItem(BEST_SCORE_KEY) || "0", 10);
gameBest.textContent = Number.isNaN(savedBestScore) ? "0" : String(savedBestScore);

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function partyMode(enabled) {
  document.body.classList.toggle("party-mode", enabled);
}

function burstConfetti(count = 30) {
  const colors = ["#ffce82", "#ff9f8f", "#ff8ba3", "#8ad7ff", "#dff7a1"];

  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty("--x", `${Math.round((Math.random() - 0.5) * 660)}px`);
    piece.style.setProperty("--y", `${Math.round((Math.random() - 0.75) * 520)}px`);
    piece.style.setProperty("--r", `${Math.round((Math.random() - 0.5) * 860)}deg`);
    document.body.append(piece);

    window.setTimeout(() => {
      piece.remove();
    }, 1450);
  }
}

function goToStep(stepName) {
  const nextIndex = steps.indexOf(stepName);
  if (nextIndex === -1) {
    return;
  }

  questState.currentStepIndex = nextIndex;

  stageNodes.forEach((stage, index) => {
    stage.classList.toggle("is-active", index === nextIndex);
    stage.classList.toggle("is-before", index < nextIndex);
  });

  progressDots.forEach((dot, index) => {
    dot.classList.toggle("is-active", index === nextIndex);
    dot.classList.toggle("is-complete", index < nextIndex);
  });

  stageCounter.textContent = `Этап ${nextIndex + 1} / ${steps.length}`;

  if (stepName === "final") {
    renderFinalStage();
  }
}

function openLetter() {
  if (questState.letterOpened) {
    return;
  }

  questState.letterOpened = true;
  letterQuest.classList.add("is-open");
  openLetterButton.disabled = true;
  toGameButton.disabled = false;
  if (letterHint) {
    letterHint.textContent = "Письмо открыто. Теперь можно идти дальше к игре.";
  }
  burstConfetti(18);
}

function clearItems() {
  gameState.items.forEach((item) => item.element.remove());
  gameState.items = [];
}

function setGameMessage(message) {
  gameStatus.textContent = message;
}

function updateGameStats() {
  gameScore.textContent = String(gameState.score);
  gameTimer.textContent = String(gameState.timeLeft);
}

function updateBestScore(score) {
  const currentBest = Number.parseInt(gameBest.textContent || "0", 10) || 0;
  if (score <= currentBest) {
    return;
  }

  gameBest.textContent = String(score);
  localStorage.setItem(BEST_SCORE_KEY, String(score));
}

function setOverlay(title, subtitle) {
  gameOverlay.innerHTML = `<p>${title}</p><p>${subtitle}</p>`;
}

function moveCatcher(clientX) {
  const boardRect = gameBoard.getBoundingClientRect();
  const maxX = boardRect.width - catcher.offsetWidth;
  const targetX = clamp(clientX - boardRect.left - catcher.offsetWidth / 2, 0, maxX);
  gameState.catcherX = targetX;
  catcher.style.left = `${targetX}px`;
}

function moveCatcherFromTouch(event) {
  const touch = event.touches?.[0] || event.changedTouches?.[0];
  if (!touch) {
    return;
  }

  moveCatcher(touch.clientX);
}

function spawnItem() {
  const boardRect = gameBoard.getBoundingClientRect();
  const choice = weightedPool[Math.floor(Math.random() * weightedPool.length)];
  const element = document.createElement("div");
  const width = 40;
  const x = clamp(Math.random() * (boardRect.width - width), 4, boardRect.width - width - 4);
  const speedBase = choice.tone === "bad" ? 190 : 150;

  element.className = `falling-item falling-item--${choice.tone}`;
  element.textContent = choice.symbol;
  element.style.left = `${x}px`;
  gameBoard.append(element);

  gameState.items.push({
    element,
    height: 40,
    points: choice.points,
    tone: choice.tone,
    width,
    x,
    y: -48,
    speed: speedBase + Math.random() * 68,
  });
}

function removeItemAt(index) {
  const [item] = gameState.items.splice(index, 1);
  item?.element.remove();
}

function finishGame() {
  if (!gameState.running) {
    return;
  }

  gameState.running = false;
  cancelAnimationFrame(gameState.animationId);
  clearInterval(gameState.countdownId);
  updateBestScore(gameState.score);
  questState.gamePlayed = true;
  questState.gameScore = gameState.score;
  toFinalButton.disabled = false;
  gameOverlay.classList.remove("hidden");
  startGameButton.textContent = "Сыграть ещё";

  if (gameState.score >= GAME_TARGET) {
    setOverlay("Этап пройден", "НАЙС");
    setGameMessage("Го вирт");
    burstConfetti(28);
    partyMode(true);
    window.setTimeout(() => partyMode(false), 1600);
    return;
  }

  setOverlay("Раунд завершён", `Счёт: ${gameState.score}. Попытка засчитана, но цель — 67(((`);
  setGameMessage("Ну го виртится на ксививайде");
}

function updateItems(deltaSeconds) {
  const boardRect = gameBoard.getBoundingClientRect();
  const catcherRect = {
    left: gameState.catcherX,
    right: gameState.catcherX + catcher.offsetWidth,
    top: boardRect.height - catcher.offsetHeight - 14,
    bottom: boardRect.height - 14,
  };

  for (let index = gameState.items.length - 1; index >= 0; index -= 1) {
    const item = gameState.items[index];
    item.y += item.speed * deltaSeconds;
    item.element.style.transform = `translateY(${item.y}px) rotate(${item.y / 11}deg)`;

    const intersectsX = item.x + item.width > catcherRect.left && item.x < catcherRect.right;
    const intersectsY = item.y + item.height >= catcherRect.top && item.y <= catcherRect.bottom;

    if (intersectsX && intersectsY) {
      gameState.score = Math.max(0, gameState.score + item.points);
      updateGameStats();
      item.element.classList.add("is-caught");
      window.setTimeout(() => item.element.remove(), 260);
      gameState.items.splice(index, 1);

      if (item.tone === "bad") {
        setGameMessage("Будильник пойман сука");
      } else if (item.points >= 3) {
        setGameMessage("Роза делает намного романтичнее");
      } else {
        setGameMessage("Всё идёт очень нежно и красиво");
      }

      continue;
    }

    if (item.y > boardRect.height + 18) {
      removeItemAt(index);
    }
  }
}

function gameLoop(timestamp) {
  if (!gameState.running) {
    return;
  }

  if (!gameState.lastFrame) {
    gameState.lastFrame = timestamp;
  }

  const deltaSeconds = (timestamp - gameState.lastFrame) / 1000;
  gameState.lastFrame = timestamp;
  gameState.spawnDelay -= deltaSeconds;

  if (gameState.spawnDelay <= 0) {
    spawnItem();
    gameState.spawnDelay = 0.22 + Math.random() * 0.16;
  }

  updateItems(deltaSeconds);

  if (gameState.running) {
    gameState.animationId = requestAnimationFrame(gameLoop);
  }
}

function startGame() {
  clearItems();
  gameState.score = 0;
  gameState.timeLeft = GAME_DURATION;
  gameState.lastFrame = 0;
  gameState.spawnDelay = 0.05;
  gameState.running = true;
  updateGameStats();
  setGameMessage("Поехали. Лови сердечки, письма и бантики, а будильники держи под контролем");
  gameOverlay.classList.add("hidden");
  startGameButton.textContent = "Идёт раунд";

  clearInterval(gameState.countdownId);
  gameState.countdownId = window.setInterval(() => {
    gameState.timeLeft -= 1;
    updateGameStats();

    if (gameState.timeLeft <= 0) {
      finishGame();
    }
  }, 1000);

  cancelAnimationFrame(gameState.animationId);
  gameState.animationId = requestAnimationFrame(gameLoop);
}

function renderFinalStage() {
  if (finalGameScore) {
    finalGameScore.textContent = String(questState.gameScore);
  }

  if (questState.gameScore >= GAME_TARGET) {
    if (finalMessage) {
      finalMessage.textContent =
        "ЕБАТЬ ТЫ УМНИЧКА!!! <3 ❤️❤️";
    }
  } else {
    if (finalMessage) {
      finalMessage.textContent =
        "Ты заслуживаешь в этой жизни многого, и я хочу чтобы ты это получила. Жаль не смогла 67 выбить очков, но я всё равно ты умничка!!❤️";
    }
  }

  burstConfetti(34);
  partyMode(true);
  window.setTimeout(() => partyMode(false), 1800);
}

function resetQuest() {
  questState.letterOpened = false;
  questState.gamePlayed = false;
  questState.gameScore = 0;

  letterQuest.classList.remove("is-open");
  if (letterHint) {
    letterHint.textContent = "Сначала нужно вскрыть конверт.";
  }
  openLetterButton.disabled = false;
  toGameButton.disabled = true;
  toFinalButton.disabled = true;

  clearInterval(gameState.countdownId);
  cancelAnimationFrame(gameState.animationId);
  gameState.running = false;
  clearItems();
  gameState.score = 0;
  gameState.timeLeft = GAME_DURATION;
  updateGameStats();
  setOverlay("Нажми старт и сыграй.", "Цель этого этапа — 67 очков.");
  gameOverlay.classList.remove("hidden");
  startGameButton.textContent = "Старт";
  setGameMessage("Готова к самому романтичному этапу?");

  goToStep("intro");
}

if (startQuestButton) {
  startQuestButton.addEventListener("click", () => goToStep("letter"));
}

if (openLetterButton) {
  openLetterButton.addEventListener("click", openLetter);
}

if (toGameButton) {
  toGameButton.addEventListener("click", () => goToStep("game"));
}

if (startGameButton) {
  startGameButton.addEventListener("click", startGame);
}

if (toFinalButton) {
  toFinalButton.addEventListener("click", () => goToStep("final"));
}

if (replayQuestButton) {
  replayQuestButton.addEventListener("click", resetQuest);
}

["pointermove", "pointerdown", "mousemove", "click"].forEach((eventName) => {
  gameBoard.addEventListener(eventName, (event) => {
    moveCatcher(event.clientX);
  });
});

["touchstart", "touchmove"].forEach((eventName) => {
  gameBoard.addEventListener(
    eventName,
    (event) => {
      event.preventDefault();
      moveCatcherFromTouch(event);
    },
    { passive: false }
  );
});

window.addEventListener("resize", () => {
  const boardRect = gameBoard.getBoundingClientRect();
  const maxX = Math.max(0, boardRect.width - catcher.offsetWidth);
  gameState.catcherX = clamp(gameState.catcherX, 0, maxX);
  catcher.style.left = `${gameState.catcherX}px`;
});

setOverlay("Нажми старт и сыграй.", "Цель этого этапа — 67 очков.");
moveCatcher(gameBoard.getBoundingClientRect().left + gameBoard.getBoundingClientRect().width / 2);
