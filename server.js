const express = require("express"); // 繁體中文註解：載入 Express 網頁伺服器
const http = require("http"); // 繁體中文註解：建立供 Socket.IO 共用的 HTTP 伺服器
const path = require("path"); // 繁體中文註解：安全組合作業系統路徑
const { Server } = require("socket.io"); // 繁體中文註解：載入 Socket.IO 伺服器
const { timingSafeEqual } = require("crypto"); // 繁體中文註解：以固定時間比較老師密碼
const app = express(); // 繁體中文註解：建立 Express 應用程式
const httpServer = http.createServer(app); // 繁體中文註解：建立 HTTP 伺服器實例
const allowedOrigins = (process.env.ALLOW_ORIGIN || "").split(",").map((origin) => origin.trim()).filter(Boolean); // 繁體中文註解：讀取逗號分隔的跨網域允許來源
const socketOptions = allowedOrigins.length ? { cors: { origin: allowedOrigins } } : {}; // 繁體中文註解：只有設定允許來源時才啟用跨網域 CORS
const io = new Server(httpServer, socketOptions); // 繁體中文註解：建立 Socket.IO 伺服器
const publicDirectory = path.join(__dirname, "public"); // 繁體中文註解：設定公開網頁目錄
const players = new Map(); // 繁體中文註解：以連線識別碼保存目前玩家
const rankings = []; // 繁體中文註解：在記憶體保存本局完成排行榜
let nextFinishOrder = 1; // 繁體中文註解：保存下一位完成玩家的名次
app.use(express.static(publicDirectory)); // 繁體中文註解：提供 public 資料夾內的靜態網頁
app.get(/^\/game$/, (_request, response) => response.redirect("/game/")); // 繁體中文註解：將現有遊戲首頁導向可載入相對資源的路徑
app.get(/^\/game\/$/, (_request, response) => response.sendFile(path.join(__dirname, "index.html"))); // 繁體中文註解：提供工作區現有遊戲首頁
app.get("/game/sketch.js", (_request, response) => response.sendFile(path.join(__dirname, "sketch.js"))); // 繁體中文註解：提供現有遊戲場景程式
app.get("/game/style.css", (_request, response) => response.sendFile(path.join(__dirname, "style.css"))); // 繁體中文註解：提供現有遊戲樣式
app.get("/game/xmas.mp3", (_request, response) => response.sendFile(path.join(__dirname, "xmas.mp3"))); // 繁體中文註解：提供現有遊戲背景音樂
app.use("/game/libraries", express.static(path.join(__dirname, "libraries"))); // 繁體中文註解：提供現有遊戲使用的前端函式庫
function isNumberInRange(value, minimum, maximum) { // 繁體中文註解：檢查數字是否有限且落在指定範圍
  return typeof value === "number" && Number.isFinite(value) && value >= minimum && value <= maximum; // 繁體中文註解：拒絕非數字、無限值與越界數字
} // 繁體中文註解：結束數字範圍檢查函式
function emitPlayerError(socket, message) { // 繁體中文註解：回報玩家送來的無效資料
  console.warn(`[socket ${socket.id}] ${message}`); // 繁體中文註解：在伺服器記錄無效請求
  socket.emit("server:error", { message }); // 繁體中文註解：通知發送無效資料的連線
} // 繁體中文註解：結束無效資料回報函式
function getPublicPlayers() { // 繁體中文註解：建立可廣播的玩家位置清單
  return Array.from(players.values(), ({ id, nickname, role, x, z, facing, correct, firstCorrect }) => ({ id, nickname, role, x, z, facing, correct, firstCorrect })); // 繁體中文註解：只公開必要的玩家欄位
} // 繁體中文註解：結束玩家清單函式
function broadcastRankings() { // 繁體中文註解：將排行榜更新廣播給所有連線
  io.emit("rank", rankings.map((entry) => ({ ...entry }))); // 繁體中文註解：傳送排行榜副本避免外部修改伺服器狀態
} // 繁體中文註解：結束排行榜廣播函式
function isValidPassword(candidate, expected) { // 繁體中文註解：安全檢查老師密碼
  if (typeof candidate !== "string" || !expected) return false; // 繁體中文註解：未設定密碼或格式錯誤時拒絕重置
  const candidateBuffer = Buffer.from(candidate); // 繁體中文註解：將收到的密碼轉為位元組
  const expectedBuffer = Buffer.from(expected); // 繁體中文註解：將正確密碼轉為位元組
  return candidateBuffer.length === expectedBuffer.length && timingSafeEqual(candidateBuffer, expectedBuffer); // 繁體中文註解：先比長度再以固定時間比較密碼
} // 繁體中文註解：結束老師密碼檢查函式
io.on("connection", (socket) => { // 繁體中文註解：處理新的玩家連線
  socket.emit("players", getPublicPlayers()); // 繁體中文註解：送出目前所有玩家位置
  socket.emit("rank", rankings.map((entry) => ({ ...entry }))); // 繁體中文註解：送出目前排行榜
  socket.on("join", (payload) => { // 繁體中文註解：處理玩家加入遊戲
    if (players.has(socket.id)) return emitPlayerError(socket, "此連線已加入遊戲。"); // 繁體中文註解：避免同一連線重複建立玩家
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return emitPlayerError(socket, "加入資料格式錯誤。"); // 繁體中文註解：確認加入資料是物件
    if (typeof payload.nickname !== "string") return emitPlayerError(socket, "暱稱必須是文字。"); // 繁體中文註解：檢查暱稱型別
    const nickname = payload.nickname.trim(); // 繁體中文註解：移除暱稱前後空白
    if (!nickname || Array.from(nickname).length > 12) return emitPlayerError(socket, "暱稱不可空白且最多 12 個字。"); // 繁體中文註解：限制暱稱長度
    if (!Number.isInteger(payload.role) || payload.role < 0 || payload.role > 999) return emitPlayerError(socket, "角色編號必須是 0 到 999 的整數。"); // 繁體中文註解：限制角色編號範圍
    players.set(socket.id, { id: socket.id, nickname, role: payload.role, x: 0, z: 0, facing: 0, correct: 0, firstCorrect: 0, joinedAt: Date.now(), finished: false }); // 繁體中文註解：建立玩家資料並記錄伺服器加入時間
    socket.emit("joined", { id: socket.id }); // 繁體中文註解：通知玩家成功加入
  }); // 繁體中文註解：結束加入事件處理
  socket.on("move", (payload) => { // 繁體中文註解：處理玩家移動
    const player = players.get(socket.id); // 繁體中文註解：取得已加入的玩家
    if (!player) return emitPlayerError(socket, "請先加入遊戲再移動。"); // 繁體中文註解：拒絕未加入玩家的移動
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return emitPlayerError(socket, "移動資料格式錯誤。"); // 繁體中文註解：確認移動資料是物件
    if (!isNumberInRange(payload.x, -1000, 1000) || !isNumberInRange(payload.z, -1000, 1000) || !isNumberInRange(payload.facing, -Math.PI * 2, Math.PI * 2)) return emitPlayerError(socket, "位置需介於 -1000 到 1000，面向需介於 -2π 到 2π。"); // 繁體中文註解：檢查座標與面向範圍
    player.x = payload.x; // 繁體中文註解：更新玩家 X 座標
    player.z = payload.z; // 繁體中文註解：更新玩家 Z 座標
    player.facing = payload.facing; // 繁體中文註解：更新玩家面向角度
  }); // 繁體中文註解：結束移動事件處理
  socket.on("progress", (payload) => { // 繁體中文註解：處理玩家答題進度
    const player = players.get(socket.id); // 繁體中文註解：取得已加入的玩家
    if (!player) return emitPlayerError(socket, "請先加入遊戲再回報答題進度。"); // 繁體中文註解：拒絕未加入玩家回報進度
    if (player.finished) return emitPlayerError(socket, "本局已完成，答題進度不再變更。"); // 繁體中文註解：完成後鎖定本局成績
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return emitPlayerError(socket, "答題進度格式錯誤。"); // 繁體中文註解：確認答題進度是物件
    if (!Number.isInteger(payload.correct) || !Number.isInteger(payload.firstCorrect) || payload.correct < 0 || payload.correct > 6 || payload.firstCorrect < 0 || payload.firstCorrect > payload.correct) return emitPlayerError(socket, "答對題數需為 0 到 6，第一次答對題數需介於 0 到答對題數。"); // 繁體中文註解：檢查題數範圍與彼此關係
    if (payload.correct < player.correct || payload.firstCorrect < player.firstCorrect) return emitPlayerError(socket, "答題進度不可倒退。"); // 繁體中文註解：避免成績倒退或重複遊玩本局
    player.correct = payload.correct; // 繁體中文註解：更新答對題數
    player.firstCorrect = payload.firstCorrect; // 繁體中文註解：更新第一次答對題數
    if (player.correct === 6) { // 繁體中文註解：在玩家答對六題時登記完成
      player.finished = true; // 繁體中文註解：標記玩家本局已完成
      rankings.push({ id: player.id, nickname: player.nickname, correct: player.correct, firstCorrect: player.firstCorrect, order: nextFinishOrder++, completedAt: new Date().toISOString(), durationMs: Math.max(0, Date.now() - player.joinedAt) }); // 繁體中文註解：使用伺服器時間記錄完成順序與用時
      broadcastRankings(); // 繁體中文註解：排行榜改變時即時廣播
    } // 繁體中文註解：結束六題完成判斷
  }); // 繁體中文註解：結束進度事件處理
  socket.on("reset", (payload) => { // 繁體中文註解：處理老師開新一局的要求
    if (!payload || typeof payload !== "object" || Array.isArray(payload) || !isValidPassword(payload.password, process.env.TEACHER_KEY)) return emitPlayerError(socket, "老師密碼錯誤或尚未設定 TEACHER_KEY。"); // 繁體中文註解：只有正確老師密碼才能重置
    rankings.length = 0; // 繁體中文註解：清空記憶體排行榜
    nextFinishOrder = 1; // 繁體中文註解：將完成順序重新由一開始計算
    const newRoundStartedAt = Date.now(); // 繁體中文註解：以伺服器時間記錄新局開始
    for (const player of players.values()) { player.correct = 0; player.firstCorrect = 0; player.finished = false; player.joinedAt = newRoundStartedAt; } // 繁體中文註解：重設目前所有玩家的答題狀態與計時
    io.emit("round:reset"); // 繁體中文註解：通知所有玩家新局已開始
    broadcastRankings(); // 繁體中文註解：廣播已清空的排行榜
  }); // 繁體中文註解：結束老師重置事件處理
  socket.on("disconnect", () => { players.delete(socket.id); }); // 繁體中文註解：玩家離線時移除其即時位置資料
}); // 繁體中文註解：結束新連線事件處理
setInterval(() => io.emit("players", getPublicPlayers()), 100); // 繁體中文註解：每 0.1 秒廣播所有線上玩家的位置
const port = Number.parseInt(process.env.PORT || "3000", 10); // 繁體中文註解：讀取環境變數埠號或使用 3000
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT 必須是 1 到 65535 的整數。"); // 繁體中文註解：拒絕無效的伺服器埠號
httpServer.listen(port, () => console.log(`多人遊戲伺服器已啟動：http://localhost:${port}`)); // 繁體中文註解：啟動多人遊戲伺服器並輸出連線網址
