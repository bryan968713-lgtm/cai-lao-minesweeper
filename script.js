const resetButton = document.querySelector("#reset-btn");
const recordDisplay = document.getElementById("record");
const timerDisplay = document.getElementById("timer");
const remainingDisplay = document.getElementById("remaining");
const board = document.getElementById("board");
const winScreen = document.getElementById("win-screen");
const winImage = document.getElementById("win-image");
const flagModeButton = document.getElementById("flag-mode");
const devModeButton = document.getElementById("dev-mode");
const gameOverScreen = document.getElementById("game-over-screen");
const gameOverResetButton = document.getElementById("game-over-reset");
const ez = document.getElementById("ezz");
const mid = document.getElementById("midd");
const hard = document.getElementById("hardd");

let currentRows = null;
let currentColumn = null;
let currentBombCount = null;
let flagMode = false;
let devMode = false;
let assistedRun = false;
let gameWon = false;
let gameOver = false;
let bombs = null;
let safeCount = 0;
let flagsCount = 0;
let startedAt = null;
let timerId = null;
let lastTouchTime = 0;

winImage.addEventListener("error", () => {
    winImage.dataset.missing = "true";
    winImage.hidden = true;
});

ez.addEventListener("click", () => startGame(9, 9, 10));
mid.addEventListener("click", () => startGame(16, 16, 40));
hard.addEventListener("click", () => startGame(30, 30, 99));

resetButton.addEventListener("click", () => {
    if (currentRows !== null) startGame(currentRows, currentColumn, currentBombCount);
});

gameOverResetButton.addEventListener("click", () => {
    if (currentRows !== null) startGame(currentRows, currentColumn, currentBombCount);
});

flagModeButton.addEventListener("click", () => {
    flagMode = !flagMode;
    flagModeButton.setAttribute("aria-pressed", String(flagMode));
    flagModeButton.textContent = flagMode ? "🚩 插旗：開" : "🚩 插旗：關";
});

devModeButton.addEventListener("click", () => {
    devMode = !devMode;
    if (devMode && currentRows !== null) assistedRun = true;
    devModeButton.setAttribute("aria-pressed", String(devMode));
    devModeButton.textContent = devMode ? "開發者：開" : "開發者：關";
    board.classList.toggle("dev-mode", devMode);
});

function formatTime(milliseconds) {
    const tenths = Math.floor(milliseconds / 100);
    const minutes = Math.floor(tenths / 600);
    const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, "0");
    return `${minutes}:${seconds}.${tenths % 10}`;
}

function recordKey() {
    return `minesweeper-best-${currentRows}x${currentColumn}-${currentBombCount}`;
}

function showRecord() {
    try {
        const saved = Number(localStorage.getItem(recordKey()));
        recordDisplay.textContent = saved > 0 ? formatTime(saved) : "—";
    } catch {
        recordDisplay.textContent = "—";
    }
}

function updateTimer() {
    if (startedAt !== null) timerDisplay.textContent = formatTime(Date.now() - startedAt);
}

function stopTimer() {
    if (timerId !== null) clearInterval(timerId);
    timerId = null;
    updateTimer();
}

function toggleFlag(cell) {
    if (!cell || currentRows === null || gameWon || gameOver || cell.dataset.clicked === "true") return;
    const flagged = cell.dataset.flagged === "true";
    cell.dataset.flagged = String(!flagged);
    cell.textContent = flagged ? cell.dataset.number : "";
    cell.setAttribute("aria-label", `第${cell.dataset.number}格${flagged ? "" : "，已插旗"}`);
    flagsCount += flagged ? -1 : 1;
    remainingDisplay.textContent = currentBombCount - flagsCount;
}

board.addEventListener("contextmenu", (e) => {
    const cell = e.target.closest(".cell");
    if (!cell) return;
    e.preventDefault();
    if (Date.now() - lastTouchTime < 1200) return;
    toggleFlag(cell);
});

function getCoordinates(index) {
    return [index % currentColumn + 1, Math.floor(index / currentColumn) + 1];
}

function getNeighbors(index) {
    const [col, row] = getCoordinates(index);
    const neighbors = [];
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nextRow = row + dr;
            const nextCol = col + dc;
            if (nextRow < 1 || nextRow > currentRows || nextCol < 1 || nextCol > currentColumn) continue;
            neighbors.push((nextRow - 1) * currentColumn + nextCol - 1);
        }
    }
    return neighbors;
}

function nearestBomb(index) {
    return getNeighbors(index).filter((neighbor) => bombs.has(neighbor)).length;
}

function placeBombs(firstIndex) {
    const excluded = new Set([firstIndex, ...getNeighbors(firstIndex)]);
    bombs = new Set();
    while (bombs.size < currentBombCount) {
        const index = Math.floor(Math.random() * currentRows * currentColumn);
        if (!excluded.has(index)) bombs.add(index);
    }
    bombs.forEach((index) => {
        board.children[index].dataset.bomb = "true";
    });
    startedAt = Date.now();
    timerId = setInterval(updateTimer, 100);
}

function revealBombs() {
    bombs.forEach((index) => {
        const cell = board.children[index];
        cell.dataset.flagged = "false";
        cell.textContent = "💣";
    });
    for (const cell of board.children) {
        if (cell.dataset.flagged === "true" && cell.dataset.bomb !== "true") {
            cell.dataset.flagged = "false";
            cell.textContent = "❌";
            cell.classList.add("wrong-flag");
        }
    }
}

function finishWin() {
    gameWon = true;
    stopTimer();
    if (!assistedRun) {
        const elapsed = Date.now() - startedAt;
        try {
            const previous = Number(localStorage.getItem(recordKey()));
            if (!previous || elapsed < previous) localStorage.setItem(recordKey(), String(elapsed));
        } catch {}
        showRecord();
    }
    revealBombs();
    winScreen.hidden = false;
    if (winImage.dataset.missing !== "true") winImage.hidden = false;
}

function reveal(index) {
    if (gameWon || gameOver) return;
    const firstCell = board.children[index];
    if (firstCell.dataset.clicked === "true" || firstCell.dataset.flagged === "true") return;
    if (bombs === null) placeBombs(index);

    const queue = [index];
    while (queue.length > 0) {
        const next = queue.pop();
        const cell = board.children[next];
        if (cell.dataset.clicked === "true" || cell.dataset.flagged === "true") continue;
        cell.dataset.clicked = "true";
        cell.classList.add("active");

        if (bombs.has(next)) {
            cell.classList.add("exploded");
            cell.textContent = "💣";
            gameOver = true;
            stopTimer();
            revealBombs();
            gameOverScreen.hidden = false;
            return;
        }

        safeCount++;
        const nearbyBombs = nearestBomb(next);
        cell.dataset.near = nearbyBombs;
        cell.textContent = nearbyBombs > 0 ? nearbyBombs : "";
        if (nearbyBombs === 0) queue.push(...getNeighbors(next));
    }

    if (safeCount === currentRows * currentColumn - currentBombCount) finishWin();
}

function expandNumber(index) {
    if (gameWon || gameOver || bombs === null) return;
    const cell = board.children[index];
    if (cell.dataset.clicked !== "true") return;
    const number = Number(cell.dataset.near);
    if (number === 0) return;
    const neighbors = getNeighbors(index);
    const flagged = neighbors.filter((neighbor) => board.children[neighbor].dataset.flagged === "true").length;
    if (flagged !== number) return;
    for (const neighbor of neighbors) {
        if (gameWon || gameOver) break;
        reveal(neighbor);
    }
}

function startGame(rows, column, bombCount) {
    if (timerId !== null) clearInterval(timerId);
    timerId = null;
    currentRows = rows;
    currentColumn = column;
    currentBombCount = bombCount;
    gameWon = false;
    gameOver = false;
    assistedRun = devMode;
    bombs = null;
    safeCount = 0;
    flagsCount = 0;
    startedAt = null;
    timerDisplay.textContent = "0:00.0";
    remainingDisplay.textContent = bombCount;
    board.innerHTML = "";
    board.style.setProperty("--column", column);
    board.classList.toggle("dev-mode", devMode);
    winScreen.hidden = true;
    winImage.hidden = true;
    gameOverScreen.hidden = true;
    showRecord();

    for (let i = 0; i < rows * column; i++) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.classList.add("cell");
        cell.dataset.clicked = "false";
        cell.dataset.flagged = "false";
        cell.dataset.number = i + 1;
        cell.setAttribute("aria-label", `第${i + 1}格`);
        cell.textContent = cell.dataset.number;
        cell.dataset.coordinates = getCoordinates(i);

        let pressTimer;
        let suppressUntil = 0;
        let startX = 0;
        let startY = 0;
        cell.addEventListener("pointerdown", (e) => {
            if (e.pointerType === "mouse") return;
            lastTouchTime = Date.now();
            startX = e.clientX;
            startY = e.clientY;
            clearTimeout(pressTimer);
            pressTimer = setTimeout(() => {
                suppressUntil = Date.now() + 800;
                toggleFlag(cell);
            }, 500);
        });
        cell.addEventListener("pointermove", (e) => {
            if (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10) clearTimeout(pressTimer);
        });
        for (const eventName of ["pointerup", "pointercancel", "pointerleave"]) {
            cell.addEventListener(eventName, () => clearTimeout(pressTimer));
        }
        cell.addEventListener("click", () => {
            if (Date.now() < suppressUntil) return;
            if (cell.dataset.clicked === "true") {
                expandNumber(i);
            } else if (flagMode) {
                toggleFlag(cell);
            } else {
                reveal(i);
            }
        });
        board.appendChild(cell);
    }
}
