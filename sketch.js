import * as THREE from "three"; // 繁體中文註解：匯入 Three.js 3D 繪圖函式
const SERVER_URL = 'https://cfchen58.synology.me:3443'; // 繁體中文註解：設定老師全班共用多人伺服器網址
let MP = window.MP || null; // 繁體中文註解：取得老師伺服器提供的多人連線工具
if (!MP) { // 繁體中文註解：尚未載入多人工具時從老師主機取得原始 mp.js
  try { // 繁體中文註解：捕捉多人工具載入錯誤並保留單機遊戲
    await new Promise((resolve, reject) => { // 繁體中文註解：等候多人工具完成載入再初始化遊戲
      const script = document.createElement("script"); // 繁體中文註解：建立載入老師多人工具的指令碼元素
      script.src = `${SERVER_URL}/mp.js`; // 繁體中文註解：從指定共用伺服器載入既有 mp.js
      script.onload = () => window.MP ? resolve() : reject(new Error("mp.js 未提供 MP API。")); // 繁體中文註解：確認載入完成後確實建立 MP API
      script.onerror = () => reject(new Error("無法載入老師伺服器的 mp.js。")); // 繁體中文註解：回報多人工具載入失敗
      document.head.appendChild(script); // 繁體中文註解：開始載入既有多人工具
    }); // 繁體中文註解：結束等待多人工具載入
    MP = window.MP; // 繁體中文註解：取得已載入的多人連線 API
  } catch (error) { // 繁體中文註解：處理載入失敗且讓遊戲仍可使用
    console.error("多人連線工具載入失敗：", error); // 繁體中文註解：在開發者主控台記錄載入錯誤
    const status = document.getElementById("multiplayerStatus"); // 繁體中文註解：取得多人狀態提示元素
    if (status) { status.textContent = "無法載入多人連線工具，請檢查網路後重新整理。"; status.classList.add("is-error"); } // 繁體中文註解：在頁面明確顯示多人工具載入失敗
  } // 繁體中文註解：結束多人工具載入錯誤處理
} // 繁體中文註解：結束多人工具載入判斷
if (MP) { const status = document.getElementById("multiplayerStatus"); if (status) { status.textContent = "已載入多人工具，開始探索時會加入班級房間。"; status.classList.remove("is-error"); } } // 繁體中文註解：提示玩家多人工具已載入且等待加入房間
const sketch = new window.p5((p) => { // 繁體中文註解：以 p5.js 建立介面與操作控制
  let scene; // 繁體中文註解：儲存 Three.js 場景
  let camera; // 繁體中文註解：儲存正交攝影機
  let renderer; // 繁體中文註解：儲存 WebGL 渲染器
  let previewScene; // 繁體中文註解：儲存角色設定用的獨立預覽場景
  let previewCamera; // 繁體中文註解：儲存角色預覽攝影機
  let previewRenderer; // 繁體中文註解：儲存角色預覽專用渲染器
  let previewGroup; // 繁體中文註解：儲存角色與寵物預覽模型
  let target; // 繁體中文註解：儲存攝影機凝視位置
  let theta = 0.72; // 繁體中文註解：設定攝影機水平環繞角度
  let phi = 0.78; // 繁體中文註解：設定攝影機俯視角度
  const minCameraElevation = THREE.MathUtils.degToRad(15); // 繁體中文註解：限制攝影機俯視角不低於 15 度
  const maxCameraElevation = THREE.MathUtils.degToRad(50); // 繁體中文註解：限制攝影機俯視角不超過 50 度
  let cameraDistance = 22; // 繁體中文註解：設定攝影機初始距離
  let dragging = false; // 繁體中文註解：記錄目前是否正在拖曳旋轉
  let cameraDragMoved = false; // 繁體中文註解：辨識左鍵操作是旋轉拖曳或一般點擊
  let warmLight = false; // 繁體中文註解：記錄是否切換為夕陽色調
  let uiScale = 1; // 繁體中文註解：依照畫面寬度調整操作卡片比例
  let uiXOffset = 20; // 繁體中文註解：記錄操作卡片在畫面上的水平位置
  let uiYOffset = 20; // 繁體中文註解：記錄操作卡片在集章框下方的位置
  const uiCardWidth = 220; // 繁體中文註解：設定與集章框相近的資訊卡寬度
  const platformSize = 11.4; // 繁體中文註解：擴大方形平台腹地並增加主題布景空間
  const platformHeight = 0.66; // 繁體中文註解：設定平台基座高度
  const stampTriggerRadius = 0.95; // 繁體中文註解：角色進入橘色印章圈範圍才觸發測驗
  const platforms = [{ x: -13.4, z: -6.8, theme: "craft" }, { x: 0, z: -6.8, theme: "snow" }, { x: 13.4, z: -6.8, theme: "waterfall" }, { x: -6.7, z: 6.8, theme: "sakura" }, { x: 6.7, z: 6.8, theme: "food" }]; // 繁體中文註解：拉開五座島的間距並維持後三前二排列
  const bridgeConnections = [[0, 1], [1, 2], [3, 4], [0, 3], [1, 3], [1, 4], [2, 4]]; // 繁體中文註解：設定兩排平台內與兩排之間的相鄰橋樑
  const stampDefinitions = [{ name: "手作市集", description: "在飄雪的聖誕樹下，逛逛金工、木作、陶藝、織品與聖誕飾品攤位。", platformIndex: 0, x: -13.4, z: -2.7 }, { name: "溫泉雪國", description: "越過左側雪山與木橋，看看山腳下的滑雪者，再到暖呼呼的溫泉湯屋休息。", platformIndex: 1, x: 2.8, z: -3.1 }, { name: "高山瀑布", description: "沿著松林步道走到觀景台，欣賞瀑布與水潭。", platformIndex: 2, x: 15.8, z: -3.2 }, { name: "世界美食", description: "到街頭小吃、異國料理與露天咖啡座補充能量。", platformIndex: 4, x: 6.7, z: 10.1 }, { name: "櫻花野餐", description: "在粉色花廊下享受草地野餐與春日微風。", platformIndex: 3, x: -6.7, z: 9.0 }]; // 繁體中文註解：依集章順序將世界美食設為第四島、櫻花野餐設為第五島
  const islandQuizData = [
    { question: "歡迎來到手作島！工坊老闆看你很有緣，決定送你一份免費材料，讓你親手做一樣「專屬紀念品」帶走。你會選擇做什麼？", options: [{ code: "A", text: "刻有自己座右銘的黃銅書籤\n（精緻耐用，隨時提醒自己初心）" }, { code: "B", text: "造型隨興、獨一無二的手捏陶杯\n（不追求完美對稱，享受捏塑的過程）" }, { code: "C", text: "會發出清脆聲響的小木頭音樂盒\n（機關有點複雜，但完成後超有成就感）" }, { code: "D", text: "結合乾燥花與樹脂的療癒小夜燈\n（色彩繽紛溫暖，擺在床頭心情就很好）" }] },
    { question: "你在滑雪場不小心滑了一跤，這時有位熱心的路人伸手拉了你一把，還熱情邀請你待會一起去泡溫泉聊天。你當下的第一反應會是？", options: [{ code: "A", text: "「太感謝了！我剛好想去泡湯，走吧！」\n（順水推舟，享受結交新朋友的驚喜）" }, { code: "B", text: "「謝謝你！不過我還想再挑戰滑一趟，晚點溫泉見！」\n（不服輸，先完成眼前的目標再說）" }, { code: "C", text: "「謝謝你～但我今天有點累了，想自己一個人靜靜泡湯。」\n（禮貌婉拒，保留獨處充電的空間）" }, { code: "D", text: "「好啊！作為謝禮，等一下溫泉蛋和牛奶我請客！」\n（不想欠人情，用美食快速拉近距離）" }] },
    { question: "氣喘吁吁地爬到山頂，眼前出現一道傾瀉而下的壯觀瀑布，水花濺在臉上超清涼！如果這時可以對著山谷大喊一句話，你會喊出什麼？", options: [{ code: "A", text: "「我終於爬上來了——！」\n（單純享受征服高山的爽快與成就感）" }, { code: "B", text: "「所有的煩惱都跟著瀑布沖走吧——！」\n（趁機把最近累積的壓力通通釋放）" }, { code: "C", text: "「希望接下來的每一天都能順順利利——！」\n（對著大自然許下對未來的美好願望）" }, { code: "D", text: "什麼都不喊，靜靜聽著瀑布的水聲發呆放空\n（比起大喊，更想用眼睛和耳朵記住這一刻）" }] },
    { question: "微風吹過，粉紅色的櫻花瓣像雪一樣飄落，剛好有一片花瓣掉進你的野餐籃裡。傳說這片花瓣能實現一個「小確幸願望」，你最希望今天發生什麼事？", options: [{ code: "A", text: "剛好遇到好久不見的朋友，大家一起熱鬧野餐\n（期待意料之外的相聚與熱鬧氣氛）" }, { code: "B", text: "發現一條沒有遊客的秘境小路，獨享整片櫻花林\n（渴望擁有一段不被打擾的悠閒時光）" }, { code: "C", text: "隨手拍的照片直接變成絕美大片，獲得滿滿讚美\n（希望留下最完美的紀念與成就感）" }, { code: "D", text: "原本擔心的某件小事，突然傳來順利解決的好消息\n（希望心頭的一塊小石頭能輕鬆放下）" }] },
    { question: "美食島正在舉辦「世界料理嘉年華」，整條街人山人海、香氣四溢！面對各國餐廳，你的覓食策略會是哪一種？", options: [{ code: "A", text: "鎖定「排隊排最長」的名店，再久都要吃到！\n（既然來了，絕不錯過最經典的必吃招牌）" }, { code: "B", text: "專挑「沒聽過、名字很神秘」的異國料理踩點\n（喜歡冒險，抱著開盲盒的心情體驗新事物）" }, { code: "C", text: "買幾樣方便拿著走的小吃，邊逛邊看街頭表演\n（不想把時間花在排隊，享受自由自在的氛圍）" }, { code: "D", text: "找一間有露天座位的景觀餐廳，坐下來慢慢品嚐\n（重視用餐環境與舒適度，不喜歡人擠人）" }] }
  ]; // 繁體中文註解：依照 Excel「互動測驗與結果回饋」逐島設定題目與 A 至 D 選項
  [islandQuizData[3], islandQuizData[4]] = [islandQuizData[4], islandQuizData[3]]; // 繁體中文註解：讓第四島世界美食、第五島櫻花野餐對應正確題目
  const travelerResults = {
    A: { title: "熱情行動派旅人", traits: "目標明確、充滿活力，喜歡熱鬧與成就感，懂得把握當下並與人分享快樂，是團隊中最可靠的行動發電機。", keywords: "專注・熱情・成就感" },
    B: { title: "自由探索家旅人", traits: "充滿好奇心與冒險精神，不愛受拘束，勇於嘗試未知事物並享受過程中的意外驚喜，總能發現別人沒注意到的風景。", keywords: "好奇・勇氣・探索力" },
    C: { title: "內在療癒系旅人", traits: "細膩敏銳，懂得照顧自己的情緒與生活節奏，重視獨處品質與內心平靜，善於在休息中重新積蓄能量。", keywords: "平靜・覺察・療癒力" },
    D: { title: "浪漫生活家旅人", traits: "注重美感、氛圍與生活儀式感，溫柔體貼且善於在日常細節中發現美好，總能把平凡的日子過得像詩一樣。", keywords: "美感・溫暖・儀式感" }
  }; // 繁體中文註解：記錄 Excel 中四種專屬旅人人格結果與祝福關鍵字
  const sceneElement = document.getElementById("scene"); // 繁體中文註解：取得 Three.js 畫布容器
  const characterSetup = document.getElementById("characterSetup"); // 繁體中文註解：取得進入場景前的角色設定遮罩
  const characterForm = document.getElementById("characterForm"); // 繁體中文註解：取得角色名稱與外觀設定表單
  const characterPreviewCanvas = document.getElementById("characterPreviewCanvas"); // 繁體中文註解：取得角色即時預覽畫布
  const outfitPreview = document.querySelector(".setup-preview"); // 繁體中文註解：取得角色與服裝資訊預覽卡
  const outfitStyleTag = document.getElementById("outfitStyleTag"); // 繁體中文註解：取得目前服裝風格標籤
  const outfitScene = document.getElementById("outfitScene"); // 繁體中文註解：取得服裝適合情境文字
  const outfitNote = document.getElementById("outfitNote"); // 繁體中文註解：取得服裝穿搭註記
  const setupTitle = document.getElementById("setupTitle"); // 繁體中文註解：取得角色設定標題以切換初始或編輯模式
  const setupDescription = document.getElementById("setupDescription"); // 繁體中文註解：取得角色設定說明文字
  const setupSubmit = document.getElementById("setupSubmit"); // 繁體中文註解：取得開始探索或儲存設定按鈕
  const playerNameInput = document.getElementById("playerName"); // 繁體中文註解：取得主角名稱輸入欄位
  const gameControls = document.getElementById("gameControls"); // 繁體中文註解：取得遊玩期間的角色及音樂控制
  const multiplayerStatus = document.getElementById("multiplayerStatus"); // 繁體中文註解：取得多人伺服器連線狀態文字
  const multiplayerCount = document.getElementById("multiplayerCount"); // 繁體中文註解：取得同房玩家人數文字
  const multiplayerRoster = document.getElementById("multiplayerRoster"); // 繁體中文註解：取得同房玩家清單
  const multiplayerChat = document.getElementById("multiplayerChat"); // 繁體中文註解：取得多人聊天訊息區
  const multiplayerChatForm = document.getElementById("multiplayerChatForm"); // 繁體中文註解：取得多人聊天輸入表單
  const multiplayerChatInput = document.getElementById("multiplayerChatInput"); // 繁體中文註解：取得多人聊天輸入欄位
  const roleSettingsButton = document.getElementById("roleSettingsButton"); // 繁體中文註解：取得右上角角色設定按鈕
  const musicToggleButton = document.getElementById("musicToggleButton"); // 繁體中文註解：取得資訊框內的背景音樂開關
  const stampPanel = document.getElementById("stampPanel"); // 繁體中文註解：取得集章框以計算資訊卡下方位置
  const backgroundMusic = document.getElementById("backgroundMusic"); // 繁體中文註解：取得循環播放的背景音樂
  const stampProgressCount = document.getElementById("stampProgressCount"); // 繁體中文註解：取得集章框的完成數量文字
  const stampListItems = Array.from(document.querySelectorAll(".stamp-item")); // 繁體中文註解：取得五座島嶼的狀態列
  const quizModal = document.getElementById("quizModal"); // 繁體中文註解：取得逐島情境測驗視窗
  const quizForm = document.getElementById("quizForm"); // 繁體中文註解：取得測驗答案表單
  const quizIslandName = document.getElementById("quizIslandName"); // 繁體中文註解：取得測驗所屬島嶼名稱
  const quizQuestion = document.getElementById("quizQuestion"); // 繁體中文註解：取得測驗情境題目
  const quizChoices = document.getElementById("quizChoices"); // 繁體中文註解：取得 A 至 D 答案容器
  const quizFeedback = document.getElementById("quizFeedback"); // 繁體中文註解：取得測驗表單提示文字
  const certificateModal = document.getElementById("certificateModal"); // 繁體中文註解：取得冒險結算證書視窗
  const certificateTraveler = document.getElementById("certificateTraveler"); // 繁體中文註解：取得證書旅人名稱
  const certificateChoice = document.getElementById("certificateChoice"); // 繁體中文註解：取得證書選項統計文字
  const certificatePersonality = document.getElementById("certificatePersonality"); // 繁體中文註解：取得證書人格稱號
  const certificateTraits = document.getElementById("certificateTraits"); // 繁體中文註解：取得證書性格解析
  const certificateKeywords = document.getElementById("certificateKeywords"); // 繁體中文註解：取得證書祝福關鍵字
  const certificateBreakdown = document.getElementById("certificateBreakdown"); // 繁體中文註解：取得證書選項次數統計
  const playAgainButton = document.getElementById("playAgainButton"); // 繁體中文註解：取得證書最下方的重玩按鈕
  const walkers = []; // 繁體中文註解：集中儲存所有待動畫的迷你遊客
  const chattingWalkers = []; // 繁體中文註解：儲存櫻花島聊天角色的手勢動畫
  const chatBubbles = []; // 繁體中文註解：儲存櫻花島角色上方的對話泡泡
  const craftSnowflakes = []; // 繁體中文註解：儲存手作島的飄雪粒子
  const rowingBoats = []; // 繁體中文註解：儲存水面上的划船與槳動畫
  const dolphins = []; // 繁體中文註解：儲存定時躍出水面的海豚
  let stampPoints = []; // 繁體中文註解：儲存集章地標與圓圈模型
  let stampLabelHits = []; // 繁體中文註解：記錄 p5.js 地標標籤的點擊範圍
  let movementRoute = []; // 繁體中文註解：儲存角色走向集章點的路徑
  let playerAvatar; // 繁體中文註解：儲存可由玩家指派移動的導覽角色
  let playerWalker; // 繁體中文註解：儲存導覽角色的手腳動畫關節
  let companionAvatar; // 繁體中文註解：儲存跟隨主角移動的同行小動物
  let playerDisplayName = ""; // 繁體中文註解：儲存玩家設定的主角名稱
  const remotePlayerModels = new Map(); // 繁體中文註解：依伺服器玩家識別碼保存遠端角色模型
  const remotePlayerAppearances = new Map(); // 繁體中文註解：依玩家識別碼保存收到的角色外觀
  let selectedCompanion = "dog"; // 繁體中文註解：保存目前選用的同行動物設定
  let selectedHairStyle = "short"; // 繁體中文註解：保存目前選用的髮型設定
  let selectedHairColor = "#49382f"; // 繁體中文註解：保存目前選用的頭髮顏色
  let selectedOutfit = "cotton-apron"; // 繁體中文註解：保存目前選用的穿著設定
  let selectedBackpack = false; // 繁體中文註解：保存目前是否攜帶背包
  const outfitChoices = ["cotton-apron", "japanese-robe", "windbreaker", "spring-dress", "loose-shirt"]; // 繁體中文註解：限定角色穿著的有效選項
  const outfitColors = { "cotton-apron": ["#b8a27e", "#eee3cb"], "japanese-robe": ["#203d61", "#426386"], windbreaker: ["#596b48", "#c5c8a4"], "spring-dress": ["#ead173", "#fff0c8"], "loose-shirt": ["#a9cfdb", "#f1f5f0"] }; // 繁體中文註解：設定燕麥、深藍、軍綠、鵝黃與淺藍服裝配色
  const outfitDescriptions = {
    "japanese-robe": { tag: "旅宿慢旅", scene: "泡湯休息・旅宿放鬆", note: "深藍小腿長袍搭配米色 Y 字交疊衣襟與素面腰帶。" },
    "cotton-apron": { tag: "手作日常", scene: "手作烘焙・市集漫遊", note: "燕麥色棉麻圍裙搭配交叉肩帶與大口袋，方便收納小工具。" },
    windbreaker: { tag: "山野機能", scene: "健行步道・戶外活動", note: "軍綠防風外套搭配立領與拼接線條，適合迎風探索山徑。" },
    "spring-dress": { tag: "春日踏青", scene: "賞花野餐・春日出遊", note: "鵝黃色輕盈洋裝點綴柔和碎花，裙擺隨微風飄動。" },
    "loose-shirt": { tag: "清爽日常", scene: "旅行散步・悠閒咖啡", note: "淺藍條紋寬鬆襯衫搭配微落肩與捲袖，俐落又自在。" }
  }; // 繁體中文註解：提供五套穿著的風格標籤、適合情境與穿搭註記
  let selectedStampIndex = -1; // 繁體中文註解：記錄目前正在前往的集章點
  let stampDescription = "點擊地圖上方的白色地標，派出導覽員前往集章。"; // 繁體中文註解：設定初始旅程說明
  let previousFrameTime = 0; // 繁體中文註解：記錄前一影格時間以計算移動步長
  let cameraFollowActive = false; // 繁體中文註解：保留初始全景並在角色開始移動後啟用跟隨
  let activeQuizIndex = -1; // 繁體中文註解：記錄目前正在作答的島嶼題目索引
  let dismissedQuizIndex = -1; // 繁體中文註解：避免關閉未作答題目後停留圈內時立即重複彈出
  let certificateVisible = false; // 繁體中文註解：阻止證書開啟時角色繼續移動
  let adventureRestartPending = false; // 繁體中文註解：標記重玩後需回到起始島重新開始
  const answersByStamp = new Array(stampDefinitions.length).fill(null); // 繁體中文註解：依島嶼保存已確認的答案
  const firstSubmissionByStamp = new Array(stampDefinitions.length).fill(false); // 繁體中文註解：記錄每座島是否已完成首次作答
  const answerCounts = { A: 0, B: 0, C: 0, D: 0 }; // 繁體中文註解：統計四種選項的確認作答次數
  let multiplayerStarted = false; // 繁體中文註解：記錄是否已向老師伺服器開始連線
  let connectedPlayerName = ""; // 繁體中文註解：保存目前已加入多人房間的玩家名稱
  let lastAnswer = null; // 繁體中文註解：記錄最新送出的答案以正確處理人格票數平手
  let raycaster; // 繁體中文註解：用於將滑鼠點擊投射到可行走地面
  let mouseNdc; // 繁體中文註解：儲存轉換為標準裝置座標的滑鼠位置
  let walkableGrid; // 繁體中文註解：快取平台、橋樑與障礙物形成的可行走網格
  const walkableSurfaces = []; // 繁體中文註解：儲存供滑鼠射線檢測的平台與橋面
  const walkObstacles = []; // 繁體中文註解：儲存樹木與建築的圓形碰撞範圍
  const bridgeWalkways = []; // 繁體中文註解：儲存橋面的方向、長度與可行走寬度
  const gridStep = 0.35; // 繁體中文註解：設定尋路網格間距以兼顧精度與效能
  const gridMinX = -23; // 繁體中文註解：設定尋路網格左側邊界
  const gridMinZ = -17; // 繁體中文註解：設定尋路網格上側邊界
  const gridWidth = 132; // 繁體中文註解：設定尋路網格水平節點數
  const gridHeight = 92; // 繁體中文註解：設定尋路網格垂直節點數
  const addWalkObstacle = (x, z, radius) => walkObstacles.push({ x, z, radius: radius + 0.38 }); // 繁體中文註解：加入含角色安全距離的圓形障礙物
  const pointInsidePlatform = (x, z) => platforms.some((platform) => Math.abs(x - platform.x) <= platformSize / 2 && Math.abs(z - platform.z) <= platformSize / 2); // 繁體中文註解：檢查位置是否位於任一方形平台上
  const makeMaterial = (color, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness }); // 繁體中文註解：建立柔和霧面材質
  const createFloorMaterial = (theme) => { // 繁體中文註解：依主題繪製不同顏色與圖樣的平台地板貼圖
    const canvas = document.createElement("canvas"); // 繁體中文註解：建立程序化地板貼圖畫布
    canvas.width = 512; // 繁體中文註解：設定地板貼圖水平解析度
    canvas.height = 512; // 繁體中文註解：設定地板貼圖垂直解析度
    const context = canvas.getContext("2d"); // 繁體中文註解：取得地板圖樣繪製環境
    const colors = { craft: ["#a77b5a", "#b58b65", "#8e684f", "#c39a70"], snow: ["#f7faf6", "#edf5f4"], waterfall: ["#b8d5ad", "#c8dfba", "#a9c99f"], sakura: ["#f2c5d0", "#f7d8df", "#eab2c2"], food: ["#d77b52", "#f0c36d", "#a9654d", "#f4dfb4"] }; // 繁體中文註解：準備五座島嶼各自的主色與圖樣色
    const palette = colors[theme] || colors.craft; // 繁體中文註解：依主題選取地板色票
    context.fillStyle = palette[0]; // 繁體中文註解：設定地板底色
    context.fillRect(0, 0, canvas.width, canvas.height); // 繁體中文註解：鋪滿地板貼圖底色
    if (theme === "craft") { // 繁體中文註解：繪製復古手作市集的木質拼板
      for (let row = 0; row < 8; row++) { const y = row * 64; context.fillStyle = palette[row % 4]; context.fillRect(0, y, 512, 62); context.strokeStyle = "rgba(91, 61, 43, 0.28)"; context.lineWidth = 3; context.beginPath(); context.moveTo(0, y + 63); context.lineTo(512, y + 63); context.stroke(); for (let seam = row % 2 ? 48 : 112; seam < 512; seam += 128) { context.beginPath(); context.moveTo(seam, y); context.lineTo(seam, y + 62); context.stroke(); } } // 繁體中文註解：以錯縫木板與暖棕接縫呈現復古木地板
      context.strokeStyle = "rgba(231, 195, 153, 0.25)"; context.lineWidth = 2; for (let grain = 0; grain < 24; grain++) { const y = (grain * 47 + 13) % 512; context.beginPath(); context.moveTo(12, y); context.bezierCurveTo(120, y - 5, 245, y + 5, 500, y); context.stroke(); } // 繁體中文註解：加上低對比木紋線條增添懷舊手作質感
    } // 繁體中文註解：結束復古木地板繪製
    if (theme === "snow") { // 繁體中文註解：繪製雪國的白色冰晶地板
      context.strokeStyle = "rgba(137, 183, 194, 0.28)"; context.lineWidth = 4; for (let line = 64; line < 512; line += 128) { context.beginPath(); context.moveTo(line, 0); context.lineTo(line, 512); context.moveTo(0, line); context.lineTo(512, line); context.stroke(); } // 繁體中文註解：以淡藍細線分隔雪白冰磚
      context.fillStyle = "rgba(188, 224, 229, 0.38)"; for (let flake = 0; flake < 24; flake++) { const x = (flake * 83 + 31) % 512; const y = (flake * 137 + 59) % 512; context.beginPath(); context.arc(x, y, 4, 0, Math.PI * 2); context.fill(); } // 繁體中文註解：點綴細小冰晶斑點
    } // 繁體中文註解：結束冰白地板繪製
    if (theme === "waterfall") { // 繁體中文註解：繪製高山瀑布島的淺綠石磚地面
      for (let row = 0; row < 8; row++) { for (let column = 0; column < 8; column++) { context.fillStyle = palette[(row + column) % 3]; context.fillRect(column * 64 + 2, row * 64 + 2, 60, 60); } } // 繁體中文註解：交錯淺綠與鼠尾草色方磚營造山林步道感
      context.strokeStyle = "rgba(91, 137, 96, 0.24)"; context.lineWidth = 3; context.strokeRect(12, 12, 488, 488); // 繁體中文註解：以柔和綠色框線整理地面邊界
    } // 繁體中文註解：結束淺綠地板繪製
    if (theme === "sakura") { // 繁體中文註解：繪製櫻花島的粉紅花瓣色磚
      for (let row = 0; row < 8; row++) { for (let column = 0; column < 8; column++) { context.fillStyle = palette[(row + column) % 3]; context.fillRect(column * 64 + 2, row * 64 + 2, 60, 60); } } // 繁體中文註解：以淺粉與櫻粉交錯鋪設方形地磚
      context.fillStyle = "rgba(255, 247, 248, 0.62)"; for (let petal = 0; petal < 32; petal++) { const x = (petal * 97 + 23) % 512; const y = (petal * 151 + 41) % 512; context.beginPath(); context.ellipse(x, y, 5, 3, petal, 0, Math.PI * 2); context.fill(); } // 繁體中文註解：散落淡白花瓣點綴粉色地面
    } // 繁體中文註解：結束櫻花粉地板繪製
    if (theme === "food") { // 繁體中文註解：繪製美食島直橫交錯的彩色方格地板
      for (let row = 0; row < 8; row++) { for (let column = 0; column < 8; column++) { context.fillStyle = palette[(row + column) % 4]; context.fillRect(column * 64, row * 64, 64, 64); } } // 繁體中文註解：以紅陶、金黃與奶油色交錯方格形成棋盤地板
      context.strokeStyle = "rgba(255, 242, 211, 0.78)"; context.lineWidth = 4; for (let line = 0; line <= 512; line += 64) { context.beginPath(); context.moveTo(line, 0); context.lineTo(line, 512); context.moveTo(0, line); context.lineTo(512, line); context.stroke(); } // 繁體中文註解：加上清晰橫向與直向接縫強化格狀效果
    } // 繁體中文註解：結束美食島方格地板繪製
    const texture = new THREE.CanvasTexture(canvas); // 繁體中文註解：將地板圖樣轉為 Three.js 貼圖
    texture.colorSpace = THREE.SRGBColorSpace; // 繁體中文註解：使用正確的地板顏色空間
    texture.wrapS = THREE.RepeatWrapping; // 繁體中文註解：設定貼圖水平延展方式
    texture.wrapT = THREE.RepeatWrapping; // 繁體中文註解：設定貼圖垂直延展方式
    return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.86 }); // 繁體中文註解：建立低反光且保留圖樣的地板材質
  }; // 繁體中文註解：結束主題地板材質建立函式
  const makeBox = (parent, x, y, z, width, height, depth, material, cast = true, receive = true) => { // 繁體中文註解：建立指定位置與尺寸的方塊
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material); // 繁體中文註解：建立方塊網格
    mesh.position.set(x, y, z); // 繁體中文註解：設定方塊位置
    mesh.castShadow = cast; // 繁體中文註解：設定方塊是否投射陰影
    mesh.receiveShadow = receive; // 繁體中文註解：設定方塊是否接收陰影
    parent.add(mesh); // 繁體中文註解：將方塊加入指定群組或場景
    return mesh; // 繁體中文註解：回傳方塊以便追加旋轉等設定
  }; // 繁體中文註解：結束方塊建立函式
  const makeCylinder = (parent, x, y, z, radiusTop, radiusBottom, height, material, segments = 8) => { // 繁體中文註解：建立低多邊形圓柱
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material); // 繁體中文註解：建立圓柱網格
    mesh.position.set(x, y, z); // 繁體中文註解：設定圓柱位置
    mesh.castShadow = true; // 繁體中文註解：讓圓柱投射柔和陰影
    mesh.receiveShadow = true; // 繁體中文註解：讓圓柱接收柔和陰影
    parent.add(mesh); // 繁體中文註解：將圓柱加入指定群組或場景
    return mesh; // 繁體中文註解：回傳圓柱網格
  }; // 繁體中文註解：結束圓柱建立函式
  const makeSphere = (parent, x, y, z, radius, material, segments = 8) => { // 繁體中文註解：建立低多邊形球體
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, 6), material); // 繁體中文註解：建立球體網格
    mesh.position.set(x, y, z); // 繁體中文註解：設定球體位置
    mesh.castShadow = true; // 繁體中文註解：讓球體投射柔和陰影
    mesh.receiveShadow = true; // 繁體中文註解：讓球體接收柔和陰影
    parent.add(mesh); // 繁體中文註解：將球體加入指定群組或場景
    return mesh; // 繁體中文註解：回傳球體網格
  }; // 繁體中文註解：結束球體建立函式
  const createTree = (x, z, scale = 1, foliageColor = "#73bd82") => { // 繁體中文註解：以圓柱與球體拼出指定色彩的低多邊形樹
    addWalkObstacle(x, z, 0.3 * scale); // 繁體中文註解：避免角色穿過樹幹
    const group = new THREE.Group(); // 繁體中文註解：建立樹木群組
    group.position.set(x, 0.68, z); // 繁體中文註解：將樹木放在平台表面
    group.scale.setScalar(scale); // 繁體中文註解：設定樹木整體大小
    makeCylinder(group, 0, 0.68, 0, 0.13, 0.19, 1.36, makeMaterial("#9a6748"), 7); // 繁體中文註解：以多邊形圓柱製作樹幹
    makeSphere(group, 0, 1.78, 0, 0.76, makeMaterial(foliageColor), 8); // 繁體中文註解：以低面數球體製作樹冠
    makeSphere(group, -0.43, 1.58, 0.1, 0.48, makeMaterial(foliageColor), 7); // 繁體中文註解：補上樹冠左側葉團
    makeSphere(group, 0.4, 1.6, -0.08, 0.5, makeMaterial(foliageColor), 7); // 繁體中文註解：補上樹冠右側葉團
    scene.add(group); // 繁體中文註解：將整棵樹加入場景
  }; // 繁體中文註解：結束樹木建立函式
  const createBench = (x, z, rotation = 0) => { // 繁體中文註解：以方塊與圓柱組合長椅
    addWalkObstacle(x, z, 0.72); // 繁體中文註解：避免角色穿過長椅
    const group = new THREE.Group(); // 繁體中文註解：建立長椅群組
    group.position.set(x, 0.78, z); // 繁體中文註解：將長椅放在平台上方
    group.rotation.y = rotation; // 繁體中文註解：設定長椅朝向
    const wood = makeMaterial("#c68d55"); // 繁體中文註解：設定木質椅板材質
    const metal = makeMaterial("#627b7d"); // 繁體中文註解：設定椅腳金屬材質
    makeBox(group, 0, 0.32, 0, 1.5, 0.13, 0.42, wood); // 繁體中文註解：製作長椅座面
    makeBox(group, 0, 0.75, -0.17, 1.5, 0.55, 0.12, wood); // 繁體中文註解：製作長椅靠背
    makeCylinder(group, -0.55, 0.15, 0, 0.055, 0.055, 0.38, metal, 6); // 繁體中文註解：製作長椅左前椅腳
    makeCylinder(group, 0.55, 0.15, 0, 0.055, 0.055, 0.38, metal, 6); // 繁體中文註解：製作長椅右前椅腳
    makeCylinder(group, -0.55, 0.43, -0.17, 0.045, 0.045, 0.7, metal, 6); // 繁體中文註解：製作長椅左後支架
    makeCylinder(group, 0.55, 0.43, -0.17, 0.045, 0.045, 0.7, metal, 6); // 繁體中文註解：製作長椅右後支架
    scene.add(group); // 繁體中文註解：將長椅加入場景
  }; // 繁體中文註解：結束長椅建立函式
  const createLamp = (x, z) => { // 繁體中文註解：以圓柱與球體製作路燈
    addWalkObstacle(x, z, 0.22); // 繁體中文註解：避免角色穿過路燈柱
    const group = new THREE.Group(); // 繁體中文註解：建立路燈群組
    group.position.set(x, 0.68, z); // 繁體中文註解：將路燈放在平台表面
    const metal = makeMaterial("#687d7e"); // 繁體中文註解：設定燈柱金屬材質
    makeCylinder(group, 0, 1.05, 0, 0.065, 0.09, 2.1, metal, 7); // 繁體中文註解：製作路燈直立燈柱
    makeCylinder(group, 0, 2.08, 0, 0.3, 0.2, 0.18, metal, 7); // 繁體中文註解：製作燈罩
    makeSphere(group, 0, 1.96, 0, 0.2, makeMaterial("#ffe6a1"), 8); // 繁體中文註解：製作暖色球形燈泡
    scene.add(group); // 繁體中文註解：將路燈加入場景
  }; // 繁體中文註解：結束路燈建立函式
  const addHazardStripes = (centerX, centerZ) => { // 繁體中文註解：在平台外側貼上黃黑斜條紋
    const dark = makeMaterial("#263941", 0.92); // 繁體中文註解：設定斜條紋的深色材質
    const yellow = makeMaterial("#f4c94e", 0.72); // 繁體中文註解：設定斜條紋的黃色材質
    makeBox(scene, centerX, 0.31, centerZ + platformSize / 2 + 0.035, platformSize, 0.56, 0.07, dark, false, true); // 繁體中文註解：建立平台前側深色條紋底板
    for (let offset = -platformSize / 2 + 0.18; offset < platformSize / 2; offset += 0.58) { // 繁體中文註解：沿平台側面排列斜紋
      const stripe = makeBox(scene, centerX + offset, 0.31, centerZ + platformSize / 2 + 0.09, 0.2, 0.74, 0.045, yellow, false, true); // 繁體中文註解：建立一條黃色斜紋
      stripe.rotation.z = -0.48; // 繁體中文註解：旋轉斜紋形成警示斜線
    } // 繁體中文註解：結束平台斜紋排列
  }; // 繁體中文註解：結束警示條紋建立函式
  const createPlatform = (centerX, centerZ, index) => { // 繁體中文註解：建立方形浮台與平台上的休憩設施
    const theme = platforms[index].theme; // 繁體中文註解：取得此平台對應的主題
    const deck = createFloorMaterial(theme); // 繁體中文註解：依主題套用專屬顏色與地板樣式
    const base = makeMaterial("#7a9fa2"); // 繁體中文註解：設定平台側壁的藍綠色材質
    makeBox(scene, centerX, 0.32, centerZ, platformSize, platformHeight, platformSize, base); // 繁體中文註解：製作厚實方形平台基座
    const platformSurface = makeBox(scene, centerX, 0.69, centerZ, platformSize - 0.08, 0.12, platformSize - 0.08, deck); // 繁體中文註解：鋪設平台淺色木質表面
    walkableSurfaces.push(platformSurface); // 繁體中文註解：將平台表面加入滑鼠射線可選取的地面
    addHazardStripes(centerX, centerZ); // 繁體中文註解：在平台前側增加黃黑安全斜紋
    if (theme !== "craft") makeBox(scene, centerX - 0.92, 0.76, centerZ, 0.14, 0.035, 6.2, makeMaterial("#d6bd8b"), false, true); // 繁體中文註解：其他島保留中央木質步道並讓手作島留出市集空間
    if (theme === "craft") createCraftIsland(centerX, centerZ); // 繁體中文註解：佈置療癒手作工坊小鎮
    if (theme === "snow") createSnowIsland(centerX, centerZ); // 繁體中文註解：佈置滑雪雪山、木橋與溫泉湯屋
    if (theme === "waterfall") createWaterfallIsland(centerX, centerZ); // 繁體中文註解：佈置高山瀑布與健行步道
    if (theme === "sakura") createSakuraIsland(centerX, centerZ); // 繁體中文註解：佈置櫻花野餐公園
    if (theme === "food") createFoodIsland(centerX, centerZ); // 繁體中文註解：佈置各國美食街區
  }; // 繁體中文註解：結束平台建立函式
  const createBridge = (from, to) => { // 繁體中文註解：依兩座平台位置建立黃色欄杆橋
    const differenceX = to.x - from.x; // 繁體中文註解：計算橋樑在水平軸上的方向
    const differenceZ = to.z - from.z; // 繁體中文註解：計算橋樑在深度軸上的方向
    const distance = Math.hypot(differenceX, differenceZ); // 繁體中文註解：計算兩座平台中心之間的距離
    const directionX = differenceX / distance; // 繁體中文註解：取得橋樑水平方向單位向量
    const directionZ = differenceZ / distance; // 繁體中文註解：取得橋樑深度方向單位向量
    const edgeOffset = platformSize / 2 / Math.max(Math.abs(directionX), Math.abs(directionZ)); // 繁體中文註解：計算橋樑到達方形平台邊緣的距離
    const bridgeLength = distance - edgeOffset * 2 + 0.12; // 繁體中文註解：計算跨越兩座平台邊緣間隙的橋長
    bridgeWalkways.push({ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, directionX, directionZ, length: bridgeLength / 2 + 0.14, halfWidth: 0.34 }); // 繁體中文註解：記錄橋面可通行的中心走道
    const group = new THREE.Group(); // 繁體中文註解：建立可旋轉的橋面與欄杆群組
    group.position.set((from.x + to.x) / 2, 0, (from.z + to.z) / 2); // 繁體中文註解：將橋樑置於兩座平台之間
    group.rotation.y = Math.atan2(-directionZ, directionX); // 繁體中文註解：讓橋樑朝向相鄰平台
    const yellow = makeMaterial("#f2c64b", 0.65); // 繁體中文註解：設定欄杆明亮黃色材質
    const bridgeDeck = makeMaterial("#c7b98f"); // 繁體中文註解：設定橋面木質材質
    const bridgeSurface = makeBox(group, 0, 0.72, 0, bridgeLength, 0.14, 1.42, bridgeDeck); // 繁體中文註解：鋪設連接平台的橋面
    walkableSurfaces.push(bridgeSurface); // 繁體中文註解：將橋面加入滑鼠射線可選取的地面
    for (const side of [-0.62, 0.62]) { // 繁體中文註解：在橋面兩側分別安裝欄杆
      for (const offset of [-bridgeLength / 2 + 0.12, 0, bridgeLength / 2 - 0.12]) { makeCylinder(group, offset, 1.13, side, 0.045, 0.045, 0.82, yellow, 7); } // 繁體中文註解：排列橋樑的垂直黃色欄杆柱
      const upperRail = makeCylinder(group, 0, 1.48, side, 0.055, 0.055, bridgeLength, yellow, 7); // 繁體中文註解：建立橋樑上方的水平扶手
      upperRail.rotation.z = Math.PI / 2; // 繁體中文註解：將圓柱扶手轉為沿橋身方向
      const lowerRail = makeCylinder(group, 0, 1.12, side, 0.04, 0.04, bridgeLength, yellow, 7); // 繁體中文註解：建立橋樑下方的水平橫桿
      lowerRail.rotation.z = Math.PI / 2; // 繁體中文註解：將橫桿轉為沿橋身方向
    } // 繁體中文註解：結束橋樑兩側欄杆配置
    scene.add(group); // 繁體中文註解：將橋面與欄杆加入場景
  }; // 繁體中文註解：結束橋樑建立函式
  const createCone = (x, y, z, radius, height, color, sides = 6) => { // 繁體中文註解：建立低多邊形圓錐山峰或屋頂
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(radius, height, sides), makeMaterial(color)); // 繁體中文註解：建立圓錐幾何與指定材質
    mesh.position.set(x, y, z); // 繁體中文註解：設定圓錐位置
    mesh.castShadow = true; // 繁體中文註解：讓圓錐投射柔和陰影
    mesh.receiveShadow = true; // 繁體中文註解：讓圓錐接收柔和陰影
    scene.add(mesh); // 繁體中文註解：將圓錐加入場景
    return mesh; // 繁體中文註解：回傳圓錐以便調整方向
  }; // 繁體中文註解：結束圓錐建立函式
  const createSign = (x, y, z, text, backgroundColor, width = 2.1, height = 0.78, fontSize = 92, parent = scene) => { // 繁體中文註解：製作可顯示繁體中文名稱的立體招牌
    const canvas = document.createElement("canvas"); // 繁體中文註解：建立招牌文字繪製畫布
    canvas.width = 512; // 繁體中文註解：設定招牌紋理水平解析度
    canvas.height = 128; // 繁體中文註解：設定招牌紋理垂直解析度
    const context = canvas.getContext("2d"); // 繁體中文註解：取得二維文字繪圖環境
    context.fillStyle = backgroundColor; // 繁體中文註解：設定招牌底色
    context.fillRect(0, 0, canvas.width, canvas.height); // 繁體中文註解：填滿招牌底色
    context.strokeStyle = "#fff1c8"; // 繁體中文註解：設定招牌內框顏色
    context.lineWidth = 9; // 繁體中文註解：設定招牌內框寬度
    context.strokeRect(7, 7, canvas.width - 14, canvas.height - 14); // 繁體中文註解：繪製招牌裝飾內框
    context.fillStyle = "#49372e"; // 繁體中文註解：設定高對比深色招牌文字
    context.font = `bold ${fontSize}px "Microsoft JhengHei", sans-serif`; // 繁體中文註解：設定適合遠距辨識的繁體中文字型
    context.textAlign = "center"; // 繁體中文註解：讓招牌文字水平置中
    context.textBaseline = "middle"; // 繁體中文註解：讓招牌文字垂直置中
    context.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 30); // 繁體中文註解：將用途名稱繪入招牌紋理
    const texture = new THREE.CanvasTexture(canvas); // 繁體中文註解：建立 Three.js 招牌貼圖
    texture.colorSpace = THREE.SRGBColorSpace; // 繁體中文註解：使用正確的招牌顏色空間
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture })); // 繁體中文註解：建立清晰易讀的正面文字招牌
    sign.position.set(x, y, z); // 繁體中文註解：設定招牌在建築正面的位置
    parent.add(sign); // 繁體中文註解：將文字招牌加入指定場景或攤位群組
  }; // 繁體中文註解：結束繁體中文招牌函式
  const createShop = (x, z, wallColor, roofColor, awningColor, width = 2.5, label = "特色小店", style = "shop") => { // 繁體中文註解：建立依用途調整外觀並附有店名的主題建築
    addWalkObstacle(x, z, Math.max(1.35, width * 0.58)); // 繁體中文註解：設定店面與屋簷的角色阻擋範圍
    makeBox(scene, x, 1.72, z, width, 1.9, 1.9, makeMaterial(wallColor)); // 繁體中文註解：搭建小店木造牆身
    const roof = createCone(x, 3.04, z, width * (style === "cafe" ? 0.7 : 0.86), style === "cafe" ? 1.0 : 1.45, roofColor, 4); // 繁體中文註解：依餐廳或咖啡館用途調整屋頂輪廓
    roof.rotation.y = Math.PI / 4; // 繁體中文註解：旋轉屋頂使屋簷對齊店面牆角
    makeBox(scene, x, 1.31, z + 0.96, 0.52, 1.08, 0.08, makeMaterial("#684735")); // 繁體中文註解：安裝木造店門
    makeBox(scene, x - width * 0.29, 1.88, z + 0.98, 0.46, 0.48, 0.1, makeMaterial("#9ed5d2")); // 繁體中文註解：安裝左側展示窗
    makeBox(scene, x + width * 0.29, 1.88, z + 0.98, 0.46, 0.48, 0.1, makeMaterial("#9ed5d2")); // 繁體中文註解：安裝右側展示窗
    makeBox(scene, x, 2.3, z + 1.1, width * 0.98, 0.16, 0.42, makeMaterial(awningColor)); // 繁體中文註解：加入符合店面用途的彩色遮雨棚
    createSign(x, 2.72, z + 1.48, label, awningColor, width * 0.88); // 繁體中文註解：在店面外牆掛上醒目的用途名稱
    if (style === "restaurant") { makeCylinder(scene, x + width * 0.38, 2.78, z - 0.45, 0.22, 0.22, 1.1, makeMaterial("#8b6653"), 7); } // 繁體中文註解：為料理餐廳加上醒目的排煙煙囪
    if (style === "cafe") { makeBox(scene, x - width * 0.34, 1.05, z + 1.75, 0.12, 0.55, 0.12, makeMaterial("#76533e")); makeBox(scene, x + width * 0.34, 1.05, z + 1.75, 0.12, 0.55, 0.12, makeMaterial("#76533e")); makeBox(scene, x, 1.34, z + 1.75, width * 0.88, 0.1, 0.9, makeMaterial(awningColor)); } // 繁體中文註解：為咖啡館加上獨立的露天遮陽棚
  }; // 繁體中文註解：結束小店建立函式
  const createMarketStall = (x, z, label, canopyColor, counterColor, rotation = 0, snowCap = false) => { // 繁體中文註解：建立開放式手作市集攤位
    addWalkObstacle(x, z, 1.48); // 繁體中文註解：設定市集攤位的角色阻擋範圍
    const stall = new THREE.Group(); // 繁體中文註解：建立可依環形市集方向旋轉的攤位群組
    stall.position.set(x, 0, z); // 繁體中文註解：將攤位群組放到指定位置
    stall.rotation.y = rotation; // 繁體中文註解：讓攤位面向中央通道
    for (const sideX of [-1.12, 1.12]) { for (const sideZ of [-0.62, 0.62]) { makeCylinder(stall, sideX, 1.62, sideZ, 0.055, 0.07, 1.72, makeMaterial("#75523c"), 6); } } // 繁體中文註解：以四根木柱支撐市集攤棚
    makeBox(stall, 0, 2.48, 0, 2.65, 0.16, 1.62, makeMaterial(canopyColor)); // 繁體中文註解：搭建攤位彩色布棚頂
    if (snowCap) makeBox(stall, 0, 2.58, 0, 2.72, 0.045, 1.68, makeMaterial("#f6fbf7")); // 繁體中文註解：只替冬日手作攤棚鋪上薄薄積雪
    for (let panel = 0; panel < 4; panel++) { makeBox(stall, -0.98 + panel * 0.65, 2.36, 0.8, 0.64, 0.26, 0.08, makeMaterial(panel % 2 ? "#f5dfb2" : canopyColor)); } // 繁體中文註解：製作攤棚前緣的交錯布幔
    makeBox(stall, 0, 1.18, 0.52, 2.3, 0.7, 0.52, makeMaterial(counterColor)); // 繁體中文註解：搭建方便展示作品的木質攤位櫃檯
    makeBox(stall, 0, 1.56, 0.54, 2.42, 0.1, 0.64, makeMaterial("#c8945e")); // 繁體中文註解：加上寬敞的手作展示檯面
    createSign(0, 1.93, 0.9, label, canopyColor, 2.0, 0.78, 92, stall); // 繁體中文註解：在攤棚正面標出手作項目
    scene.add(stall); // 繁體中文註解：將完整攤位加入場景
  }; // 繁體中文註解：結束市集攤位建立函式
  const createJapaneseBathhouse = (x, z) => { // 繁體中文註解：建造外觀鮮明的日式木造溫泉會館
    addWalkObstacle(x, z, 1.78); // 繁體中文註解：避免角色穿過湯屋並保留門前通行空間
    makeBox(scene, x, 1.83, z, 3.65, 2.12, 2.55, makeMaterial("#bd8056")); // 繁體中文註解：搭建暖色木造溫泉會館主體
    const roof = createCone(x, 3.27, z - 0.08, 2.7, 1.12, "#694536", 4); // 繁體中文註解：搭建深栗色日式斜屋頂
    roof.rotation.y = Math.PI / 4; // 繁體中文註解：調整日式屋頂斜面方向
    makeBox(scene, x, 1.45, z + 1.31, 1.12, 1.35, 0.1, makeMaterial("#e5c494")); // 繁體中文註解：安裝暖米色木框紙門作為會館入口
    for (let lattice = 0; lattice < 5; lattice++) { makeBox(scene, x - 1.35 + lattice * 0.67, 1.85, z + 1.35, 0.07, 1.1, 0.08, makeMaterial("#754a34")); } // 繁體中文註解：在入口窗面加入暖棕色日式木格柵
    makeBox(scene, x, 2.47, z + 1.55, 2.82, 0.86, 0.2, makeMaterial("#8f4c38")); // 繁體中文註解：安裝紅棕色溫泉會館招牌框
    createSign(x, 2.47, z + 1.68, "溫泉會館", "#f2d29a", 2.62); // 繁體中文註解：以暖米色底牌標示溫泉會館
    for (const side of [-1, 1]) { makeCylinder(scene, x + side * 1.62, 1.95, z + 2.15, 0.075, 0.09, 2.4, makeMaterial("#704832"), 6); } // 繁體中文註解：在會館入口前立起木造門柱
    makeBox(scene, x, 3.14, z + 2.15, 3.45, 0.2, 0.16, makeMaterial("#704832")); // 繁體中文註解：搭建溫泉入口木門橫樑
    createSign(x, 3.22, z + 2.27, "溫泉會館", "#f2d29a", 3.0, 1.0, 112); // 繁體中文註解：在入口門樓以大字清楚標示溫泉會館
    for (const side of [-1, 1]) { makeCylinder(scene, x + side * 2.05, 2.13, z + 1.25, 0.055, 0.055, 1.0, makeMaterial("#593f34"), 6); makeSphere(scene, x + side * 2.05, 2.12, z + 1.25, 0.28, makeMaterial("#d75a43"), 8); makeCylinder(scene, x + side * 2.05, 1.82, z + 1.25, 0.29, 0.29, 0.1, makeMaterial("#f6d990"), 8); } // 繁體中文註解：在入口兩側掛上紅燈籠與金色燈座
  }; // 繁體中文註解：結束溫泉會館建築函式
  const createPineTree = (x, z, scale = 1) => { // 繁體中文註解：建立低多邊形松樹
    addWalkObstacle(x, z, 0.34 * scale); // 繁體中文註解：避免角色穿過松樹樹幹
    const group = new THREE.Group(); // 繁體中文註解：建立松樹群組
    group.position.set(x, 0.76, z); // 繁體中文註解：將松樹放在平台表面
    group.scale.setScalar(scale); // 繁體中文註解：設定松樹大小
    makeCylinder(group, 0, 0.55, 0, 0.11, 0.15, 1.1, makeMaterial("#79543c"), 6); // 繁體中文註解：製作松樹樹幹
    const lower = createCone(0, 1.28, 0, 0.82, 1.35, "#327c62", 7); // 繁體中文註解：建立松樹下層枝葉
    const middle = createCone(0, 1.88, 0, 0.62, 1.25, "#438c6b", 7); // 繁體中文註解：建立松樹中層枝葉
    const upper = createCone(0, 2.42, 0, 0.42, 1.05, "#62a87d", 7); // 繁體中文註解：建立松樹頂層枝葉
    group.add(lower, middle, upper); // 繁體中文註解：將松樹枝葉加入樹木群組
    group.traverse((part) => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } }); // 繁體中文註解：讓松樹枝葉產生並接收陰影
    scene.add(group); // 繁體中文註解：將松樹加入場景
  }; // 繁體中文註解：結束松樹建立函式
  const createSakuraTree = (x, z, scale = 1) => { // 繁體中文註解：建立盛開粉紅櫻花樹
    addWalkObstacle(x, z, 0.34 * scale); // 繁體中文註解：避免角色穿過櫻花樹樹幹
    const group = new THREE.Group(); // 繁體中文註解：建立櫻花樹群組
    group.position.set(x, 0.76, z); // 繁體中文註解：將櫻花樹放在平台表面
    group.scale.setScalar(scale); // 繁體中文註解：設定櫻花樹大小
    makeCylinder(group, 0, 0.95, 0, 0.13, 0.18, 1.9, makeMaterial("#80593f"), 7); // 繁體中文註解：製作櫻花樹木質樹幹
    makeSphere(group, 0, 2.15, 0, 0.78, makeMaterial("#f2a9c5"), 8); // 繁體中文註解：製作櫻花樹中央花冠
    makeSphere(group, -0.48, 1.96, 0.08, 0.5, makeMaterial("#ffc4d8"), 7); // 繁體中文註解：製作左側粉紅花團
    makeSphere(group, 0.48, 1.98, -0.08, 0.52, makeMaterial("#e991b7"), 7); // 繁體中文註解：製作右側粉紅花團
    makeSphere(group, 0, 2.55, -0.04, 0.46, makeMaterial("#f6b6ce"), 7); // 繁體中文註解：補上樹冠頂端花團
    scene.add(group); // 繁體中文註解：將櫻花樹加入場景
  }; // 繁體中文註解：結束櫻花樹建立函式
  function makeChibi(options = {}) { // 繁體中文註解：建立可自訂服裝與裝備的球頭膠囊身迷你遊客
    const group = new THREE.Group(); // 繁體中文註解：建立迷你遊客主群組
    const shirtColor = options.shirtColor || "#e78058"; // 繁體中文註解：讀取上衣顏色或使用暖色預設值
    const hairColor = options.hairColor || "#49382f"; // 繁體中文註解：讀取頭髮顏色或使用深棕預設值
    const skinColor = options.skinColor || "#f4c9a7"; // 繁體中文註解：讀取膚色或使用柔和膚色預設值
    const hairStyle = options.hairStyle || "short"; // 繁體中文註解：讀取主角短髮或長髮設定
    const outfit = options.outfit || ""; // 繁體中文註解：讀取玩家選擇的服裝造型
    const isLooseShirt = outfit === "loose-shirt"; // 繁體中文註解：辨識寬鬆襯衫以調整上衣輪廓
    const bodyRadius = isLooseShirt ? 0.34 : 0.29; // 繁體中文註解：依服裝輪廓調整身體膠囊半徑
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(bodyRadius, 1.2 - bodyRadius * 2, 4, 8), makeMaterial(shirtColor)); // 繁體中文註解：固定身體高 1.2，與直徑 0.8 的球形頭保持 1:1.5 比例
    body.position.set(0, 1.31, 0); // 繁體中文註解：將身體安置在腿部關節上方
    body.castShadow = true; // 繁體中文註解：讓身體投射柔和陰影
    group.add(body); // 繁體中文註解：將身體加入迷你遊客
    makeSphere(group, 0, 2.2, 0, 0.4, makeMaterial(skinColor), 10); // 繁體中文註解：用球體製作直徑 0.8 的頭部
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.43, 9, 6), makeMaterial(hairColor)); // 繁體中文註解：以低面數球體製作頭髮
    hair.position.set(0, 2.46, -0.035); // 繁體中文註解：將頭髮放在頭頂後側
    hair.scale.set(1, 0.48, 1); // 繁體中文註解：壓扁髮球形成自然髮型
    hair.castShadow = true; // 繁體中文註解：讓頭髮投射柔和陰影
    group.add(hair); // 繁體中文註解：將頭髮加入迷你遊客
    if (hairStyle === "long") { for (const side of [-1, 1]) { const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.48, 3, 7), makeMaterial(hairColor)); lock.position.set(side * 0.31, 2.03, 0.02); lock.castShadow = true; group.add(lock); } } // 繁體中文註解：在頭部兩側加上垂至肩膀的長髮髮束
    makeSphere(group, -0.13, 2.23, 0.35, 0.04, makeMaterial("#493d35"), 6); // 繁體中文註解：製作左側眼睛
    makeSphere(group, 0.13, 2.23, 0.35, 0.04, makeMaterial("#493d35"), 6); // 繁體中文註解：製作右側眼睛
    if (options.helmet) { const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.46, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), makeMaterial(options.helmetColor || "#f2c64b")); helmet.position.set(0, 2.48, 0); helmet.castShadow = true; group.add(helmet); makeCylinder(group, 0, 2.38, 0, 0.46, 0.46, 0.1, makeMaterial(options.helmetColor || "#f2c64b"), 9); } // 繁體中文註解：依設定加上低多邊形安全帽與帽沿
    if (options.backpack) { makeBox(group, 0, 1.34, -0.38, 0.48, 0.6, 0.28, makeMaterial(options.backpackColor || "#47836d")); makeBox(group, -0.22, 1.38, 0.2, 0.08, 0.52, 0.06, makeMaterial(options.backpackColor || "#47836d")); makeBox(group, 0.22, 1.38, 0.2, 0.08, 0.52, 0.06, makeMaterial(options.backpackColor || "#47836d")); } // 繁體中文註解：依設定加上背包與兩條肩帶
    if (outfit === "cotton-apron") {
      const apronMaterial = makeMaterial(options.outfitAccent || "#eee3cb");
      makeBox(group, 0, 1.24, 0.31, 0.38, 0.56, 0.07, apronMaterial);
      const leftStrap = makeBox(group, -0.12, 1.61, 0.29, 0.065, 0.4, 0.06, apronMaterial);
      const rightStrap = makeBox(group, 0.12, 1.61, 0.29, 0.065, 0.4, 0.06, apronMaterial);
      leftStrap.rotation.z = -0.28;
      rightStrap.rotation.z = 0.28;
      makeBox(group, 0, 1.12, 0.34, 0.48, 0.08, 0.07, apronMaterial);
      makeBox(group, 0, 1.22, 0.365, 0.23, 0.2, 0.025, makeMaterial("#d8c8a7"));
      makeBox(group, 0, 1.32, 0.38, 0.23, 0.025, 0.025, makeMaterial("#c9b894"));
    } // 繁體中文註解：為燕麥色棉麻圍裙加上交叉肩帶與大口袋
    if (outfit === "japanese-robe") {
      const robeMaterial = makeMaterial(options.shirtColor || "#203d61");
      const lapelMaterial = makeMaterial("#eadfc9");
      const leftLapel = makeBox(group, -0.12, 1.48, 0.36, 0.1, 0.63, 0.07, lapelMaterial);
      const rightLapel = makeBox(group, 0.12, 1.48, 0.38, 0.1, 0.63, 0.07, lapelMaterial);
      leftLapel.rotation.z = 0.5;
      rightLapel.rotation.z = -0.5;
      makeBox(group, 0, 1.02, 0.39, 0.1, 0.4, 0.07, lapelMaterial);
      const sashMaterial = makeMaterial("#d9c99e");
      makeCylinder(group, 0, 0.805, 0, 0.29, 0.46, 0.89, robeMaterial, 8);
      makeBox(group, 0, 1.02, 0.35, 0.55, 0.12, 0.08, sashMaterial);
    } // 繁體中文註解：以小腿長度深藍袍裙、米色交疊衣襟與素面腰帶呈現日式浴袍
    if (outfit === "windbreaker") {
      const seamMaterial = makeMaterial(options.outfitAccent || "#c5c8a4");
      makeBox(group, 0, 1.34, 0.31, 0.035, 0.82, 0.07, seamMaterial);
      makeBox(group, 0, 1.79, 0.03, 0.42, 0.17, 0.36, makeMaterial(shirtColor));
      const leftPanel = makeBox(group, -0.23, 1.62, 0.27, 0.05, 0.28, 0.045, seamMaterial);
      const rightPanel = makeBox(group, 0.23, 1.62, 0.27, 0.05, 0.28, 0.045, seamMaterial);
      leftPanel.rotation.z = -0.2;
      rightPanel.rotation.z = 0.2;
      makeBox(group, 0, 0.98, 0.3, 0.5, 0.06, 0.06, seamMaterial);
    } // 繁體中文註解：以軍綠外套、立領、拉鍊與防風拼接線呈現戶外機能感
    if (outfit === "spring-dress") {
      makeCylinder(group, 0, 0.82, 0, 0.22, 0.4, 0.38, makeMaterial(options.outfitAccent || "#fff0c8"), 8);
      const petalMaterial = makeMaterial("#e78fa3");
      const flowerCenterMaterial = makeMaterial("#fff3c4");
      for (const [x, y, z] of [[-0.13, 0.8, 0.3], [0.12, 0.73, 0.31], [0.02, 0.93, 0.27]]) {
        for (const [offsetX, offsetY] of [[-0.03, 0], [0.03, 0], [0, -0.03], [0, 0.03]]) makeSphere(group, x + offsetX, y + offsetY, z, 0.025, petalMaterial, 5);
        makeSphere(group, x, y, z + 0.015, 0.018, flowerCenterMaterial, 5);
      }
    } // 繁體中文註解：以鵝黃裙擺與柔和碎花呈現輕盈春遊洋裝
    if (outfit === "loose-shirt") {
      const stripeMaterial = makeMaterial(options.outfitAccent || "#f1f5f0");
      makeBox(group, 0, 1.27, 0.34, 0.035, 0.54, 0.05, stripeMaterial);
      for (const stripeX of [-0.19, 0.19]) makeBox(group, stripeX, 1.35, 0.3, 0.025, 0.48, 0.035, stripeMaterial);
      makeSphere(group, 0, 1.48, 0.39, 0.025, makeMaterial("#fff6dd"), 5);
      makeSphere(group, 0, 1.29, 0.39, 0.025, makeMaterial("#fff6dd"), 5);
    } // 繁體中文註解：為淺藍寬鬆襯衫加入條紋門襟與袖口細節
    if (options.skis) { for (const side of [-1, 1]) { const ski = makeBox(group, side * 0.16, 0.06, 0.12, 0.12, 0.08, 1.15, makeMaterial("#45525a")); ski.rotation.x = options.slopeAngle || 0; } } // 繁體中文註解：依設定在雙腳下安裝滑雪板
    const arms = []; // 繁體中文註解：儲存手臂活動關節
    const legs = []; // 繁體中文註解：儲存腿部活動關節
    for (const side of [-1, 1]) { // 繁體中文註解：建立左右兩側手臂與腿部
      const shoulder = new THREE.Group(); // 繁體中文註解：建立手臂肩關節群組
      shoulder.position.set(side * (isLooseShirt ? 0.41 : 0.37), 1.67, 0); // 繁體中文註解：將肩關節安裝於身體兩側並為寬鬆襯衫微調落肩
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.44, 3, 7), makeMaterial(shirtColor)); // 繁體中文註解：使用膠囊幾何製作手臂
      arm.position.y = -0.3; // 繁體中文註解：將手臂垂掛於肩關節下方
      arm.castShadow = true; // 繁體中文註解：讓手臂投射柔和陰影
      shoulder.add(arm); // 繁體中文註解：將手臂掛到肩關節群組
      if (isLooseShirt) makeCylinder(shoulder, 0, -0.47, 0, 0.112, 0.112, 0.07, makeMaterial(options.outfitAccent || "#f1f5f0"), 7); // 繁體中文註解：為休閒襯衫袖口加上微捲袖口
      group.add(shoulder); // 繁體中文註解：將肩關節加入迷你遊客
      arms.push(shoulder); // 繁體中文註解：記錄手臂關節供走路動畫使用
      const hip = new THREE.Group(); // 繁體中文註解：建立腿部髖關節群組
      hip.position.set(side * 0.16, 0.84, 0); // 繁體中文註解：將髖關節安裝在身體下方
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 3, 7), makeMaterial(options.pantsColor || "#526979")); // 繁體中文註解：使用膠囊幾何製作腿部
      leg.position.y = -0.39; // 繁體中文註解：將腿部垂掛於髖關節
      if (options.sitting) { hip.position.y = 0.78; leg.position.set(0, -0.3, 0.3); leg.rotation.x = Math.PI / 2; } // 繁體中文註解：讓野餐遊客的腿向前伸出呈現坐姿
      leg.castShadow = true; // 繁體中文註解：讓腿部投射柔和陰影
      hip.add(leg); // 繁體中文註解：將腿部掛到髖關節群組
      group.add(hip); // 繁體中文註解：將髖關節加入迷你遊客
      legs.push(hip); // 繁體中文註解：記錄髖關節供走路動畫使用
    } // 繁體中文註解：結束左右手腳建立
    group.position.set(options.x || 0, 0.76, options.z || 0); // 繁體中文註解：設定遊客所在位置與平台高度
    group.position.y = options.y || group.position.y; // 繁體中文註解：允許將遊客放置在高處斜坡
    group.scale.setScalar(options.scale || 0.72); // 繁體中文註解：縮小遊客比例以符合大型島嶼的視覺比例
    group.rotation.x = options.slopeAngle || 0; // 繁體中文註解：依設定讓滑雪者順著坡面前傾
    (options.parent || scene).add(group); // 繁體中文註解：將迷你遊客加入場景或指定載具
    if (options.animate !== false) walkers.push({ group, arms, legs, phase: walkers.length * 0.83, baseY: options.y || 0.76, walking: options.walking !== false && !options.sitting, patrol: options.patrol }); // 繁體中文註解：將需動畫的角色關節與步伐加入動畫清單
    return group; // 繁體中文註解：回傳迷你遊客群組供場景使用
  } // 繁體中文註解：結束迷你遊客建立函式
  const createCompanion = (type, parent) => { // 繁體中文註解：依設定製作會跟隨主角的小狗、小貓或小兔子
    if (type === "none") return null; // 繁體中文註解：選擇不帶動物時不建立寵物模型
    const pet = new THREE.Group(); // 繁體中文註解：建立同行小動物的立體群組
    const furColor = type === "dog" ? "#c9915d" : type === "cat" ? "#8f9697" : "#f4eee1"; // 繁體中文註解：依動物種類設定毛色
    const fur = makeMaterial(furColor); // 繁體中文註解：建立小動物柔和毛色材質
    const belly = makeMaterial(type === "dog" ? "#f0d7b5" : type === "cat" ? "#d9d4c8" : "#fffaf1"); // 繁體中文註解：設定小動物腹部與口鼻淺色
    const dark = makeMaterial("#493d35"); // 繁體中文註解：設定小動物眼睛與鼻子顏色
    makeSphere(pet, 0, 0.38, 0, 0.3, fur, 8); // 繁體中文註解：以圓潤球體製作小動物身體
    makeSphere(pet, 0, 0.72, 0.19, 0.23, fur, 8); // 繁體中文註解：製作小動物頭部
    makeSphere(pet, 0, 0.62, 0.4, 0.12, type === "rabbit" ? belly : fur, 7); // 繁體中文註解：製作小動物口鼻前端
    makeSphere(pet, -0.07, 0.74, 0.4, 0.025, dark, 6); // 繁體中文註解：製作左側小動物眼睛
    makeSphere(pet, 0.07, 0.74, 0.4, 0.025, dark, 6); // 繁體中文註解：製作右側小動物眼睛
    for (const side of [-1, 1]) { makeCylinder(pet, side * 0.16, 0.16, -0.16, 0.06, 0.075, 0.3, fur, 6); makeCylinder(pet, side * 0.16, 0.16, 0.16, 0.06, 0.075, 0.3, fur, 6); } // 繁體中文註解：製作小動物四隻短腿
    if (type === "dog") { makeSphere(pet, -0.2, 0.81, 0.16, 0.12, fur, 7); makeSphere(pet, 0.2, 0.81, 0.16, 0.12, fur, 7); makeSphere(pet, 0, 0.48, -0.34, 0.11, fur, 7); makeCylinder(pet, 0, 0.56, 0.2, 0.22, 0.22, 0.07, makeMaterial("#e28a69"), 8); } // 繁體中文註解：加上小狗垂耳、短尾與項圈
    if (type === "cat") { for (const side of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 4), fur); ear.position.set(side * 0.15, 0.98, 0.17); ear.rotation.z = side * -0.16; ear.castShadow = true; pet.add(ear); } makeSphere(pet, 0, 0.46, -0.34, 0.09, fur, 7); } // 繁體中文註解：加上小貓尖耳與圓尾
    if (type === "rabbit") { for (const side of [-1, 1]) { const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.36, 3, 6), fur); ear.position.set(side * 0.12, 1.03, 0.15); ear.rotation.z = side * -0.14; ear.castShadow = true; pet.add(ear); makeSphere(pet, side * 0.12, 1.04, 0.22, 0.04, makeMaterial("#e9a6ad"), 6); } makeSphere(pet, 0, 0.43, -0.34, 0.1, belly, 7); } // 繁體中文註解：加上小兔長耳、粉色耳心與短尾
    parent.add(pet); // 繁體中文註解：將小動物掛在主角身上以便同行移動
    pet.position.set(0.68, 0.02, -0.04); // 繁體中文註解：安排小動物在主角右側並稍微落後
    pet.scale.setScalar(0.62); // 繁體中文註解：縮放小動物以符合主角比例
    return pet; // 繁體中文註解：回傳小動物供動畫更新使用
  }; // 繁體中文註解：結束同行動物建立函式
  const createChattingVisitor = (options, phase) => { // 繁體中文註解：建立站定並以手勢交談的賞花遊客
    const visitor = makeChibi({ ...options, walking: false }); // 繁體中文註解：建立不走動的交談角色
    chattingWalkers.push({ walker: walkers[walkers.length - 1], phase }); // 繁體中文註解：將角色關節加入聊天手勢動畫
    return visitor; // 繁體中文註解：回傳角色以設定交談朝向
  }; // 繁體中文註解：結束櫻花島聊天角色建立
  const createChatBubble = (x, y, z, phase) => { // 繁體中文註解：建立顯示櫻花島對話內容的泡泡精靈
    const canvas = document.createElement("canvas"); // 繁體中文註解：建立對話泡泡文字貼圖畫布
    canvas.width = 256; // 繁體中文註解：設定泡泡貼圖寬度
    canvas.height = 112; // 繁體中文註解：設定泡泡貼圖高度
    const context = canvas.getContext("2d"); // 繁體中文註解：取得泡泡文字繪製環境
    context.fillStyle = "rgba(255, 252, 245, 0.96)"; // 繁體中文註解：設定暖白對話泡泡底色
    context.strokeStyle = "#d987a5"; // 繁體中文註解：設定柔和粉色泡泡外框
    context.lineWidth = 5; // 繁體中文註解：設定泡泡外框粗細
    context.beginPath(); // 繁體中文註解：開始繪製泡泡尾巴
    context.moveTo(112, 78); context.lineTo(128, 101); context.lineTo(146, 78); context.closePath(); // 繁體中文註解：繪製指向聊天旅人的小尾巴
    context.fill(); context.stroke(); // 繁體中文註解：填滿並描繪泡泡尾巴
    context.beginPath(); // 繁體中文註解：開始繪製圓角對話框
    context.moveTo(24, 8); context.lineTo(232, 8); context.arcTo(248, 8, 248, 24, 16); context.lineTo(248, 70); context.arcTo(248, 86, 232, 86, 16); context.lineTo(24, 86); context.arcTo(8, 86, 8, 70, 16); context.lineTo(8, 24); context.arcTo(8, 8, 24, 8, 16); context.closePath(); // 繁體中文註解：建立粉色描邊的圓角泡泡
    context.fill(); context.stroke(); // 繁體中文註解：填滿並描繪圓角泡泡
    context.fillStyle = "#75505e"; // 繁體中文註解：設定對話文字顏色
    context.font = "bold 22px 'Noto Sans TC', 'Microsoft JhengHei', sans-serif"; // 繁體中文註解：設定清晰易讀的繁體中文字型
    context.textAlign = "center"; // 繁體中文註解：讓對話文字水平置中
    context.textBaseline = "middle"; // 繁體中文註解：讓對話文字垂直置中
    context.fillText("櫻花好美！", 128, 35); // 繁體中文註解：顯示第一位旅人的對話
    context.fillText("一起拍照吧？", 128, 61); // 繁體中文註解：顯示另一位旅人的回應
    const texture = new THREE.CanvasTexture(canvas); // 繁體中文註解：將泡泡畫布轉為 Three.js 貼圖
    texture.colorSpace = THREE.SRGBColorSpace; // 繁體中文註解：以正確色彩空間顯示泡泡
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }); // 繁體中文註解：建立透明且可浮動的對話精靈材質
    const sprite = new THREE.Sprite(material); // 繁體中文註解：建立永遠朝向鏡頭的泡泡精靈
    sprite.position.set(x, y, z); // 繁體中文註解：將對話泡泡放在聊天角色上方
    sprite.scale.set(1.7, 0.74, 1); // 繁體中文註解：設定泡泡在場景中的大小
    scene.add(sprite); // 繁體中文註解：將對話泡泡加入場景
    chatBubbles.push({ sprite, baseY: y, phase }); // 繁體中文註解：記錄泡泡供浮動動畫更新
  }; // 繁體中文註解：結束對話泡泡建立
  function animateWalk(time = performance.now() / 1000) { // 繁體中文註解：以正弦曲線驅動所有迷你遊客行走
    for (const walker of walkers) { // 繁體中文註解：逐一更新場景內的遊客
      if (!walker.walking) continue; // 繁體中文註解：保留野餐坐姿人物不受步行動畫影響
      const stride = Math.sin(time * 3.4 + walker.phase) * 0.42; // 繁體中文註解：計算此遊客的前後步伐幅度
      walker.arms[0].rotation.x = stride; // 繁體中文註解：擺動左手臂
      walker.arms[1].rotation.x = -stride; // 繁體中文註解：反向擺動右手臂
      walker.legs[0].rotation.x = -stride; // 繁體中文註解：反向擺動左腿
      walker.legs[1].rotation.x = stride; // 繁體中文註解：擺動右腿
      const stepBob = Math.abs(Math.sin(time * 6.8 + walker.phase)) * 0.035; // 繁體中文註解：計算輕微上下步行起伏
      walker.group.position.y = walker.baseY + stepBob; // 繁體中文註解：加入一般步行起伏
      if (walker.patrol) { const cycle = time * walker.patrol.speed + walker.phase; const progress = (Math.sin(cycle) + 1) / 2; const direction = Math.cos(cycle) >= 0 ? 1 : -1; walker.group.position.x = walker.patrol.fromX + (walker.patrol.toX - walker.patrol.fromX) * progress; walker.group.position.z = walker.patrol.fromZ + (walker.patrol.toZ - walker.patrol.fromZ) * progress; if (Number.isFinite(walker.patrol.fromY) && Number.isFinite(walker.patrol.toY)) walker.group.position.y = walker.patrol.fromY + (walker.patrol.toY - walker.patrol.fromY) * progress + stepBob; walker.group.rotation.y = Math.atan2((walker.patrol.toX - walker.patrol.fromX) * direction, (walker.patrol.toZ - walker.patrol.fromZ) * direction); } // 繁體中文註解：沿巡走路徑移動，並支援沿坡道改變高度
    } // 繁體中文註解：結束所有遊客動畫更新
    for (const chatter of chattingWalkers) { const gesture = Math.sin(time * 2.1 + chatter.phase); chatter.walker.arms[0].rotation.x = -0.32 + gesture * 0.18; chatter.walker.arms[1].rotation.x = -0.08 + Math.sin(time * 1.7 + chatter.phase + 1) * 0.14; } // 繁體中文註解：讓櫻花島聊天角色自然揮手交談
  } // 繁體中文註解：結束步行動畫函式
  const animateChatBubbles = (time) => { // 繁體中文註解：讓對話泡泡輕微浮動並明暗呼吸
    for (const bubble of chatBubbles) { bubble.sprite.position.y = bubble.baseY + Math.sin(time * 1.8 + bubble.phase) * 0.045; bubble.sprite.material.opacity = 0.82 + (Math.sin(time * 2.4 + bubble.phase) + 1) * 0.08; } // 繁體中文註解：同步更新泡泡高度與透明度
  }; // 繁體中文註解：結束對話泡泡動畫
  const createWaterActivity = () => { // 繁體中文註解：建立水面划船者與海豚
    const boatConfigs = [
      { x: -20, z: -9.2, axis: "z", phase: 0.7 },
      { x: 20, z: -5.3, axis: "z", phase: 2.8 },
      { x: -4, z: -15, axis: "x", phase: 4.9 }
    ];
    for (const config of boatConfigs) {
      const boat = new THREE.Group();
      const shape = new THREE.Shape();
      shape.moveTo(-0.46, -1.02);
      shape.lineTo(0.46, -1.02);
      shape.lineTo(0.34, 0.67);
      shape.lineTo(0, 1.08);
      shape.lineTo(-0.34, 0.67);
      shape.closePath();
      const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false }), makeMaterial("#a96e46"));
      hull.rotation.x = Math.PI / 2;
      hull.position.y = 0.15;
      hull.castShadow = true;
      hull.receiveShadow = true;
      boat.add(hull);
      const seatMaterial = makeMaterial("#e0b77a");
      for (const row of [-0.34, 0.34]) makeBox(boat, 0, 0.18, row, 0.72, 0.07, 0.13, seatMaterial);
      const oarPivots = [];
      for (const row of [-0.34, 0.34]) {
        const rower = makeChibi({
          parent: boat,
          x: 0,
          y: 0.18,
          z: row,
          scale: 0.31,
          sitting: true,
          shirtColor: row < 0 ? "#e88565" : "#6e9a85",
          pantsColor: "#53636b"
        });
        const walker = walkers[walkers.length - 1];
        const oars = [];
        for (const side of [-1, 1]) {
          const oar = new THREE.Group();
          oar.position.set(side * 0.24, 0.3, row);
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 5), makeMaterial("#72513a"));
          shaft.rotation.z = Math.PI / 2;
          shaft.position.x = side * 0.43;
          oar.add(shaft);
          makeBox(oar, side * 0.91, -0.02, 0, 0.1, 0.34, 0.065, makeMaterial("#b98354"));
          boat.add(oar);
          oars.push({ group: oar, side });
        }
        oarPivots.push({ walker, rower, oars, phase: row * 2 });
      }
      scene.add(boat);
      rowingBoats.push({
        group: boat,
        x: config.x,
        z: config.z,
        axis: config.axis,
        phase: config.phase,
        heading: config.axis === "x" ? Math.PI / 2 : 0,
        rowers: oarPivots
      });
    }

    const dolphinMaterial = makeMaterial("#73c4c6");
    const finMaterial = makeMaterial("#55a8ad");
    for (const config of [{ x: -11.2, z: -13.8, phase: 5.2 }, { x: 10.2, z: -13.5, phase: 2.1 }]) {
      const dolphin = new THREE.Group();
      const body = makeSphere(dolphin, 0, 0, 0, 0.5, dolphinMaterial, 10);
      body.scale.set(1.55, 0.58, 0.68);
      const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.3, 3, 7), dolphinMaterial);
      snout.rotation.z = -Math.PI / 2;
      snout.position.set(0.67, 0.02, 0);
      dolphin.add(snout);
      const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), finMaterial);
      dorsalFin.position.set(-0.08, 0.35, 0);
      dorsalFin.rotation.z = 0.3;
      dolphin.add(dorsalFin);
      for (const side of [-1, 1]) {
        const flipper = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.46, 4), finMaterial);
        flipper.position.set(-0.1, -0.12, side * 0.27);
        flipper.rotation.x = side * Math.PI / 2;
        dolphin.add(flipper);
        makeSphere(dolphin, 0.54, 0.1, side * 0.19, 0.035, makeMaterial("#314b53"), 6);
        const tailFluke = makeBox(dolphin, -0.71, 0.04, side * 0.16, 0.32, 0.07, 0.25, finMaterial);
        tailFluke.rotation.y = side * 0.22;
      }
      scene.add(dolphin);
      dolphins.push({ group: dolphin, x: config.x, z: config.z, phase: config.phase, period: 10.5 });
    }
  }; // 繁體中文註解：結束水面活動建立函式
  const animateWaterActivity = (time) => { // 繁體中文註解：更新划船航行、划槳與海豚躍水動畫
    for (const boat of rowingBoats) {
      const drift = Math.sin(time * 0.28 + boat.phase) * 1.35;
      boat.group.position.set(boat.x + (boat.axis === "x" ? drift : 0), 0.025 + Math.sin(time * 1.7 + boat.phase) * 0.025, boat.z + (boat.axis === "z" ? drift : 0));
      boat.group.rotation.y = boat.heading + Math.sin(time * 0.22 + boat.phase) * 0.05;
      for (const rower of boat.rowers) {
        const stroke = Math.sin(time * 3.2 + boat.phase + rower.phase);
        rower.oars.forEach(({ group, side }) => { group.rotation.z = side * stroke * 0.22; });
        rower.walker.arms[0].rotation.x = -0.25 + stroke * 0.12;
        rower.walker.arms[1].rotation.x = -0.25 - stroke * 0.12;
      }
    }
    for (const dolphin of dolphins) {
      const cycle = (time + dolphin.phase) % dolphin.period;
      const jumpProgress = cycle < 1.35 ? cycle / 1.35 : 0;
      const jump = jumpProgress ? Math.sin(jumpProgress * Math.PI) * 2.15 : 0;
      const swimPhase = time * 0.48 + dolphin.phase;
      dolphin.group.position.set(dolphin.x + Math.sin(swimPhase) * 2.1, -0.19 + jump + Math.sin(time * 2.2 + dolphin.phase) * 0.035, dolphin.z + Math.sin(swimPhase * 0.7) * 0.18);
      dolphin.group.rotation.z = jumpProgress ? Math.sin(jumpProgress * Math.PI) * 0.28 : Math.sin(time * 2.2 + dolphin.phase) * 0.035;
      dolphin.group.rotation.y = Math.sin(swimPhase) * 0.1;
    }
  }; // 繁體中文註解：結束水面活動動畫更新
  function createChristmasTree(x, z) { // 繁體中文註解：在手作市集中央建立掛滿彩球的聖誕樹
    addWalkObstacle(x, z, 1.15); // 繁體中文註解：避免角色穿過聖誕樹底部
    const tree = new THREE.Group(); // 繁體中文註解：建立聖誕樹群組
    tree.position.set(x, 0.76, z); // 繁體中文註解：將聖誕樹放在島面中央
    makeCylinder(tree, 0, 0.76, 0, 0.16, 0.2, 1.52, makeMaterial("#8a5b3e"), 7); // 繁體中文註解：製作聖誕樹木質樹幹
    for (const tier of [[1.42, 1.18, 1.65, "#287b56"], [2.12, 0.92, 1.55, "#319064"], [2.75, 0.66, 1.3, "#3d9b6b"]]) { const branches = new THREE.Mesh(new THREE.ConeGeometry(tier[1], tier[2], 8), makeMaterial(tier[3])); branches.position.set(0, tier[0], 0); branches.castShadow = true; tree.add(branches); } // 繁體中文註解：堆疊三層松枝形成豐滿聖誕樹
    for (const [level, radius, count] of [[1.55, 0.82, 8], [2.2, 0.63, 7], [2.78, 0.42, 6]]) { for (let ornament = 0; ornament < count; ornament++) { const angle = ornament / count * Math.PI * 2 + level; const color = ["#d94f4a", "#f0c64e", "#6db7d0", "#f5e8c8"][(ornament + Math.round(level * 3)) % 4]; makeSphere(tree, Math.cos(angle) * radius, level, Math.sin(angle) * radius, 0.105, makeMaterial(color), 6); } } // 繁體中文註解：沿樹枝掛上紅、金、藍與奶油色聖誕球
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), makeMaterial("#f4cd54")); star.position.set(0, 3.62, 0); star.castShadow = true; tree.add(star); // 繁體中文註解：在樹頂放上金色星星
    scene.add(tree); // 繁體中文註解：將聖誕樹加入場景
    makeCylinder(scene, x, 0.81, z, 1.42, 1.42, 0.08, makeMaterial("#b84447"), 12); // 繁體中文註解：在樹下鋪上紅色圓形聖誕樹裙
    const gifts = [[-1.24, 0.18, 0.42, 0.36, 0.4, "#c9574d"], [1.22, 0.12, 0.38, 0.34, 0.48, "#4e9a70"], [-1.1, -0.74, 0.34, 0.3, 0.3, "#5388b0"], [0.48, -1.18, 0.38, 0.32, 0.42, "#e1b54f"], [-0.38, 1.22, 0.34, 0.3, 0.3, "#a9789d"], [0.24, 1.26, 0.32, 0.3, 0.38, "#c9574d"], [0.92, -0.72, 0.3, 0.28, 0.28, "#4e9a70"]]; // 繁體中文註解：準備不同尺寸與顏色的聖誕禮物盒
    for (const [offsetX, offsetZ, width, depth, height, color] of gifts) { const giftY = 0.85 + height / 2; const ribbon = makeMaterial("#f7e7c2"); makeBox(scene, x + offsetX, giftY, z + offsetZ, width, height, depth, makeMaterial(color)); makeBox(scene, x + offsetX, 0.85 + height + 0.015, z + offsetZ, 0.07, 0.025, depth + 0.02, ribbon); makeBox(scene, x + offsetX, 0.85 + height + 0.015, z + offsetZ, width + 0.02, 0.025, 0.07, ribbon); makeSphere(scene, x + offsetX - 0.06, 0.85 + height + 0.07, z + offsetZ, 0.07, ribbon, 6); makeSphere(scene, x + offsetX + 0.06, 0.85 + height + 0.07, z + offsetZ, 0.07, ribbon, 6); } // 繁體中文註解：替每份禮物綁上交叉緞帶與蝴蝶結
    for (const side of [-1, 1]) { const cane = new THREE.Group(); cane.position.set(x + side * 1.38, 0.76, z - 0.35); makeCylinder(cane, 0, 0.3, 0, 0.045, 0.045, 0.6, makeMaterial("#fff8e9"), 6); for (let stripe = 0; stripe < 4; stripe++) makeCylinder(cane, 0, 0.09 + stripe * 0.13, 0, 0.052, 0.052, 0.045, makeMaterial("#d84f4d"), 6); const hook = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 5, 8, Math.PI), makeMaterial("#fff8e9")); hook.position.set(-0.11, 0.57, 0); cane.add(hook); scene.add(cane); } // 繁體中文註解：在禮物兩側擺上紅白相間的拐杖糖
    makeSphere(scene, x + 0.92, 0.99, z + 0.76, 0.23, makeMaterial("#fffaf0"), 8); // 繁體中文註解：堆出小雪人的圓滾滾身體
    makeSphere(scene, x + 0.92, 1.35, z + 0.76, 0.16, makeMaterial("#fffaf0"), 8); // 繁體中文註解：堆出小雪人的頭部
    makeBox(scene, x + 0.92, 1.18, z + 0.95, 0.34, 0.09, 0.1, makeMaterial("#c84c4c")); // 繁體中文註解：替小雪人圍上紅色圍巾
    makeCylinder(scene, x + 0.92, 1.52, z + 0.76, 0.13, 0.13, 0.1, makeMaterial("#4d785b"), 7); // 繁體中文註解：替小雪人戴上綠色禮帽
    for (const eye of [-0.055, 0.055]) makeSphere(scene, x + 0.92 + eye, 1.37, z + 0.9, 0.022, makeMaterial("#39464a"), 5); // 繁體中文註解：畫出小雪人的眼睛
    const snowmanNose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 5), makeMaterial("#e78b4b")); snowmanNose.position.set(x + 0.92, 1.33, z + 0.94); snowmanNose.rotation.x = Math.PI / 2; scene.add(snowmanNose); // 繁體中文註解：為小雪人加上橘色胡蘿蔔鼻子
  } // 繁體中文註解：結束聖誕樹建立函式
  function createCraftSnowfall(x, z) { // 繁體中文註解：在手作島上方建立持續飄落的雪花
    const geometry = new THREE.SphereGeometry(0.045, 5, 4); // 繁體中文註解：以低面數小球作為雪花
    const material = new THREE.MeshBasicMaterial({ color: "#f8ffff" }); // 繁體中文註解：設定雪花為明亮白色
    for (let index = 0; index < 64; index++) { const offsetX = ((index * 37) % 97) / 97 * 9.2 - 4.6; const offsetZ = ((index * 61) % 89) / 89 * 9.2 - 4.6; const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x + offsetX, 0.86 + (index * 29 % 48) / 10, z + offsetZ); mesh.castShadow = false; mesh.receiveShadow = false; scene.add(mesh); craftSnowflakes.push({ mesh, baseX: x + offsetX, baseZ: z + offsetZ, phase: index * 0.73, speed: 0.48 + index % 5 * 0.11, drift: 0.12 + index % 3 * 0.06, resetY: 5.2 + index % 17 * 0.12 }); } // 繁體中文註解：分散雪花高度與速度，營造持續飄雪效果
  } // 繁體中文註解：結束手作島飄雪建立函式
  function animateCraftSnow(time, deltaTime) { // 繁體中文註解：更新手作島雪花的下落與微幅飄移
    for (const flake of craftSnowflakes) { flake.mesh.position.y -= flake.speed * deltaTime; flake.mesh.position.x = flake.baseX + Math.sin(time * 0.8 + flake.phase) * flake.drift; flake.mesh.position.z = flake.baseZ + Math.cos(time * 0.65 + flake.phase) * flake.drift; if (flake.mesh.position.y < 0.82) flake.mesh.position.y = flake.resetY; } // 繁體中文註解：雪花落至地面後回到高處循環飄落
  } // 繁體中文註解：結束手作島雪花動畫
  function createCraftIsland(x, z) { // 繁體中文註解：佈置中央聖誕樹與環繞攤位的冬日手作市集
    const stalls = [{ dx: -3.15, dz: -3.72, rotation: 0, label: "金工飾品", canopy: "#b65f43", counter: "#8d6048" }, { dx: 0, dz: -3.72, rotation: 0, label: "木作小物", canopy: "#72947b", counter: "#9d704b" }, { dx: 3.15, dz: -3.72, rotation: 0, label: "手作陶器", canopy: "#c48a55", counter: "#a46c58" }]; // 繁體中文註解：只在聖誕樹後方保留三座帶有名稱的手作攤位
    for (const stall of stalls) createMarketStall(x + stall.dx, z + stall.dz, stall.label, stall.canopy, stall.counter, 0, true); // 繁體中文註解：讓三座覆雪攤位朝向中央聖誕樹
    createChristmasTree(x, z); // 繁體中文註解：在市集正中央擺放聖誕樹
    createCraftSnowfall(x, z); // 繁體中文註解：啟動手作島專屬飄雪
    for (const lantern of [[-2.0, -2.1], [2.0, -2.1], [-3.1, 2.0], [3.1, 2.0]]) { makeCylinder(scene, x + lantern[0], 2.7, z + lantern[1], 0.025, 0.025, 0.58, makeMaterial("#76523c"), 5); makeSphere(scene, x + lantern[0], 2.35, z + lantern[1], 0.13, makeMaterial("#f2c65d"), 7); } // 繁體中文註解：在攤位之間掛起溫暖的節慶燈飾
    for (const [index, stall] of stalls.entries()) { const facingX = Math.sin(stall.rotation); const facingZ = Math.cos(stall.rotation); const sideOffset = index % 2 ? 0.35 : -0.35; const worker = makeChibi({ x: x + stall.dx + facingX * 1.2 + Math.cos(stall.rotation) * sideOffset, z: z + stall.dz + facingZ * 1.2 - Math.sin(stall.rotation) * sideOffset, shirtColor: stall.canopy }); worker.rotation.y = stall.rotation; } // 繁體中文註解：讓五位攤主站在棚外櫃檯前並面向各自攤位
    makeChibi({ x: x, z: z - 1.7, shirtColor: "#4b8cb0", hairColor: "#46382f", patrol: { fromX: x - 1.45, toX: x + 1.45, fromZ: z - 1.7, toZ: z - 1.7, speed: 0.48 } }); // 繁體中文註解：讓一位訪客沿北側通道逛攤
    makeChibi({ x: x, z: z + 1.7, shirtColor: "#8e79aa", hairColor: "#6b4737", patrol: { fromX: x - 1.45, toX: x + 1.45, fromZ: z + 1.7, toZ: z + 1.7, speed: 0.4 } }); // 繁體中文註解：讓另一位訪客沿南側通道來回走動
  } // 繁體中文註解：結束冬日手作市集配置
  function createSnowIsland(x, z) { // 繁體中文註解：佈置左側滑雪山、中央木橋與暖色溫泉湯屋
    createCone(x - 2.75, 2.66, z - 2.05, 2.32, 3.9, "#eaf5f5", 7); // 繁體中文註解：在島嶼左側堆出覆雪山峰
    createCone(x - 2.95, 3.6, z - 2.2, 1.15, 1.35, "#ffffff", 6); // 繁體中文註解：為左側雪山點綴明亮雪頂
    const skiSlope = makeBox(scene, x - 2.55, 1.66, z + 0.12, 1.5, 0.12, 3.5, makeMaterial("#f9ffff")); // 繁體中文註解：鋪設由山腰延伸到山腳的滑雪坡
    skiSlope.rotation.x = 0.38; // 繁體中文註解：傾斜滑雪坡呈現由後往前的下坡方向
    for (const side of [-1, 1]) { const fence = makeBox(scene, x - 2.55 + side * 0.86, 1.65, z + 0.12, 0.08, 0.08, 3.6, makeMaterial("#8cb6c1")); fence.rotation.x = 0.38; } // 繁體中文註解：沿滑雪坡兩側加裝低矮安全欄
    createSign(x - 3.65, 1.4, z + 1.15, "滑雪道", "#527f9a", 1.7); // 繁體中文註解：在山腳標示滑雪道方向
    const stream = makeBox(scene, x + 0.1, 0.78, z + 0.45, 0.68, 0.035, 3.55, new THREE.MeshStandardMaterial({ color: "#78c7d7", roughness: 0.3, metalness: 0.12 })); // 繁體中文註解：在山與湯屋之間鋪設窄窄的冰藍溪流
    stream.receiveShadow = true; // 繁體中文註解：讓溪流承接木橋與人物陰影
    const bridgeDeck = makeBox(scene, x + 0.05, 0.83, z + 0.45, 3.5, 0.08, 0.98, makeMaterial("#9a6949")); // 繁體中文註解：搭起橫跨溪流、連接雪山與湯屋的木橋
    walkableSurfaces.push(bridgeDeck); // 繁體中文註解：讓滑鼠點擊橋面也能設定角色目的地
    for (let plank = 0; plank < 8; plank++) makeBox(scene, x - 1.48 + plank * 0.43, 0.88, z + 0.45, 0.34, 0.025, 0.9, makeMaterial(plank % 2 ? "#b1845a" : "#c09665")); // 繁體中文註解：在橋面鋪上交錯色木板
    for (const side of [-1, 1]) { for (const offset of [-1.48, 0, 1.48]) makeCylinder(scene, x + 0.05 + offset, 1.04, z + 0.45 + side * 0.48, 0.045, 0.045, 0.42, makeMaterial("#76523c"), 6); const rail = makeCylinder(scene, x + 0.05, 1.25, z + 0.45 + side * 0.48, 0.045, 0.045, 3.35, makeMaterial("#9a6949"), 6); rail.rotation.z = Math.PI / 2; } // 繁體中文註解：為木橋兩側加上矮欄杆
    for (let step = 0; step < 4; step++) makeBox(scene, x + 1.7 + step * 0.2, 0.82, z + 0.2 - step * 0.25, 0.58, 0.06, 0.48, makeMaterial("#c9bda9")); // 繁體中文註解：以石板將木橋東端接往湯屋入口
    createJapaneseBathhouse(x + 2.35, z - 1.6); // 繁體中文註解：在右側建造溫暖木色的日式溫泉湯屋
    const bath = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.16, 0.58, 10), makeMaterial("#8f5c43")); // 繁體中文註解：製作湯屋旁的木造露天溫泉池
    bath.position.set(x + 3.05, 1.06, z + 2.55); bath.castShadow = true; scene.add(bath); // 繁體中文註解：將露天溫泉池安置在湯屋前方
    addWalkObstacle(x + 3.05, z + 2.55, 1.05); // 繁體中文註解：避免角色直接穿過溫泉池
    makeCylinder(scene, x + 3.05, 1.38, z + 2.55, 0.9, 0.9, 0.08, makeMaterial("#8fd1d3", 0.3), 10); // 繁體中文註解：加入帶有水氣的暖泉池水
    for (const steam of [[2.65, 1.9], [3.15, 2.2], [3.55, 1.85], [3.05, 1.7]]) makeSphere(scene, x + steam[0], steam[1], z + 2.55, 0.18, new THREE.MeshStandardMaterial({ color: "#fff1d7", transparent: true, opacity: 0.48 }), 7); // 繁體中文註解：以奶油白蒸氣球表現溫泉暖意
    for (const tree of [[-4.7, -4.5], [4.8, -4.5], [-4.8, 4.6]]) createPineTree(x + tree[0], z + tree[1], 0.62); // 繁體中文註解：在島嶼邊角點綴覆雪松樹並保持中央動線
    makeChibi({ x: x - 2.55, y: 1.12, z: z + 1.35, shirtColor: "#4b8cb0", hairColor: "#46382f", helmet: true, helmetColor: "#e9c34e", skis: true, slopeAngle: 0.38, patrol: { fromX: x - 2.55, toX: x - 2.55, fromZ: z + 0.25, toZ: z + 1.8, speed: 0.42 } }); // 繁體中文註解：安排滑雪者沿左側山腳滑行
    makeChibi({ x, z: z + 0.45, shirtColor: "#b85c4c", outfitAccent: "#f1dfbf", outfit: "japanese-robe", patrol: { fromX: x - 1.25, toX: x + 1.2, fromZ: z + 0.45, toZ: z + 0.45, speed: 0.34 } }); // 繁體中文註解：讓穿浴袍的旅客走過木橋
    makeChibi({ x: x + 1.35, z: z + 1.35, shirtColor: "#8d5c46", outfitAccent: "#e9c997", outfit: "windbreaker", patrol: { fromX: x + 0.85, toX: x + 1.75, fromZ: z + 1.35, toZ: z + 1.35, speed: 0.32 } }); // 繁體中文註解：安排穿暖色大衣的旅客走向湯屋
    makeChibi({ x: x + 1.3, z: z + 4.1, shirtColor: "#648b78", outfitAccent: "#ead7b7", outfit: "japanese-robe", patrol: { fromX: x + 0.75, toX: x + 1.8, fromZ: z + 4.1, toZ: z + 4.1, speed: 0.28 } }); // 繁體中文註解：讓另一位浴袍旅客沿溫泉外圍散步
  } // 繁體中文註解：結束雪山、木橋與溫泉湯屋配置
  function createWaterfallIsland(x, z) { // 繁體中文註解：佈置高山瀑布、清澈水潭與健行步道
    createCone(x - 2.35, 3.0, z - 1.7, 2.35, 4.7, "#528b69", 7); // 繁體中文註解：建立左側翠綠山峰
    createCone(x + 2.1, 2.8, z - 1.95, 2.2, 4.3, "#417e60", 7); // 繁體中文註解：建立右側高聳山峰
    const cascade = makeBox(scene, x - 0.15, 2.8, z + 0.55, 1.35, 4.2, 0.12, new THREE.MeshBasicMaterial({ color: "#59c8dc", transparent: true, opacity: 0.9, side: THREE.DoubleSide })); // 繁體中文註解：在山壁前方呈現醒目的藍色瀑布水幕
    cascade.castShadow = false; // 繁體中文註解：避免透明瀑布產生不自然陰影
    for (let stream = 0; stream < 5; stream++) { const ribbon = makeBox(scene, x - 0.6 + stream * 0.23, 2.8, z + 0.65, 0.055, 3.7 - stream % 2 * 0.35, 0.035, new THREE.MeshBasicMaterial({ color: "#d8f6f4", transparent: true, opacity: 0.72 })); ribbon.castShadow = false; } // 繁體中文註解：加上明亮水紋表現瀑布流動層次
    makeCylinder(scene, x - 0.15, 0.94, z + 2.75, 2.0, 2.1, 0.3, makeMaterial("#70c3d0", 0.28), 12); // 繁體中文註解：在山腳形成寬闊清澈的瀑布水潭
    for (const rock of [[-2.25, 2.5], [-1.4, 3.65], [1.0, 2.2], [2.05, 3.35], [0.95, 1.65], [-2.4, 3.7]]) { makeSphere(scene, x + rock[0], 1.0, z + rock[1], 0.42, makeMaterial("#758f7a"), 7); } // 繁體中文註解：沿水潭邊緣堆放青苔岩石
    for (let step = 0; step < 7; step++) { const stone = makeBox(scene, x - 2.8 + step * 0.72, 0.82 + step * 0.29, z + 3.0 - step * 0.62, 1.08, 0.14, 0.58, makeMaterial("#b9a98b")); stone.rotation.y = 0.22; } // 繁體中文註解：鋪設更多石階組成蜿蜒登山步道
    makeBox(scene, x + 2.45, 1.04, z + 1.65, 1.7, 0.18, 1.3, makeMaterial("#a4774d")); // 繁體中文註解：搭建俯瞰瀑布的木製觀景台
    for (const side of [-1, 1]) { makeBox(scene, x + 2.45 + side * 0.82, 1.45, z + 1.65, 0.08, 0.72, 1.28, makeMaterial("#b18a5f")); } // 繁體中文註解：在木製觀景台兩側加裝安全護欄
    for (const tree of [[-4.7, 1.4], [-4.6, -2.8], [-3.5, 4.2], [3.1, -3.8], [4.5, -1.3], [4.8, 2.8], [3.1, 4.3]]) { createPineTree(x + tree[0], z + tree[1], 0.92); } // 繁體中文註解：沿山徑與水岸擴增松樹林
    createSign(x + 2.55, 1.7, z + 2.38, "登山步道", "#765e43", 2.0); // 繁體中文註解：在觀景平台入口標示登山步道
    makeChibi({ x: x - 2.8, y: 0.82, z: z + 3.0, shirtColor: "#db7654", hairColor: "#553b2f", helmet: true, helmetColor: "#edbd4f", backpack: true, patrol: { fromX: x - 2.8, toX: x + 1.52, fromZ: z + 3.0, toZ: z - 0.72, fromY: 0.82, toY: 2.56, speed: 0.2 } }); // 繁體中文註解：安排戴安全帽的健行者沿石階爬上山徑
    makeChibi({ x: x - 2.08, y: 1.11, z: z + 2.38, shirtColor: "#508e7a", hairColor: "#634630", backpack: true, patrol: { fromX: x - 2.08, toX: x + 0.8, fromZ: z + 2.38, toZ: z - 0.1, fromY: 1.11, toY: 2.27, speed: 0.27 } }); // 繁體中文註解：讓另一位登山客沿中段石階往返攀爬
    makeChibi({ x: x + 1.95, y: 1.13, z: z + 1.65, shirtColor: "#7c83b2", hairColor: "#47362e", backpack: true, patrol: { fromX: x + 1.95, toX: x + 2.95, fromZ: z + 1.65, toZ: z + 1.65, fromY: 1.13, toY: 1.13, speed: 0.36 } }); // 繁體中文註解：安排旅人在瀑布觀景台來回欣賞風景
  } // 繁體中文註解：結束高山瀑布健行島配置
  function createSakuraIsland(x, z) { // 繁體中文註解：佈置櫻花樹、野餐墊與賞花遊客
    makeBox(scene, x, 0.77, z, platformSize - 2.8, 0.05, platformSize - 2.8, makeMaterial("#8ebd79"), false, true); // 繁體中文註解：保留中央野餐草地並露出周圍櫻花粉地磚
    for (const tree of [[-4.6, -4.2], [-2.8, -4.45], [-0.9, -4.5], [1.1, -4.45], [3.0, -4.2], [4.55, -3.3], [4.55, -1.3], [4.5, 1.0], [4.1, 3.4], [2.4, 4.45], [0.3, 4.5], [-1.8, 4.45], [-3.6, 3.9], [-4.55, 2.1], [-4.55, -0.3], [-3.4, -2.5]]) { createSakuraTree(x + tree[0], z + tree[1], 0.78); } // 繁體中文註解：沿公園邊界密植櫻花樹形成粉色花廊
    const picnicSpots = [{ dx: -3.0, dz: -0.45, width: 1.72, depth: 1.18, rotation: -0.24 }, { dx: -1.05, dz: -1.65, width: 1.52, depth: 1.12, rotation: 0.18 }, { dx: 1.85, dz: -1.15, width: 1.8, depth: 1.24, rotation: -0.16 }, { dx: 2.85, dz: 1.15, width: 1.58, depth: 1.18, rotation: 0.28 }, { dx: -2.0, dz: 2.25, width: 1.76, depth: 1.2, rotation: -0.12 }]; // 繁體中文註解：錯落安排大小與角度不同的野餐墊
    const blanketColors = ["#e887a6", "#7eb8ab", "#e9bd70", "#8d9bc0", "#e6a58d"]; // 繁體中文註解：準備繽紛野餐墊色彩
    picnicSpots.forEach((spot, index) => { const picnicX = x + spot.dx; const picnicZ = z + spot.dz; const blanket = makeBox(scene, picnicX, 0.83, picnicZ, spot.width, 0.06, spot.depth, makeMaterial(blanketColors[index])); blanket.rotation.y = spot.rotation; const basket = makeBox(scene, picnicX + 0.48, 0.96, picnicZ + 0.28, 0.36, 0.22, 0.3, makeMaterial("#dca15b")); basket.rotation.y = spot.rotation; makeSphere(scene, picnicX + 0.12, 0.99, picnicZ + 0.28, 0.13, makeMaterial("#ee735f"), 7); makeSphere(scene, picnicX + 0.78, 0.99, picnicZ + 0.32, 0.12, makeMaterial("#f1cf68"), 7); }); // 繁體中文註解：在每張錯落野餐墊上擺放野餐籃與水果
    createSign(x, 1.72, z + 4.65, "櫻花野餐區", "#a45f7e", 2.6); // 繁體中文註解：在公園入口標示櫻花野餐區
    for (const petal of [[-4.1, -1.5], [-3.7, 0.2], [-2.0, -0.2], [-0.2, -1.6], [1.8, -0.5], [3.8, 0.1], [2.5, 2.7], [-1.8, 2.8]]) { makeSphere(scene, x + petal[0], 0.82, z + petal[1], 0.09, makeMaterial("#f6c4d2"), 5); } // 繁體中文註解：在草地上點綴散落的粉色櫻花花瓣
    for (let step = 0; step < 4; step++) { makeBox(scene, x, 0.83, z + 4.15 - step * 0.92, 0.74, 0.06, 0.62, makeMaterial("#d8c6a5")); } // 繁體中文註解：從公園入口鋪出通往草地的石板步道
    createBench(x - 4.25, z + 0.1, Math.PI / 2); // 繁體中文註解：在櫻花林左側設置木製賞花長椅
    createBench(x + 4.25, z + 0.1, Math.PI / 2); // 繁體中文註解：在櫻花林右側設置木製賞花長椅
    const picnicGuests = [{ shirtColor: "#d97193", hairColor: "#51372f" }, { shirtColor: "#648da7", hairColor: "#604332" }, { shirtColor: "#e5b05c", hairColor: "#45382f" }, { shirtColor: "#8e79aa", hairColor: "#6b4737" }, { shirtColor: "#82a66b", hairColor: "#55402f" }]; // 繁體中文註解：準備在各自野餐墊上休憩的遊客
    picnicSpots.forEach((spot, index) => { const guest = picnicGuests[index]; const visitor = makeChibi({ x: x + spot.dx - 0.28, z: z + spot.dz - 0.16, shirtColor: guest.shirtColor, hairColor: guest.hairColor, sitting: true, scale: 0.62 }); visitor.rotation.y = spot.rotation; }); // 繁體中文註解：讓櫻花島遊客分散坐在野餐墊上享用點心
    const firstChatter = createChattingVisitor({ x: x - 0.68, z: z + 0.65, shirtColor: "#d97193", hairColor: "#51372f", scale: 0.66 }, 0.2); // 繁體中文註解：在草地中央安排一位與朋友交談的賞花旅人
    const secondChatter = createChattingVisitor({ x: x + 0.68, z: z + 0.65, shirtColor: "#648da7", hairColor: "#604332", scale: 0.66 }, 1.4); // 繁體中文註解：安排面對朋友並回應的另一位旅人
    firstChatter.rotation.y = Math.PI / 2; // 繁體中文註解：讓第一位聊天旅人面向右側朋友
    secondChatter.rotation.y = -Math.PI / 2; // 繁體中文註解：讓第二位聊天旅人面向左側朋友
    createChatBubble(x, 2.9, z + 0.65, 0.6); // 繁體中文註解：在聊天旅人上方顯示櫻花對話泡泡
  } // 繁體中文註解：結束櫻花野餐公園配置
  function createFoodIsland(x, z) { // 繁體中文註解：佈置各國餐廳、咖啡座與燈籠街區
    createShop(x - 3.05, z - 2.0, "#d99861", "#a84f42", "#dfb455", 2.45, "異國料理", "restaurant"); // 繁體中文註解：開設有煙囪與斜屋頂的異國料理餐廳
    createMarketStall(x, z - 2.0, "街頭小吃", "#c77d57", "#a66a49"); // 繁體中文註解：搭建販售特色小吃的開放式攤車
    createShop(x + 3.05, z - 2.0, "#b9855e", "#657b68", "#d9765d", 2.45, "露天咖啡", "cafe"); // 繁體中文註解：開設附有戶外遮陽棚的咖啡館
    for (let lantern = 0; lantern < 6; lantern++) { const lanternX = x - 3.1 + lantern * 1.24; makeCylinder(scene, lanternX, 3.08, z - 0.3, 0.035, 0.035, 2.7, makeMaterial("#614a3d"), 6); makeSphere(scene, lanternX, 2.55, z - 0.28, 0.2, makeMaterial(lantern % 2 ? "#e7a34e" : "#d85d4d"), 7); makeBox(scene, lanternX, 2.3, z - 0.28, 0.26, 0.08, 0.26, makeMaterial("#f5d686")); } // 繁體中文註解：沿著美食街懸掛暖色節慶燈籠
    for (let table = 0; table < 3; table++) { const tableX = x - 2.5 + table * 2.45; makeCylinder(scene, tableX, 1.18, z + 1.35, 0.58, 0.58, 0.14, makeMaterial("#d59d61"), 9); makeCylinder(scene, tableX, 0.95, z + 1.35, 0.08, 0.1, 0.44, makeMaterial("#75523c"), 7); makeBox(scene, tableX - 0.67, 1.08, z + 1.35, 0.18, 0.55, 0.18, makeMaterial("#8e6043")); } // 繁體中文註解：設置露天咖啡桌與木椅
    for (let dish = 0; dish < 3; dish++) { const dishX = x - 2.5 + dish * 2.45; makeCylinder(scene, dishX, 1.31, z + 1.35, 0.24, 0.28, 0.12, makeMaterial(dish % 2 ? "#f2e7d0" : "#c85e47"), 8); makeSphere(scene, dishX, 1.42, z + 1.35, 0.12, makeMaterial(dish % 2 ? "#e5aa52" : "#82a75e"), 7); makeBox(scene, dishX + 0.68, 1.08, z + 1.35, 0.18, 0.55, 0.18, makeMaterial("#8e6043")); } // 繁體中文註解：在餐桌上擺放各國料理並補上對側座椅
    for (let umbrella = 0; umbrella < 2; umbrella++) { const umbrellaX = x + (umbrella ? 1 : -1) * 4.25; makeCylinder(scene, umbrellaX, 1.75, z + 1.5, 0.055, 0.07, 1.9, makeMaterial("#77543b"), 6); createCone(umbrellaX, 2.85, z + 1.5, 1.0, 0.48, umbrella ? "#df835c" : "#e4bd69", 8); } // 繁體中文註解：替露天餐桌加上明亮遮陽傘
    makeBox(scene, x, 0.98, z + 3.0, 1.75, 0.42, 0.7, makeMaterial("#d86e4e")); // 繁體中文註解：增加可移動的特色料理推車
    makeBox(scene, x, 1.26, z + 3.0, 1.92, 0.12, 0.78, makeMaterial("#e9b55e")); // 繁體中文註解：替料理推車加上醒目的展示檯面
    makeChibi({ x: x - 3.25, z: z + 2.85, shirtColor: "#e56d4e", hairColor: "#46352f", patrol: { fromX: x - 3.9, toX: x - 2.6, fromZ: z + 2.85, toZ: z + 2.85, speed: 0.76 } }); // 繁體中文註解：讓攤販沿櫃檯招呼美食街遊客
    makeChibi({ x: x - 1.1, z: z + 2.95, shirtColor: "#5e9f83", hairColor: "#59402e", patrol: { fromX: x - 1.75, toX: x - 0.45, fromZ: z + 2.95, toZ: z + 2.95, speed: 0.72 } }); // 繁體中文註解：讓遊客在露天咖啡座周圍走動
    makeChibi({ x: x + 1.05, z: z + 2.95, shirtColor: "#d5a74d", hairColor: "#523b30", patrol: { fromX: x + 0.4, toX: x + 1.7, fromZ: z + 2.95, toZ: z + 2.95, speed: 0.8 } }); // 繁體中文註解：讓朋友結伴漫步品嚐異國料理
    makeChibi({ x: x + 3.2, z: z + 2.75, shirtColor: "#8276a7", hairColor: "#674631", patrol: { fromX: x + 2.55, toX: x + 3.85, fromZ: z + 2.75, toZ: z + 2.75, speed: 0.74 } }); // 繁體中文註解：讓遊客沿美食攤販間自然穿梭
  } // 繁體中文註解：結束各國美食島配置
  const createStampMarkers = () => { // 繁體中文註解：在五座島上建立可收集的圓形集章點
    stampPoints = stampDefinitions.map((definition, index) => { // 繁體中文註解：逐一建立集章地標模型
      const fillMaterial = new THREE.MeshBasicMaterial({ color: "#f28a36", transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }); // 繁體中文註解：設定半透明橘色地面圓圈材質
      const ringMaterial = new THREE.MeshBasicMaterial({ color: "#f28a36", side: THREE.DoubleSide }); // 繁體中文註解：設定醒目的橘色圓形外框材質
      const fill = new THREE.Mesh(new THREE.CircleGeometry(0.76, 32), fillMaterial); // 繁體中文註解：建立集章點內側填色
      fill.rotation.x = -Math.PI / 2; // 繁體中文註解：將圓形旋轉成水平地面標記
      fill.position.set(definition.x, 0.785, definition.z); // 繁體中文註解：將填色圓圈放在島面上方
      fill.renderOrder = 2; // 繁體中文註解：讓透明圓圈穩定顯示在地面上
      const outline = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.9, 32), ringMaterial); // 繁體中文註解：建立橘色集章圓圈邊框
      outline.rotation.x = -Math.PI / 2; // 繁體中文註解：將圓框旋轉成水平地面標記
      outline.position.set(definition.x, 0.8, definition.z); // 繁體中文註解：將圓框放在填色圓圈外側
      outline.renderOrder = 3; // 繁體中文註解：確保圓框繪製在填色上方
      scene.add(fill, outline); // 繁體中文註解：將圓圈模型加入 3D 場景
      return { ...definition, index, fill, outline, stamped: false }; // 繁體中文註解：回傳地標資料供操作介面使用
    }); // 繁體中文註解：結束五個地標模型建立
  }; // 繁體中文註解：結束集章圓圈建立函式
  const updateStampPanel = () => { // 繁體中文註解：同步更新集章框內五座島嶼的狀態
    const completed = stampPoints.filter((stamp) => stamp.stamped).length; // 繁體中文註解：計算已成功回答測驗並集章的島嶼數量
    stampProgressCount.textContent = `${completed} / ${stampPoints.length}`; // 繁體中文註解：更新集章框總進度
    stampListItems.forEach((item, index) => { // 繁體中文註解：逐列更新對應島嶼的圖示狀態
      const collected = Boolean(stampPoints[index] && stampPoints[index].stamped); // 繁體中文註解：確認該島嶼是否已完成測驗集章
      item.classList.toggle("is-collected", collected); // 繁體中文註解：切換灰階印章或彩色亮起樣式
      item.querySelector(".stamp-status").textContent = collected ? "已集章" : "未集章"; // 繁體中文註解：顯示明確的集章狀態
    }); // 繁體中文註解：結束五座島嶼狀態更新
  }; // 繁體中文註解：結束集章框更新函式
  const openIslandQuiz = (stampIndex) => { // 繁體中文註解：踏入尚未集章或已集章的島嶼圓圈時顯示測驗
    const stamp = stampPoints[stampIndex]; // 繁體中文註解：取得島嶼集章資料
    if (!stamp || activeQuizIndex >= 0 || certificateVisible) return; // 繁體中文註解：不重複開啟目前已顯示的測驗或證書
    activeQuizIndex = stampIndex; // 繁體中文註解：鎖定目前需要回答的島嶼
    selectedStampIndex = stampIndex; // 繁體中文註解：同步更新畫面上的導覽名稱
    quizForm.reset(); // 繁體中文註解：清除前次選取以要求玩家重新作答
    quizIslandName.textContent = stamp.name; // 繁體中文註解：標示目前島嶼名稱
    quizQuestion.textContent = islandQuizData[stampIndex].question; // 繁體中文註解：載入 Excel 對應島嶼情境題目
    quizFeedback.textContent = ""; // 繁體中文註解：清除先前的表單錯誤提示
    quizChoices.replaceChildren(); // 繁體中文註解：清空先前島嶼的答案選項
    islandQuizData[stampIndex].options.forEach((option) => { // 繁體中文註解：依工作表順序建立 A 至 D 選項
      const label = document.createElement("label"); // 繁體中文註解：建立整列可點選的選項標籤
      label.className = "quiz-choice"; // 繁體中文註解：套用答案卡片樣式
      const input = document.createElement("input"); // 繁體中文註解：建立單選按鈕
      input.type = "radio"; input.name = "answer"; input.value = option.code; // 繁體中文註解：將選項代碼限制為 A、B、C 或 D
      input.checked = answersByStamp[stampIndex] === option.code; // 繁體中文註解：再次作答時預選此島先前確認的答案
      input.addEventListener("change", () => { quizChoices.querySelectorAll(".quiz-choice").forEach((choice) => choice.classList.remove("is-selected")); label.classList.add("is-selected"); }); // 繁體中文註解：選取答案時同步突顯對應選項
      const code = document.createElement("span"); code.className = "quiz-choice-code"; code.textContent = option.code; // 繁體中文註解：顯示答案代碼
      const text = document.createElement("span"); text.className = "quiz-choice-text"; text.textContent = option.text; // 繁體中文註解：以純文字安全呈現 Excel 選項及補充說明
      label.append(input, code, text); // 繁體中文註解：組合單選按鈕、代碼與選項內容
      if (input.checked) label.classList.add("is-selected"); // 繁體中文註解：同步標示再次作答時已保存的答案
      quizChoices.append(label); // 繁體中文註解：將答案卡片加入測驗視窗
    }); // 繁體中文註解：結束四個答案選項建立
    quizModal.hidden = false; // 繁體中文註解：顯示阻止場景操作的測驗視窗
    setPlayerWalking(false); // 繁體中文註解：測驗作答期間暫停主角步行動畫
  }; // 繁體中文註解：結束島嶼測驗開啟函式
  const checkStampArrival = () => { // 繁體中文註解：走進島嶼印章圈時觸發測驗，已集章者亦可修改答案
    if (!playerAvatar || activeQuizIndex >= 0 || certificateVisible) return; // 繁體中文註解：沒有主角或已有視窗時不檢查印章
    const nearbyStamp = stampPoints.find((stamp) => Math.hypot(playerAvatar.position.x - stamp.x, playerAvatar.position.z - stamp.z) <= stampTriggerRadius); // 繁體中文註解：尋找主角腳下所在的橘色印章圈
    if (!nearbyStamp) { dismissedQuizIndex = -1; return; } // 繁體中文註解：離開印章圈後允許下次重新觸發
    if (nearbyStamp.index !== dismissedQuizIndex) openIslandQuiz(nearbyStamp.index); // 繁體中文註解：進入綠色或橘色印章圈時開啟對應測驗
  }; // 繁體中文註解：結束橘色印章圈觸發判斷
  const showTravelerCertificate = () => { // 繁體中文註解：依五題選擇統計並顯示冒險結算證書
    const highestCount = Math.max(...Object.values(answerCounts)); // 繁體中文註解：找出出現次數最多的選項數量
    const leadingChoices = Object.keys(answerCounts).filter((choice) => answerCounts[choice] === highestCount); // 繁體中文註解：取得票數最高的選項並處理平手
    const winningChoice = lastAnswer && leadingChoices.includes(lastAnswer) ? lastAnswer : leadingChoices[0]; // 繁體中文註解：平手時採用最近一次送出的並列選項
    const result = travelerResults[winningChoice]; // 繁體中文註解：取得 Excel 對應的旅人人格結果
    certificateTraveler.textContent = `${playerDisplayName}，恭喜完成五島冒險！`; // 繁體中文註解：在證書上標示旅人名稱
    certificateChoice.textContent = `最多選擇 ${winningChoice}（${highestCount} 次）`; // 繁體中文註解：顯示獲勝選項與票數
    certificatePersonality.textContent = result.title; // 繁體中文註解：顯示專屬旅人人格稱號
    certificateTraits.textContent = result.traits; // 繁體中文註解：顯示 Excel 提供的性格特質解析
    certificateKeywords.textContent = result.keywords; // 繁體中文註解：顯示 Excel 提供的祝福關鍵字
    certificateBreakdown.textContent = `選項統計：A ${answerCounts.A} 次・B ${answerCounts.B} 次・C ${answerCounts.C} 次・D ${answerCounts.D} 次${leadingChoices.length > 1 ? "；最高票平手時以最後作答的並列選項為準" : ""}`; // 繁體中文註解：列出票數並說明平手規則
    certificateVisible = true; // 繁體中文註解：鎖定角色直到旅人關閉結算證書
    certificateModal.hidden = false; // 繁體中文註解：自動彈出冒險結算證書
  }; // 繁體中文註解：結束結算證書顯示函式
  const isOnBridge = (x, z, walkway) => { // 繁體中文註解：檢查位置是否位於橋面安全走道
    const offsetX = x - walkway.x; // 繁體中文註解：計算位置相對橋中心的水平差
    const offsetZ = z - walkway.z; // 繁體中文註解：計算位置相對橋中心的深度差
    const along = offsetX * walkway.directionX + offsetZ * walkway.directionZ; // 繁體中文註解：投影位置到橋樑縱向
    const across = Math.abs(offsetX * walkway.directionZ - offsetZ * walkway.directionX); // 繁體中文註解：計算位置偏離橋樑中心的距離
    return Math.abs(along) <= walkway.length && across <= walkway.halfWidth; // 繁體中文註解：確認位置仍在橋面可通行範圍內
  }; // 繁體中文註解：結束橋面位置判斷
  const isWalkable = (x, z) => pointInsidePlatform(x, z) || bridgeWalkways.some((walkway) => isOnBridge(x, z, walkway)); // 繁體中文註解：限制公仔只能走在平台與橋面
  const canStandAt = (x, z) => isWalkable(x, z) && !walkObstacles.some((obstacle) => Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius); // 繁體中文註解：檢查地面是否可走且沒有樹木或建築阻擋
  const buildWalkableGrid = () => { // 繁體中文註解：預先計算平台與橋樑上的安全尋路節點
    const cells = new Uint8Array(gridWidth * gridHeight); // 繁體中文註解：建立每個網格節點的可行走狀態表
    for (let row = 0; row < gridHeight; row++) { // 繁體中文註解：逐列檢查尋路網格
      for (let column = 0; column < gridWidth; column++) { // 繁體中文註解：逐欄檢查尋路網格
        const x = gridMinX + column * gridStep; // 繁體中文註解：換算目前節點的世界水平座標
        const z = gridMinZ + row * gridStep; // 繁體中文註解：換算目前節點的世界深度座標
        if (canStandAt(x, z)) cells[row * gridWidth + column] = 1; // 繁體中文註解：標記可行走且沒有障礙物的節點
      } // 繁體中文註解：結束目前網格列
    } // 繁體中文註解：結束所有尋路節點檢查
    walkableGrid = cells; // 繁體中文註解：保存網格供滑鼠點擊尋路使用
  }; // 繁體中文註解：結束可行走網格建立
  const nearestWalkableNode = (x, z, maxDistance = 3) => { // 繁體中文註解：尋找滑鼠位置附近最近的安全網格節點
    const centerColumn = Math.round((x - gridMinX) / gridStep); // 繁體中文註解：換算滑鼠目標的網格欄索引
    const centerRow = Math.round((z - gridMinZ) / gridStep); // 繁體中文註解：換算滑鼠目標的網格列索引
    let nearestIndex = -1; // 繁體中文註解：初始化最近節點索引
    let nearestDistance = maxDistance; // 繁體中文註解：設定搜尋距離上限
    const radius = Math.ceil(maxDistance / gridStep); // 繁體中文註解：計算需檢查的網格範圍
    for (let row = Math.max(0, centerRow - radius); row <= Math.min(gridHeight - 1, centerRow + radius); row++) { // 繁體中文註解：搜尋目標附近的網格列
      for (let column = Math.max(0, centerColumn - radius); column <= Math.min(gridWidth - 1, centerColumn + radius); column++) { // 繁體中文註解：搜尋目標附近的網格欄
        const index = row * gridWidth + column; // 繁體中文註解：取得目前節點在狀態表中的索引
        if (!walkableGrid[index]) continue; // 繁體中文註解：略過平台外或障礙物中的節點
        const distance = Math.hypot(gridMinX + column * gridStep - x, gridMinZ + row * gridStep - z); // 繁體中文註解：計算節點到目標的實際距離
        if (distance < nearestDistance) { nearestIndex = index; nearestDistance = distance; } // 繁體中文註解：保留距離最近的安全節點
      } // 繁體中文註解：結束目前網格列搜尋
    } // 繁體中文註解：結束目標附近節點搜尋
    return nearestIndex; // 繁體中文註解：回傳最近節點或無可行走位置的標記
  }; // 繁體中文註解：結束安全節點搜尋
  const gridNodePosition = (index) => ({ x: gridMinX + index % gridWidth * gridStep, z: gridMinZ + Math.floor(index / gridWidth) * gridStep }); // 繁體中文註解：將網格索引轉回世界座標
  const lineIsClear = (startX, startZ, endX, endZ) => { // 繁體中文註解：取樣確認路徑線段沒有離開地面或穿過障礙
    const distance = Math.hypot(endX - startX, endZ - startZ); // 繁體中文註解：計算待檢查線段長度
    const samples = Math.max(1, Math.ceil(distance / 0.14)); // 繁體中文註解：設定密集取樣間距避免穿過窄障礙
    for (let step = 1; step <= samples; step++) { const ratio = step / samples; if (!canStandAt(startX + (endX - startX) * ratio, startZ + (endZ - startZ) * ratio)) return false; } // 繁體中文註解：逐點確認整條路徑安全可行走
    return true; // 繁體中文註解：回報線段未碰到障礙
  }; // 繁體中文註解：結束路徑線段檢查
  const findWalkPath = (destinationX, destinationZ) => { // 繁體中文註解：以廣度優先搜尋平台與橋樑上的安全路線
    const startIndex = nearestWalkableNode(playerAvatar.position.x, playerAvatar.position.z, 2.2); // 繁體中文註解：找出導覽角色所在的最近安全節點
    const endIndex = nearestWalkableNode(destinationX, destinationZ, 3.2); // 繁體中文註解：找出點擊位置附近的最近安全節點
    if (startIndex < 0 || endIndex < 0) return null; // 繁體中文註解：起點或終點無法連接地面時回報尋路失敗
    const parents = new Int32Array(walkableGrid.length); // 繁體中文註解：建立節點前驅索引表
    parents.fill(-2); // 繁體中文註解：以負二表示尚未造訪的節點
    const queue = new Int32Array(walkableGrid.length); // 繁體中文註解：建立廣度搜尋節點佇列
    let queueStart = 0; // 繁體中文註解：設定佇列讀取位置
    let queueEnd = 0; // 繁體中文註解：設定佇列寫入位置
    queue[queueEnd++] = startIndex; // 繁體中文註解：將角色起點加入搜尋佇列
    parents[startIndex] = -1; // 繁體中文註解：標記起點沒有前一節點
    const directions = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]; // 繁體中文註解：設定八方向尋路鄰居
    while (queueStart < queueEnd && parents[endIndex] === -2) { // 繁體中文註解：持續搜尋直到抵達目標或沒有可走路線
      const current = queue[queueStart++]; // 繁體中文註解：取出下一個待檢查節點
      const column = current % gridWidth; // 繁體中文註解：取得節點欄索引
      const row = Math.floor(current / gridWidth); // 繁體中文註解：取得節點列索引
      for (const [stepX, stepZ] of directions) { // 繁體中文註解：逐一檢查八方向相鄰節點
        const nextColumn = column + stepX; // 繁體中文註解：計算相鄰節點欄索引
        const nextRow = row + stepZ; // 繁體中文註解：計算相鄰節點列索引
        if (nextColumn < 0 || nextColumn >= gridWidth || nextRow < 0 || nextRow >= gridHeight) continue; // 繁體中文註解：略過網格範圍外的節點
        const next = nextRow * gridWidth + nextColumn; // 繁體中文註解：計算相鄰節點陣列索引
        if (!walkableGrid[next] || parents[next] !== -2) continue; // 繁體中文註解：略過障礙節點與已搜尋節點
        if (stepX !== 0 && stepZ !== 0 && (!walkableGrid[row * gridWidth + nextColumn] || !walkableGrid[nextRow * gridWidth + column])) continue; // 繁體中文註解：禁止斜向切過障礙物尖角
        parents[next] = current; // 繁體中文註解：記錄相鄰節點的前一節點
        queue[queueEnd++] = next; // 繁體中文註解：將安全相鄰節點加入搜尋佇列
      } // 繁體中文註解：結束目前節點的鄰居搜尋
    } // 繁體中文註解：結束廣度優先路徑搜尋
    if (parents[endIndex] === -2) return null; // 繁體中文註解：無法連通時回報尋路失敗
    const gridPath = []; // 繁體中文註解：建立由終點回溯的網格路徑
    for (let node = endIndex; node >= 0; node = parents[node]) gridPath.unshift(gridNodePosition(node)); // 繁體中文註解：依序將前驅節點轉換為世界座標
    const simplified = []; // 繁體中文註解：建立移除多餘轉折的精簡路徑
    let anchor = { x: playerAvatar.position.x, z: playerAvatar.position.z }; // 繁體中文註解：以公仔目前位置作為路徑起點
    let cursor = 1; // 繁體中文註解：略過與角色位置最近的起始網格節點
    while (cursor < gridPath.length) { // 繁體中文註解：逐段尋找可直線通行的最遠路徑節點
      let furthest = gridPath.length - 1; // 繁體中文註解：先嘗試直接走向路徑終點
      while (furthest > cursor && !lineIsClear(anchor.x, anchor.z, gridPath[furthest].x, gridPath[furthest].z)) furthest--; // 繁體中文註解：遇到障礙時逐步縮短直線路徑
      simplified.push(gridPath[furthest]); // 繁體中文註解：加入目前可直達的最遠節點
      anchor = gridPath[furthest]; // 繁體中文註解：更新下一段路徑的起點
      cursor = furthest + 1; // 繁體中文註解：繼續處理尚未接入的網格節點
    } // 繁體中文註解：結束路徑轉折精簡
    const snappedEnd = gridNodePosition(endIndex); // 繁體中文註解：取得可行走網格上的終點座標
    if (canStandAt(destinationX, destinationZ) && lineIsClear(anchor.x, anchor.z, destinationX, destinationZ)) simplified.push({ x: destinationX, z: destinationZ }); // 繁體中文註解：安全時將路線延伸至滑鼠精確點擊位置
    else if (!simplified.length || Math.hypot(anchor.x - snappedEnd.x, anchor.z - snappedEnd.z) > 0.08) simplified.push(snappedEnd); // 繁體中文註解：若點擊點被阻擋則停在最近安全位置
    return simplified; // 繁體中文註解：回傳已避開障礙的世界座標路徑
  }; // 繁體中文註解：結束安全路線搜尋
  const planPlayerRoute = (x, z) => { // 繁體中文註解：計算導覽角色前往指定地面的路線
    const path = findWalkPath(x, z); // 繁體中文註解：搜尋一條平台與橋樑連通的無障礙路線
    if (!path) return false; // 繁體中文註解：搜尋失敗時保留目前位置並回報結果
    movementRoute = path.map((point) => ({ ...point })); // 繁體中文註解：將安全路徑轉為角色逐段移動目標
    cameraFollowActive = true; // 繁體中文註解：角色開始自動移動後啟用平滑跟隨
    playerWalker.walking = movementRoute.length > 0; // 繁體中文註解：依照路線狀態啟動走路動畫
    return true; // 繁體中文註解：回報已成功規劃路線
  }; // 繁體中文註解：結束角色路線規劃
  const beginStampRoute = (stampIndex) => { // 繁體中文註解：依照玩家點選的標籤規劃導覽角色路線
    const stamp = stampPoints[stampIndex]; // 繁體中文註解：取得被點選的集章地標
    selectedStampIndex = stampIndex; // 繁體中文註解：標記目前選取的集章地點
    if (Math.hypot(playerAvatar.position.x - stamp.x, playerAvatar.position.z - stamp.z) <= stampTriggerRadius) { dismissedQuizIndex = -1; openIslandQuiz(stampIndex); return; } // 繁體中文註解：已站在橘色或綠色圓圈內時可直接開啟對應測驗
    if (!planPlayerRoute(stamp.x, stamp.z)) { stampDescription = `目前無法規劃前往「${stamp.name}」的安全路線。`; return; } // 繁體中文註解：路線無法連通時清楚顯示提示
    stampDescription = `正在前往「${stamp.name}」，抵達印章圈即可作答或修改答案。`; // 繁體中文註解：顯示目前正在前往的地點提示
  }; // 繁體中文註解：結束集章路線規劃函式
  const finishStamp = (stampIndex) => { // 繁體中文註解：只有確認送出島嶼測驗後才完成集章
    const stamp = stampPoints[stampIndex]; // 繁體中文註解：取得抵達的集章地標
    if (stamp.stamped) return; // 繁體中文註解：避免重複蓋章
    stamp.stamped = true; // 繁體中文註解：記錄此地點已完成集章
    stamp.fill.material.color.set("#52b979"); // 繁體中文註解：將地面填色圓圈改為綠色
    stamp.outline.material.color.set("#39a566"); // 繁體中文註解：將圓圈外框改為綠色
    const completed = stampPoints.filter((point) => point.stamped).length; // 繁體中文註解：計算已完成的集章數量
    stampDescription = completed === stampPoints.length ? "集章完成！五座島的旅程圓滿達成，謝謝你來玩！" : `「${stamp.name}」集章完成！目前已收集 ${completed} / ${stampPoints.length} 個印章。`; // 繁體中文註解：顯示單點完成或全數完成訊息
    selectedStampIndex = -1; // 繁體中文註解：清除目前選取的地標
    updateStampPanel(); // 繁體中文註解：點亮對應島嶼的印章並更新集章數量
    if (completed === stampPoints.length) showTravelerCertificate(); // 繁體中文註解：五座島集章完成後自動顯示冒險證書
  }; // 繁體中文註解：結束集章完成處理
  const movePlayer = (deltaTime) => { // 繁體中文註解：沿著島嶼中心與橋樑移動導覽角色
    if (!playerAvatar || movementRoute.length === 0) return; // 繁體中文註解：沒有角色或路線時不進行移動
    let remaining = 4.2 * deltaTime; // 繁體中文註解：依照時間計算本影格可移動距離
    while (remaining > 0 && movementRoute.length > 0) { // 繁體中文註解：處理本影格內可能抵達的多個路線節點
      const waypoint = movementRoute[0]; // 繁體中文註解：取得目前要前往的路線節點
      const dx = waypoint.x - playerAvatar.position.x; // 繁體中文註解：計算角色到節點的水平差距
      const dz = waypoint.z - playerAvatar.position.z; // 繁體中文註解：計算角色到節點的深度差距
      const distance = Math.hypot(dx, dz); // 繁體中文註解：計算角色到節點的直線距離
      playerAvatar.rotation.y = Math.atan2(dx, dz); // 繁體中文註解：讓角色面向行走方向
      const step = Math.min(distance, remaining); // 繁體中文註解：限制本影格角色前進距離
      const moved = movePlayerByDelta(dx / distance * step, dz / distance * step); // 繁體中文註解：使用碰撞檢查沿路線移動
      remaining -= moved; // 繁體中文註解：扣除本影格實際移動距離
      if (distance <= step + 0.001 && Math.hypot(playerAvatar.position.x - waypoint.x, playerAvatar.position.z - waypoint.z) <= 0.12) { playerAvatar.position.set(waypoint.x, playerWalker.baseY, waypoint.z); movementRoute.shift(); } // 繁體中文註解：抵達安全節點並繼續沿路線移動
      else if (moved < step * 0.5) { movementRoute = []; remaining = 0; } // 繁體中文註解：遇到無法通過的意外阻擋時停止路線
      else remaining = 0; // 繁體中文註解：本影格已用完移動距離
    } // 繁體中文註解：結束本影格路線移動
    setPlayerWalking(movementRoute.length > 0); // 繁體中文註解：依照是否仍有路線切換行走動畫
  }; // 繁體中文註解：結束角色移動函式
  const setPlayerWalking = (walking) => { // 繁體中文註解：切換導覽角色步行動畫或站立姿勢
    if (!playerWalker) return; // 繁體中文註解：角色尚未建立時不更新動畫狀態
    playerWalker.walking = walking && activeQuizIndex < 0 && !certificateVisible; // 繁體中文註解：測驗或證書開啟時強制停下主角
    if (!playerWalker.walking) { playerWalker.group.position.y = playerWalker.baseY; playerWalker.arms.forEach((arm) => { arm.rotation.x = 0; }); playerWalker.legs.forEach((leg) => { leg.rotation.x = 0; }); } // 繁體中文註解：停止時讓身體與四肢回到自然站姿
  }; // 繁體中文註解：結束步行狀態更新
  const closeIslandQuiz = () => { // 繁體中文註解：關閉未作答測驗但不給予紀念章
    if (activeQuizIndex < 0) return; // 繁體中文註解：只處理目前開啟的測驗
    const stamp = stampPoints[activeQuizIndex]; // 繁體中文註解：取得目前作答島嶼資料
    const hasSavedAnswer = answersByStamp[activeQuizIndex] !== null; // 繁體中文註解：確認是否已有完成集章的答案
    dismissedQuizIndex = activeQuizIndex; // 繁體中文註解：留在印章圈內時不立即重複彈出同一題
    quizModal.hidden = true; // 繁體中文註解：關閉測驗視窗
    activeQuizIndex = -1; // 繁體中文註解：解除作答鎖定
    selectedStampIndex = -1; // 繁體中文註解：清除地標選取狀態
    stampDescription = hasSavedAnswer ? `已保留「${stamp.name}」原有答案與集章。` : `已離開「${stamp.name}」測驗，尚未作答因此沒有集章；再次前往即可重試。`; // 繁體中文註解：關閉重答視窗時保留舊答案與印章，未作答時則不發章
    setPlayerWalking(movementRoute.length > 0); // 繁體中文註解：關閉視窗後可繼續未完成的移動路線
  }; // 繁體中文註解：結束未作答測驗關閉處理
  const closeTravelerCertificate = () => { // 繁體中文註解：關閉最終結算證書
    certificateModal.hidden = true; // 繁體中文註解：隱藏結算證書
    certificateVisible = false; // 繁體中文註解：解除證書期間的角色移動鎖定
    setPlayerWalking(movementRoute.length > 0); // 繁體中文註解：關閉證書後恢復尚未完成的移動路線
  }; // 繁體中文註解：結束結算證書關閉處理
  const restartAdventure = () => { // 繁體中文註解：清除本輪集章並返回角色登入設定
    certificateModal.hidden = true;
    certificateVisible = false;
    activeQuizIndex = -1;
    quizModal.hidden = true;
    movementRoute = [];
    selectedStampIndex = -1;
    dismissedQuizIndex = -1;
    answersByStamp.fill(null);
    firstSubmissionByStamp.fill(false);
    Object.keys(answerCounts).forEach((choice) => { answerCounts[choice] = 0; });
    lastAnswer = null;
    stampPoints.forEach((stamp) => {
      stamp.stamped = false;
      stamp.fill.material.color.set("#f28a36");
      stamp.outline.material.color.set("#f28a36");
    });
    updateStampPanel();
    setPlayerWalking(false);
    adventureRestartPending = true;
    gameControls.hidden = true;
    setupTitle.textContent = "設定你的旅程主角";
    setupDescription.textContent = "準備好後，帶著主角一起探索五座主題島。";
    setupSubmit.textContent = "開始探索";
    characterSetup.hidden = false;
    playerNameInput.focus();
  }; // 繁體中文註解：結束重玩狀態重設
  const movePlayerByDelta = (deltaX, deltaZ) => { // 繁體中文註解：以碰撞檢查移動角色並沿障礙邊緣滑行
    const startX = playerAvatar.position.x; // 繁體中文註解：記錄移動前水平位置
    const startZ = playerAvatar.position.z; // 繁體中文註解：記錄移動前深度位置
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(deltaX), Math.abs(deltaZ)) / 0.12)); // 繁體中文註解：將移動拆成短步避免高速穿過障礙
    const stepX = deltaX / steps; // 繁體中文註解：計算每個子步的水平移動量
    const stepZ = deltaZ / steps; // 繁體中文註解：計算每個子步的深度移動量
    for (let step = 0; step < steps; step++) { // 繁體中文註解：逐步套用移動並檢查地面與碰撞
      const nextX = playerAvatar.position.x + stepX; // 繁體中文註解：預測完整移動後的水平位置
      const nextZ = playerAvatar.position.z + stepZ; // 繁體中文註解：預測完整移動後的深度位置
      if (canStandAt(nextX, nextZ)) { playerAvatar.position.x = nextX; playerAvatar.position.z = nextZ; continue; } // 繁體中文註解：路徑淨空時直接移動
      const horizontalFirst = Math.abs(stepX) >= Math.abs(stepZ); // 繁體中文註解：依主要移動方向決定優先滑動軸
      const axisMoves = horizontalFirst ? [[stepX, 0], [0, stepZ]] : [[0, stepZ], [stepX, 0]]; // 繁體中文註解：建立沿障礙表面滑動的兩種候選方向
      for (const [axisX, axisZ] of axisMoves) { const slideX = playerAvatar.position.x + axisX; const slideZ = playerAvatar.position.z + axisZ; if (canStandAt(slideX, slideZ)) { playerAvatar.position.x = slideX; playerAvatar.position.z = slideZ; } } // 繁體中文註解：只套用仍在平台或橋面且未撞到障礙的軸向移動
    } // 繁體中文註解：結束所有短步碰撞檢查
    const movedX = playerAvatar.position.x - startX; // 繁體中文註解：計算實際水平移動量
    const movedZ = playerAvatar.position.z - startZ; // 繁體中文註解：計算實際深度移動量
    if (Math.hypot(movedX, movedZ) > 0.001) { playerAvatar.rotation.y = Math.atan2(movedX, movedZ); checkStampArrival(); } // 繁體中文註解：讓角色朝向實際行走方向並檢查是否踏入橘色印章圈
    return Math.hypot(movedX, movedZ); // 繁體中文註解：回傳角色實際移動距離
  }; // 繁體中文註解：結束碰撞移動與障礙滑行
  const getKeyboardDirection = () => { // 繁體中文註解：將方向鍵輸入轉成攝影機斜視角的地面方向
    const horizontal = (p.keyIsDown(p.RIGHT_ARROW) ? 1 : 0) - (p.keyIsDown(p.LEFT_ARROW) ? 1 : 0); // 繁體中文註解：取得方向鍵水平輸入
    const vertical = (p.keyIsDown(p.UP_ARROW) ? 1 : 0) - (p.keyIsDown(p.DOWN_ARROW) ? 1 : 0); // 繁體中文註解：取得方向鍵垂直輸入
    if (horizontal === 0 && vertical === 0) return null; // 繁體中文註解：沒有方向鍵輸入時回傳靜止狀態
    const cameraForward = new THREE.Vector3(); // 繁體中文註解：建立攝影機前進方向向量
    camera.getWorldDirection(cameraForward); // 繁體中文註解：取得目前視角的世界前方方向
    cameraForward.y = 0; // 繁體中文註解：將視角方向投影到水平地面
    cameraForward.normalize(); // 繁體中文註解：將地面前進方向正規化
    const cameraRight = new THREE.Vector3(-cameraForward.z, 0, cameraForward.x); // 繁體中文註解：由攝影機前方計算畫面右方地面方向
    const direction = cameraForward.multiplyScalar(vertical).add(cameraRight.multiplyScalar(horizontal)); // 繁體中文註解：合成斜視角下的方向鍵移動向量
    return direction.normalize(); // 繁體中文註解：正規化向量以固定斜向移動速度
  }; // 繁體中文註解：結束攝影機相對方向換算
  const movePlayerFromKeyboard = (direction, deltaTime) => { // 繁體中文註解：依方向鍵輸入直接控制導覽角色
    movementRoute = []; // 繁體中文註解：手動移動時取消目前自動尋路
    selectedStampIndex = -1; // 繁體中文註解：手動移動時清除自動導覽地點
    stampDescription = "方向鍵移動公仔；角色會沿平台與橋面行走並避開障礙。"; // 繁體中文註解：顯示手動操作提示
    cameraFollowActive = true; // 繁體中文註解：手動控制角色時啟用平滑攝影機跟隨
    const moved = movePlayerByDelta(direction.x * 4.2 * deltaTime, direction.z * 4.2 * deltaTime); // 繁體中文註解：以固定速度移動並套用平台邊界及障礙碰撞
    setPlayerWalking(moved > 0.001); // 繁體中文註解：依實際移動狀態更新手腳動畫
  }; // 繁體中文註解：結束方向鍵角色控制
  const moveCameraTowardPlayer = (deltaTime) => { // 繁體中文註解：平滑更新攝影機跟隨目標
    if (!playerAvatar || !cameraFollowActive) return; // 繁體中文註解：尚未開始移動時保留完整地圖初始取景
    const smoothing = 1 - Math.exp(-deltaTime * 4.2); // 繁體中文註解：以時間常數計算平滑跟隨比例
    target.x += (playerAvatar.position.x - target.x) * smoothing; // 繁體中文註解：平滑跟隨角色的水平位置
    target.z += (playerAvatar.position.z - target.z) * smoothing; // 繁體中文註解：平滑跟隨角色的深度位置
    updateCamera(); // 繁體中文註解：套用平滑後的攝影機目標座標
  }; // 繁體中文註解：結束平滑攝影機跟隨
  const handleGroundClick = () => { // 繁體中文註解：使用 Raycaster 將滑鼠點擊轉為地面移動目標
    camera.updateMatrixWorld(); // 繁體中文註解：確保攝影機矩陣對應最新視角
    mouseNdc.set(p.mouseX / p.width * 2 - 1, -(p.mouseY / p.height) * 2 + 1); // 繁體中文註解：將畫布滑鼠位置換算為標準裝置座標
    raycaster.setFromCamera(mouseNdc, camera); // 繁體中文註解：從攝影機穿過滑鼠位置建立射線
    const intersections = raycaster.intersectObjects(walkableSurfaces, false); // 繁體中文註解：只檢查平台與橋面而不選到水面或建築
    if (!intersections.length) return false; // 繁體中文註解：點擊不在平台或橋面時保留攝影機拖曳操作
    const point = intersections[0].point; // 繁體中文註解：取得射線命中的地面座標
    selectedStampIndex = -1; // 繁體中文註解：一般地面目的地不選取集章點
    if (!planPlayerRoute(point.x, point.z)) { stampDescription = "這個位置目前沒有連通的安全路線，請改點平台或橋面。"; return true; } // 繁體中文註解：無法尋路時提示玩家更換目的地
    stampDescription = "已設定目的地，公仔正沿平台與橋面前進。"; // 繁體中文註解：顯示滑鼠點擊移動狀態
    return true; // 繁體中文註解：回報點擊已作為地面移動指令處理
  }; // 繁體中文註解：結束 Raycaster 地面點擊處理
  const projectToCanvas = (x, y, z) => { // 繁體中文註解：將三維座標轉換成 p5.js 畫布位置
    const point = new THREE.Vector3(x, y, z).project(camera); // 繁體中文註解：使用正交攝影機投影地標座標
    return { x: (point.x * 0.5 + 0.5) * p.width, y: (-point.y * 0.5 + 0.5) * p.height, visible: point.z > -1 && point.z < 1 }; // 繁體中文註解：回傳螢幕座標與可視範圍
  }; // 繁體中文註解：結束三維座標投影函式
  const drawPlayerName = () => { // 繁體中文註解：以 p5.js 在主角頭頂顯示玩家設定的角色名稱
    if (!playerAvatar || !playerDisplayName) return; // 繁體中文註解：尚未建立主角或名稱時不繪製標籤
    const position = projectToCanvas(playerAvatar.position.x, playerAvatar.position.y + 3.45, playerAvatar.position.z); // 繁體中文註解：將名稱投影在主角頭頂上方
    if (!position.visible) return; // 繁體中文註解：略過攝影機視野外的名稱
    p.push(); // 繁體中文註解：保存 p5.js 繪圖狀態
    p.textSize(11); // 繁體中文註解：設定主角名稱字級
    p.textAlign(p.CENTER, p.CENTER); // 繁體中文註解：讓主角名稱水平與垂直置中
    const width = Math.max(54, p.textWidth(playerDisplayName) + 18); // 繁體中文註解：依名稱長度計算膠囊標籤寬度
    const height = 22; // 繁體中文註解：設定主角名稱標籤高度
    if (position.x < 0 || position.x > p.width || position.y < height / 2 || position.y > p.height - height / 2) { p.pop(); return; } // 繁體中文註解：略過畫面可視範圍外的名稱
    p.stroke("#65a88f"); // 繁體中文註解：以湖水綠外框區分主角名稱與地標標籤
    p.strokeWeight(1); // 繁體中文註解：設定主角名稱外框粗細
    p.fill("#e1f3e8"); // 繁體中文註解：設定名稱標籤淡綠底色
    p.rect(position.x - width / 2, position.y - height / 2, width, height, 11); // 繁體中文註解：繪製主角頭頂圓角名稱標籤
    p.noStroke(); // 繁體中文註解：移除文字外框
    p.fill("#3f5b56"); // 繁體中文註解：設定角色名稱文字顏色
    p.text(playerDisplayName, position.x, position.y - 1); // 繁體中文註解：顯示玩家輸入的角色名稱
    p.pop(); // 繁體中文註解：還原 p5.js 繪圖狀態
  }; // 繁體中文註解：結束主角名稱標籤繪製
  const drawRemotePlayerNames = () => { // 繁體中文註解：在遠端玩家頭頂顯示其多人房間名稱
    for (const remote of remotePlayerModels.values()) { // 繁體中文註解：逐一繪製所有遠端玩家標籤
      if (!remote.avatar || !remote.name) continue; // 繁體中文註解：略過沒有模型或名稱的玩家
      const position = projectToCanvas(remote.avatar.position.x, remote.avatar.position.y + 3.2, remote.avatar.position.z); // 繁體中文註解：將遠端角色頭頂位置投影到畫面
      if (!position.visible || position.x < 0 || position.x > p.width || position.y < 12 || position.y > p.height - 12) continue; // 繁體中文註解：略過畫面範圍外的遠端名稱
      p.push(); // 繁體中文註解：保存 p5.js 繪圖狀態
      p.textSize(10); // 繁體中文註解：設定遠端玩家名稱字級
      p.textAlign(p.CENTER, p.CENTER); // 繁體中文註解：讓遠端玩家名稱置中
      const width = Math.max(50, p.textWidth(remote.name) + 16); // 繁體中文註解：依遠端名稱長度計算標籤寬度
      p.stroke("#6c8baf"); // 繁體中文註解：以藍色外框區分其他玩家
      p.strokeWeight(1); // 繁體中文註解：設定遠端標籤外框粗細
      p.fill("#eef3ff"); // 繁體中文註解：設定遠端標籤淡藍底色
      p.rect(position.x - width / 2, position.y - 10, width, 20, 10); // 繁體中文註解：繪製遠端玩家名稱膠囊
      p.noStroke(); // 繁體中文註解：移除遠端標籤文字外框
      p.fill("#3f526b"); // 繁體中文註解：設定遠端名稱文字顏色
      p.text(remote.name, position.x, position.y - 1); // 繁體中文註解：繪製遠端玩家名稱
      p.pop(); // 繁體中文註解：還原 p5.js 繪圖狀態
    } // 繁體中文註解：結束遠端玩家標籤繪製
  }; // 繁體中文註解：結束遠端玩家名稱繪製
  const drawStampLabels = () => { // 繁體中文註解：使用 p5.js 在五個圓圈上方繪製白色膠囊標籤
    stampLabelHits = []; // 繁體中文註解：清除上一影格標籤點擊範圍
    p.push(); // 繁體中文註解：保存 p5.js 繪圖狀態
    p.textSize(12); // 繁體中文註解：設定地標標籤字級
    p.textAlign(p.CENTER, p.CENTER); // 繁體中文註解：設定標籤文字置中
    for (const stamp of stampPoints) { // 繁體中文註解：逐一繪製五個集章地點標籤
      const anchor = projectToCanvas(stamp.x, 0.86, stamp.z); // 繁體中文註解：取得地面圓圈的畫面位置
      const title = projectToCanvas(stamp.x, 5.4, stamp.z); // 繁體中文註解：取得圓圈上方標籤的畫面位置
      if (!anchor.visible || !title.visible) continue; // 繁體中文註解：略過攝影機視野外的地標
      const label = `${String(stamp.index + 1).padStart(2, "0")} ${stamp.name}`; // 繁體中文註解：組合編號與地點名稱
      const width = Math.max(126, p.textWidth(label) + 38); // 繁體中文註解：依照文字長度計算白色膠囊寬度
      const height = 34; // 繁體中文註解：設定白色膠囊標籤高度
      const centerX = Math.min(p.width - width / 2 - 8, Math.max(width / 2 + 8, title.x)); // 繁體中文註解：避免標籤超出畫面左右邊界
      const boxX = centerX - width / 2; // 繁體中文註解：計算標籤左側座標
      const boxY = title.y - height / 2; // 繁體中文註解：計算標籤上方座標
      p.stroke(stamp.stamped ? "#52b979" : "#f28a36"); // 繁體中文註解：依集章狀態設定引導線顏色
      p.strokeWeight(2); // 繁體中文註解：設定標籤引導線粗細
      p.line(centerX, boxY + height, anchor.x, anchor.y - 7); // 繁體中文註解：連接白色標籤與地面集章圓圈
      p.noStroke(); // 繁體中文註解：移除標籤與圓圈外框線
      p.fill(255, 253, 247, 245); // 繁體中文註解：設定白色膠囊標籤底色
      p.rect(boxX, boxY, width, height, 18); // 繁體中文註解：繪製白色圓角膠囊標籤
      p.fill(stamp.stamped ? "#52b979" : "#ef8540"); // 繁體中文註解：設定編號圓章底色
      p.ellipse(boxX + 18, title.y, 24, 24); // 繁體中文註解：繪製標籤左側的圓形編號
      p.fill("#ffffff"); // 繁體中文註解：設定編號或勾選符號顏色
      p.text(stamp.stamped ? "✓" : String(stamp.index + 1), boxX + 18, title.y); // 繁體中文註解：顯示集章編號或完成勾選
      p.fill("#344b4d"); // 繁體中文註解：設定地點名稱文字顏色
      p.textAlign(p.LEFT, p.CENTER); // 繁體中文註解：將地點名稱靠左排列
      p.text(stamp.name, boxX + 34, title.y); // 繁體中文註解：顯示集章地點名稱
      p.textAlign(p.CENTER, p.CENTER); // 繁體中文註解：還原標籤文字置中方式
      stampLabelHits.push({ stampIndex: stamp.index, x: boxX, y: boxY, width, height }); // 繁體中文註解：記錄標籤可點擊範圍
    } // 繁體中文註解：結束五個標籤繪製
    p.pop(); // 繁體中文註解：還原 p5.js 繪圖狀態
  }; // 繁體中文註解：結束地標標籤繪製函式
  const drawStampDescription = () => { // 繁體中文註解：在畫面下方顯示目前地點介紹或完成訊息
    const width = Math.min(560, p.width - 36); // 繁體中文註解：依照視窗寬度限制說明面板尺寸
    const x = (p.width - width) / 2; // 繁體中文註解：讓說明面板水平置中
    const y = p.height - 94; // 繁體中文註解：將說明面板固定在畫面底部
    p.push(); // 繁體中文註解：保存 p5.js 繪圖狀態
    p.noStroke(); // 繁體中文註解：移除說明面板外框
    p.fill(255, 250, 239, 238); // 繁體中文註解：設定說明面板半透明暖白底色
    p.rect(x, y, width, 76, 16); // 繁體中文註解：繪製畫面下方的地點說明面板
    p.fill("#344b4d"); // 繁體中文註解：設定說明文字顏色
    p.textAlign(p.LEFT, p.TOP); // 繁體中文註解：設定說明文字靠左排列
    p.textSize(12); // 繁體中文註解：設定說明面板標題字級
    p.text(selectedStampIndex >= 0 ? stampPoints[selectedStampIndex].name : "主題島導覽", x + 18, y + 12); // 繁體中文註解：顯示選取地點或導覽標題
    p.fill("#627775"); // 繁體中文註解：設定詳細說明文字顏色
    p.textSize(11); // 繁體中文註解：設定詳細說明字級
    p.text(stampDescription, x + 18, y + 34, width - 36, 36); // 繁體中文註解：顯示地點說明、移動提示或完成訊息
    p.pop(); // 繁體中文註解：還原 p5.js 繪圖狀態
  }; // 繁體中文註解：結束地點說明繪製函式
  const updateCamera = () => { // 繁體中文註解：依照目前角度與距離更新攝影機
    const horizontal = cameraDistance * Math.cos(phi); // 繁體中文註解：計算攝影機水平投影距離
    camera.position.set(target.x + horizontal * Math.sin(theta), target.y + cameraDistance * Math.sin(phi), target.z + horizontal * Math.cos(theta)); // 繁體中文註解：設定右上方斜俯視的攝影機位置
    camera.lookAt(target); // 繁體中文註解：讓攝影機持續看向場景中心
    camera.updateProjectionMatrix(); // 繁體中文註解：更新正交投影矩陣
  }; // 繁體中文註解：結束攝影機更新函式
  const updateLighting = () => { // 繁體中文註解：依照介面切換日光或夕陽照明
    scene.background.set(warmLight ? "#f8e7c9" : "#c8eff4"); // 繁體中文註解：切換場景天空底色
    scene.fog.color.set(warmLight ? "#f8e7c9" : "#c8eff4"); // 繁體中文註解：同步切換遠景霧色
    scene.getObjectByName("sun").color.set(warmLight ? "#ffd39a" : "#fff3dc"); // 繁體中文註解：切換主光源色溫
    scene.getObjectByName("sun").intensity = warmLight ? 2.15 : 2.5; // 繁體中文註解：微調主光源強度
    scene.getObjectByName("fill").intensity = warmLight ? 1.1 : 1.35; // 繁體中文註解：調整環境補光強度
  }; // 繁體中文註解：結束照明更新函式
  p.setup = () => { // 繁體中文註解：初始化 Three.js 場景與 p5.js 操作層
    const canvas = p.createCanvas(p.windowWidth, p.windowHeight); // 繁體中文註解：建立覆蓋全螢幕的 p5.js 操作畫布
    canvas.addClass("p5Canvas"); // 繁體中文註解：套用介面畫布專用樣式
    p.pixelDensity(1); // 繁體中文註解：限制介面畫布像素密度以維持效能
    scene = new THREE.Scene(); // 繁體中文註解：建立 Three.js 3D 場景
    scene.background = new THREE.Color("#c8eff4"); // 繁體中文註解：設定淡藍色水天背景
    scene.fog = new THREE.Fog("#c8eff4", 28, 62); // 繁體中文註解：加入淡色遠景霧化效果
    target = new THREE.Vector3(0, 2.2, 0); // 繁體中文註解：調整觀察中心讓五座平台避開操作卡片
    const aspect = p.windowWidth / p.windowHeight; // 繁體中文註解：取得視窗長寬比例
    camera = new THREE.OrthographicCamera(-22.5 * aspect, 22.5 * aspect, 22.5, -22.5, 0.1, 100); // 繁體中文註解：建立正交攝影機以完整呈現更大的五座島
    raycaster = new THREE.Raycaster(); // 繁體中文註解：建立滑鼠地面點擊所需的射線投射器
    mouseNdc = new THREE.Vector2(); // 繁體中文註解：建立滑鼠標準裝置座標向量
    updateCamera(); // 繁體中文註解：套用攝影機初始右上方斜俯角度
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); // 繁體中文註解：建立平滑抗鋸齒 WebGL 渲染器
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 繁體中文註解：控制高解析螢幕的渲染像素密度
    renderer.setSize(p.windowWidth, p.windowHeight); // 繁體中文註解：設定 Three.js 畫布尺寸
    renderer.shadowMap.enabled = true; // 繁體中文註解：啟用場景柔和陰影
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 繁體中文註解：使用柔化陰影演算法
    renderer.outputColorSpace = THREE.SRGBColorSpace; // 繁體中文註解：使用正確的 sRGB 顏色空間
    renderer.toneMapping = THREE.ACESFilmicToneMapping; // 繁體中文註解：以電影色調映射柔化亮部
    renderer.toneMappingExposure = 1.15; // 繁體中文註解：調整整體畫面曝光
    sceneElement.appendChild(renderer.domElement); // 繁體中文註解：將 Three.js 畫布加入頁面容器
    const ambient = new THREE.HemisphereLight("#ffffff", "#7dabb0", 2.1); // 繁體中文註解：建立天空與水面反射的環境光
    scene.add(ambient); // 繁體中文註解：加入柔和半球環境光
    const sun = new THREE.DirectionalLight("#fff3dc", 2.5); // 繁體中文註解：建立模擬日光的方向光
    sun.name = "sun"; // 繁體中文註解：標記主光源以供介面切換色調
    sun.position.set(-8, 15, 10); // 繁體中文註解：從左上方照亮平台與樹木
    sun.castShadow = true; // 繁體中文註解：讓主光源產生立體陰影
    sun.shadow.mapSize.set(2048, 2048); // 繁體中文註解：設定陰影貼圖解析度
    sun.shadow.camera.left = -28; // 繁體中文註解：擴大陰影攝影機左界涵蓋主題島
    sun.shadow.camera.right = 28; // 繁體中文註解：擴大陰影攝影機右界涵蓋主題島
    sun.shadow.camera.top = 28; // 繁體中文註解：擴大陰影攝影機上界涵蓋高山景物
    sun.shadow.camera.bottom = -28; // 繁體中文註解：擴大陰影攝影機下界涵蓋前排平台
    sun.shadow.bias = -0.00025; // 繁體中文註解：減少陰影表面瑕疵
    scene.add(sun); // 繁體中文註解：加入主方向光
    const fill = new THREE.DirectionalLight("#c9f2f2", 1.35); // 繁體中文註解：建立淡藍色水面補光
    fill.name = "fill"; // 繁體中文註解：標記輔助光源以供介面調整
    fill.position.set(10, 8, -8); // 繁體中文註解：從場景右後方提供補光
    scene.add(fill); // 繁體中文註解：加入補光
    const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), makeMaterial("#9cdae3", 0.38)); // 繁體中文註解：建立淡藍色寬廣水面
    water.rotation.x = -Math.PI / 2; // 繁體中文註解：將平面轉為水平水面
    water.position.y = -0.08; // 繁體中文註解：將水面放在浮台下方
    water.receiveShadow = true; // 繁體中文註解：讓水面接收浮台與設施的柔和陰影
    scene.add(water); // 繁體中文註解：將水面加入場景
    createWaterActivity(); // 繁體中文註解：在五座島外的水面安排划船者與海豚
    platforms.forEach((platform, index) => createPlatform(platform.x, platform.z, index)); // 繁體中文註解：依前後排位置建立五座平台及休憩設施
    bridgeConnections.forEach(([fromIndex, toIndex]) => createBridge(platforms[fromIndex], platforms[toIndex])); // 繁體中文註解：建立前後排與同排島嶼間的七座欄杆橋
    createStampMarkers(); // 繁體中文註解：在五座主題島上放置橘色集章圓圈
    updateStampPanel(); // 繁體中文註解：初始化五座島嶼的未集章狀態
    buildWalkableGrid(); // 繁體中文註解：依平台、橋樑、樹木與建築建立可行走尋路網格
    previousFrameTime = p.millis() / 1000; // 繁體中文註解：初始化角色移動計時
    updateLighting(); // 繁體中文註解：套用初始日光照明設定
    initializeCharacterPreview(); // 繁體中文註解：建立角色設定表單專用的 3D 預覽
    updateCharacterPreview(); // 繁體中文註解：以目前預設選項顯示角色預覽
    p.noStroke(); // 繁體中文註解：移除 p5.js 介面圖形外框
  }; // 繁體中文註解：結束場景初始化
  p.draw = () => { // 繁體中文註解：持續渲染 3D 場景與 p5.js 操作介面
    const currentTime = p.millis() / 1000; // 繁體中文註解：取得目前動畫時間
    const deltaTime = Math.min(0.05, Math.max(0, currentTime - previousFrameTime)); // 繁體中文註解：限制每影格移動時間避免角色跳躍
    previousFrameTime = currentTime; // 繁體中文註解：記錄本影格時間供下次計算
    if (playerAvatar) { if (activeQuizIndex < 0 && !certificateVisible && characterSetup.hidden) { const keyboardDirection = getKeyboardDirection(); if (keyboardDirection) movePlayerFromKeyboard(keyboardDirection, deltaTime); else movePlayer(deltaTime); } else setPlayerWalking(false); moveCameraTowardPlayer(deltaTime); if (companionAvatar) companionAvatar.position.y = 0.02 + Math.sin(currentTime * 5) * 0.035; } // 繁體中文註解：角色設定、測驗與證書期間暫停主角移動
    updateRemotePlayerModels(); // 繁體中文註解：平滑更新同房遠端角色的位置
    if (MP && MP.joined && playerAvatar) MP.move(playerAvatar.position.x, playerAvatar.position.z, playerAvatar.rotation.y); // 繁體中文註解：透過官方 MP API 回報本機角色位置
    animateWalk(currentTime); // 繁體中文註解：更新所有遊客的手腳正弦步行動畫
    animateChatBubbles(currentTime); // 繁體中文註解：更新櫻花島對話泡泡浮動效果
    animateWaterActivity(currentTime); // 繁體中文註解：更新三艘小船的划行與海豚躍水
    animateCraftSnow(currentTime, deltaTime); // 繁體中文註解：更新手作島持續飄落的雪花
    renderer.render(scene, camera); // 繁體中文註解：繪製 Three.js 立體場景
    p.clear(); // 繁體中文註解：清除介面畫布但保留透明背景
    uiScale = Math.min(1, Math.max(0.72, p.width / 260)); // 繁體中文註解：只在螢幕窄於資訊卡時縮小介面
    uiXOffset = p.width <= 520 ? 10 : 20; // 繁體中文註解：與集章框在各螢幕尺寸維持左緣對齊
    uiYOffset = stampPanel.getBoundingClientRect().bottom + 10; // 繁體中文註解：將資訊卡放到集章框下方並保留間距
    gameControls.style.top = `${uiYOffset + 122 * uiScale}px`; // 繁體中文註解：將角色設定按鈕收進資訊卡下方
    gameControls.style.left = `${uiXOffset + (uiCardWidth - 200) / 2 * uiScale}px`; // 繁體中文註解：將角色設定與音樂按鈕群組置中於資訊卡
    gameControls.style.right = "auto"; // 繁體中文註解：改由左側位置對齊資訊卡
    gameControls.style.transform = `scale(${uiScale})`; // 繁體中文註解：同步縮放 HTML 按鈕與資訊卡
    gameControls.style.transformOrigin = "top left"; // 繁體中文註解：縮放時固定對齊資訊卡左上側
    drawStampLabels(); // 繁體中文註解：先繪製地圖標籤，避免它們遮住集章框下方的資訊卡
    p.push(); // 繁體中文註解：保存 p5.js 繪圖狀態
    p.translate(uiXOffset, uiYOffset); // 繁體中文註解：設定操作卡片的縮放原點
    p.scale(uiScale); // 繁體中文註解：依照視窗寬度縮放卡片與文字
    p.translate(-20, -20); // 繁體中文註解：維持操作卡片左上角的位置
    p.fill(255, 250, 239, 248); // 繁體中文註解：用不透明度較高的暖白資訊卡背景遮住底圖標籤
    p.rect(20, 20, uiCardWidth, playerAvatar ? 158 : 148, 16); // 繁體中文註解：將資訊卡放在集章框下方並與底部說明區分開
    p.fill(48, 78, 77); // 繁體中文註解：設定標題文字顏色
    p.textAlign(p.LEFT, p.TOP); // 繁體中文註解：設定文字從左上角排列
    p.textStyle(p.BOLD); // 繁體中文註解：讓資訊卡標題比照集章框標題
    p.textSize(12); // 繁體中文註解：讓標題字級比照集章框
    p.text("水上綠洲", 32, 30); // 繁體中文註解：顯示場景名稱
    p.fill(79, 111, 108); // 繁體中文註解：設定操作提示文字顏色
    p.textStyle(p.NORMAL); // 繁體中文註解：讓操作提示比照集章框項目文字
    p.textSize(10); // 繁體中文註解：讓提示字級比照集章框項目
    p.text("方向鍵移動・點擊前往", 32, 50); // 繁體中文註解：提示鍵盤與滑鼠移動方式
    p.text("左鍵拖曳旋轉・俯視角 15°–50°", 32, 65); // 繁體中文註解：提示左鍵旋轉與俯視角範圍
    p.text("滾輪縮放", 32, 78); // 繁體中文註解：提示攝影機滾輪縮放方式
    p.fill(233, 190, 70); // 繁體中文註解：設定重置按鈕底色
    p.rect(32, 92, 96, 30, 9); // 繁體中文註解：繪製重置視角按鈕
    p.fill(56, 70, 63); // 繁體中文註解：設定按鈕文字顏色
    p.textAlign(p.CENTER, p.CENTER); // 繁體中文註解：讓按鈕文字置中
    p.textSize(10); // 繁體中文註解：讓按鈕文字維持集章框項目的字級
    p.text("重置視角", 80, 107); // 繁體中文註解：顯示重置視角按鈕標籤
    p.fill(warmLight ? 240 : 126, warmLight ? 171 : 205, warmLight ? 113 : 196); // 繁體中文註解：依照光色模式設定切換按鈕顏色
    p.rect(134, 92, 94, 30, 9); // 繁體中文註解：繪製日光與夕陽切換按鈕
    p.fill(56, 70, 63); // 繁體中文註解：設定光色按鈕文字顏色
    p.text(warmLight ? "切換日光" : "切換夕陽", 181, 107); // 繁體中文註解：顯示目前可切換的光色模式
    p.pop(); // 繁體中文註解：還原 p5.js 繪圖狀態
    drawPlayerName(); // 繁體中文註解：在主角頭頂繪製玩家設定的名稱
    drawRemotePlayerNames(); // 繁體中文註解：在同房遠端角色頭頂繪製名稱
    drawStampDescription(); // 繁體中文註解：在畫面下方更新地點說明或完成訊息
  }; // 繁體中文註解：結束每幀繪製函式
  p.mousePressed = () => { // 繁體中文註解：處理介面按鈕點擊與場景拖曳
    if (p.mouseButton !== p.LEFT) { dragging = false; return; } // 繁體中文註解：僅以滑鼠左鍵操作場景與攝影機
    if (!playerAvatar) { dragging = false; return; } // 繁體中文註解：完成角色設定前不接受場景操作
    if (activeQuizIndex >= 0 || certificateVisible) { dragging = false; return; } // 繁體中文註解：測驗或證書開啟時鎖定場景點擊
    const uiX = 20 + (p.mouseX - uiXOffset) / uiScale; // 繁體中文註解：將縮放後的滑鼠水平座標換算回卡片座標
    const uiY = 20 + (p.mouseY - uiYOffset) / uiScale; // 繁體中文註解：將縮放後的滑鼠垂直座標換算回卡片座標
    if (uiX >= 20 && uiX <= 20 + uiCardWidth && uiY >= 20 && uiY <= (playerAvatar ? 178 : 168)) { // 繁體中文註解：檢查指標是否位於集章框下方的操作卡片
      if (uiY >= 92 && uiY <= 122 && uiX >= 32 && uiX <= 128) { theta = 0.72; phi = 0.78; cameraDistance = 22; camera.zoom = 1; target.set(playerAvatar.position.x, 2.2, playerAvatar.position.z); updateCamera(); } // 繁體中文註解：點擊按鈕時重設視角、縮放並對準導覽角色
      if (uiY >= 92 && uiY <= 122 && uiX >= 134 && uiX <= 228) { warmLight = !warmLight; updateLighting(); } // 繁體中文註解：點擊按鈕切換日光或夕陽色調
      dragging = false; // 繁體中文註解：避免在操作卡片上拖曳場景
      return; // 繁體中文註解：結束介面按鈕點擊處理
    } // 繁體中文註解：結束操作卡片範圍判斷
    if ((p.mouseX >= 20 && p.mouseX <= 210 && p.mouseY >= 20 && p.mouseY <= 82) || (p.mouseY >= p.height - 94 && p.mouseY <= p.height - 18)) { dragging = false; return; } // 繁體中文註解：避免點擊進度或說明卡片時誤操作場景
    for (const hit of stampLabelHits) { if (p.mouseX >= hit.x && p.mouseX <= hit.x + hit.width && p.mouseY >= hit.y && p.mouseY <= hit.y + hit.height) { dragging = false; beginStampRoute(hit.stampIndex); return; } } // 繁體中文註解：點擊白色地標標籤後啟動導覽角色
    dragging = true; // 繁體中文註解：開始拖曳旋轉攝影機
    cameraDragMoved = false; // 繁體中文註解：等待判斷本次操作是否為攝影機拖曳
  }; // 繁體中文註解：結束滑鼠按下事件處理
  p.keyPressed = () => { if (p.keyCode === p.UP_ARROW || p.keyCode === p.DOWN_ARROW || p.keyCode === p.LEFT_ARROW || p.keyCode === p.RIGHT_ARROW) return false; }; // 繁體中文註解：攔截方向鍵預設捲動畫面行為
  p.mouseDragged = () => { // 繁體中文註解：使用滑鼠拖曳環繞場景
    if (!dragging || p.mouseButton !== p.LEFT) return; // 繁體中文註解：只在左鍵有效拖曳時更新攝影機
    if (p.movedX !== 0 || p.movedY !== 0) cameraDragMoved = true; // 繁體中文註解：記錄滑鼠移動以區分點擊與拖曳
    theta -= p.movedX * 0.008; // 繁體中文註解：依水平位移更新攝影機環繞角度
    phi = THREE.MathUtils.clamp(phi + p.movedY * 0.006, minCameraElevation, maxCameraElevation); // 繁體中文註解：依垂直位移調整並限制俯視角於 15 至 50 度
    updateCamera(); // 繁體中文註解：即時更新攝影機視角
  }; // 繁體中文註解：結束滑鼠拖曳事件處理
  p.mouseReleased = () => { // 繁體中文註解：放開滑鼠時停止旋轉，無拖曳時處理地面點擊
    if (dragging && !cameraDragMoved && p.mouseButton === p.LEFT) handleGroundClick(); // 繁體中文註解：左鍵單擊平台或橋面時仍可設定角色目的地
    dragging = false; // 繁體中文註解：停止攝影機旋轉
  }; // 繁體中文註解：結束滑鼠放開事件處理
  p.mouseWheel = (event) => { // 繁體中文註解：使用滾輪縮放場景
    if (!quizModal.hidden || !certificateModal.hidden || !characterSetup.hidden) return; // 繁體中文註解：對話視窗開啟時保留滑鼠滾輪供內容上下捲動
    camera.zoom = THREE.MathUtils.clamp(camera.zoom * Math.exp(-event.delta * 0.001), 0.72, 4.2); // 繁體中文註解：以滑鼠滾輪放大或縮小正交攝影機畫面
    updateCamera(); // 繁體中文註解：套用新的攝影機距離
    return false; // 繁體中文註解：阻止頁面因滾輪而捲動
  }; // 繁體中文註解：結束滾輪縮放事件處理
  p.windowResized = () => { // 繁體中文註解：視窗尺寸改變時同步調整畫布
    p.resizeCanvas(p.windowWidth, p.windowHeight); // 繁體中文註解：更新 p5.js 操作畫布尺寸
    const aspect = p.windowWidth / p.windowHeight; // 繁體中文註解：重新計算視窗長寬比例
    camera.left = -22.5 * aspect; // 繁體中文註解：更新正交攝影機左側視錐
    camera.right = 22.5 * aspect; // 繁體中文註解：更新正交攝影機右側視錐
    camera.top = 22.5; // 繁體中文註解：維持正交攝影機上界
    camera.bottom = -22.5; // 繁體中文註解：維持正交攝影機下界
    updateCamera(); // 繁體中文註解：更新攝影機投影矩陣
    renderer.setSize(p.windowWidth, p.windowHeight); // 繁體中文註解：更新 Three.js 渲染畫布尺寸
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 繁體中文註解：維持適當的高解析度顯示
    resizeCharacterPreview(); // 繁體中文註解：同步調整角色預覽畫布大小
  }; // 繁體中文註解：結束視窗尺寸變更處理
  const disposeAvatarModel = (avatar) => { // 繁體中文註解：釋放替換主角及同行動物時使用的 Three.js 資源
    const geometries = new Set(); // 繁體中文註解：避免重複釋放共用幾何
    const materials = new Set(); // 繁體中文註解：避免重複釋放共用材質
    avatar.traverse((object) => { if (object.geometry) geometries.add(object.geometry); if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) => materials.add(material)); }); // 繁體中文註解：收集主角與同行動物模型資源
    if (avatar.parent) avatar.parent.remove(avatar); // 繁體中文註解：先將舊模型從場景中移除
    geometries.forEach((geometry) => geometry.dispose()); // 繁體中文註解：釋放舊模型幾何
    materials.forEach((material) => material.dispose()); // 繁體中文註解：釋放舊模型材質
  }; // 繁體中文註解：結束角色模型資源釋放
  const normalizeRemoteAppearance = (appearance) => { // 繁體中文註解：只接受安全且支援的遠端角色外觀資料
    if (!appearance || typeof appearance !== "object" || Array.isArray(appearance)) return null; // 繁體中文註解：拒絕非物件或陣列外觀資料
    if (!outfitChoices.includes(appearance.outfit) || !["short", "long"].includes(appearance.hairStyle) || !/^#[0-9a-f]{6}$/i.test(appearance.hairColor) || typeof appearance.backpack !== "boolean") return null; // 繁體中文註解：驗證服裝、髮型、髮色與背包欄位
    return { outfit: appearance.outfit, hairStyle: appearance.hairStyle, hairColor: appearance.hairColor, backpack: appearance.backpack }; // 繁體中文註解：回傳僅包含允許欄位的外觀資料
  }; // 繁體中文註解：結束遠端角色外觀驗證
  const applyRemoteAppearance = (remote) => { // 繁體中文註解：依照玩家外觀資料建立遠端角色模型
    const savedAppearance = remotePlayerAppearances.get(remote.id); // 繁體中文註解：讀取玩家額外同步的角色外觀
    const outfitIndex = Number.isInteger(remote.look) ? Math.abs(remote.look) % outfitChoices.length : 0; // 繁體中文註解：以伺服器角色編號提供外觀備援
    const appearance = savedAppearance || { outfit: outfitChoices[outfitIndex], hairStyle: "short", hairColor: "#49382f", backpack: false }; // 繁體中文註解：外觀訊息尚未到達時使用安全預設值
    const colors = outfitColors[appearance.outfit]; // 繁體中文註解：取得所選服裝的主色與裝飾色
    remote.avatar = makeChibi({ x: remote.targetX, z: remote.targetZ, shirtColor: colors[0], outfitAccent: colors[1], hairColor: appearance.hairColor, hairStyle: appearance.hairStyle, outfit: appearance.outfit, backpack: appearance.backpack, scale: 0.72, animate: false }); // 繁體中文註解：建立不加入本機動畫清單的遠端角色
    remote.avatar.rotation.y = remote.targetR; // 繁體中文註解：套用遠端角色面向
  }; // 繁體中文註解：結束遠端角色模型建立
  const syncRemotePlayers = (players) => { // 繁體中文註解：依伺服器清單更新遠端玩家模型與面板
    if (!Array.isArray(players)) return; // 繁體中文註解：忽略格式錯誤的玩家清單
    const onlineIds = new Set(); // 繁體中文註解：記錄本次仍在線上的遠端玩家識別碼
    multiplayerRoster.replaceChildren(); // 繁體中文註解：清除舊清單並重新呈現最新狀態
    multiplayerCount.textContent = String(players.length); // 繁體中文註解：顯示伺服器回報的同房人數
    for (const player of players) { // 繁體中文註解：逐一處理伺服器回報的玩家
      if (!player || typeof player.id !== "string" || typeof player.name !== "string") continue; // 繁體中文註解：略過缺少必要識別資料的玩家
      const item = document.createElement("li"); // 繁體中文註解：建立安全的玩家清單項目
      const completed = Number.isInteger(player.n) ? Math.max(0, Math.min(stampDefinitions.length, player.n)) : 0; // 繁體中文註解：限制顯示的已完成題數範圍
      item.textContent = `${player.name}${player.me ? "（我）" : ""}・${completed}/${stampDefinitions.length}${player.done ? "・完成" : ""}`; // 繁體中文註解：顯示玩家名稱與答題完成數量
      multiplayerRoster.appendChild(item); // 繁體中文註解：將玩家項目加入面板
      if (player.me) continue; // 繁體中文註解：本機玩家不另外建立遠端模型
      if (!Number.isFinite(player.x) || !Number.isFinite(player.z)) continue; // 繁體中文註解：略過無效的遠端座標
      onlineIds.add(player.id); // 繁體中文註解：標記玩家目前仍在線上
      let remote = remotePlayerModels.get(player.id); // 繁體中文註解：查找已建立的遠端角色
      if (!remote) { remote = { id: player.id, avatar: null, targetX: player.x, targetZ: player.z, targetR: 0, name: player.name, look: player.look }; remotePlayerModels.set(player.id, remote); } // 繁體中文註解：首次看見玩家時建立其同步狀態
      remote.targetX = player.x; // 繁體中文註解：更新遠端角色目標 X 座標
      remote.targetZ = player.z; // 繁體中文註解：更新遠端角色目標 Z 座標
      remote.targetR = Number.isFinite(player.r) ? player.r : 0; // 繁體中文註解：更新遠端角色面向角度
      remote.name = player.name; // 繁體中文註解：更新遠端角色名稱標籤
      remote.look = Number.isInteger(player.look) ? player.look : 0; // 繁體中文註解：更新伺服器角色編號
      if (!remote.avatar) applyRemoteAppearance(remote); // 繁體中文註解：首次同步時建立可見角色模型
    } // 繁體中文註解：結束玩家清單更新
    for (const [id, remote] of remotePlayerModels) { // 繁體中文註解：移除已離線玩家的場景模型
      if (!onlineIds.has(id)) { if (remote.avatar) disposeAvatarModel(remote.avatar); remotePlayerModels.delete(id); remotePlayerAppearances.delete(id); } // 繁體中文註解：釋放離線玩家模型與外觀快取
    } // 繁體中文註解：結束離線玩家清理
  }; // 繁體中文註解：結束遠端玩家同步
  const updateRemotePlayerModels = () => { // 繁體中文註解：平滑插值遠端玩家的位置
    for (const remote of remotePlayerModels.values()) { // 繁體中文註解：逐一更新已在線上的遠端角色
      if (!remote.avatar) continue; // 繁體中文註解：略過尚未建立模型的玩家
      remote.avatar.position.x += (remote.targetX - remote.avatar.position.x) * 0.28; // 繁體中文註解：平滑追蹤遠端 X 座標
      remote.avatar.position.z += (remote.targetZ - remote.avatar.position.z) * 0.28; // 繁體中文註解：平滑追蹤遠端 Z 座標
      remote.avatar.rotation.y = remote.targetR; // 繁體中文註解：同步遠端角色面向
    } // 繁體中文註解：結束遠端角色位置更新
  }; // 繁體中文註解：結束遠端玩家插值
  const reportMultiplayerProgress = () => { // 繁體中文註解：將五島作答完成數同步到老師伺服器
    if (!MP || !MP.joined) return; // 繁體中文註解：未加入多人房間時不回報進度
    const completed = answersByStamp.filter((answer) => answer !== null).length; // 繁體中文註解：計算已送出答案的島嶼數量
    const firstSubmission = firstSubmissionByStamp.filter(Boolean).length; // 繁體中文註解：計算首次送出答案的島嶼數量
    MP.progress(completed, firstSubmission); // 繁體中文註解：透過官方 MP API 回報作答進度
  }; // 繁體中文註解：結束多人答題進度回報
  const sharePlayerAppearance = () => { // 繁體中文註解：透過官方自訂訊息同步本機角色外觀
    if (MP && MP.joined) MP.send("appearance", { outfit: selectedOutfit, hairStyle: selectedHairStyle, hairColor: selectedHairColor, backpack: selectedBackpack }); // 繁體中文註解：僅傳送已驗證的角色設定欄位
  }; // 繁體中文註解：結束角色外觀同步
  const startMultiplayer = (name) => { // 繁體中文註解：使用老師提供的 MP API 加入班級共用房間
    if (!MP || typeof MP.connect !== "function") { multiplayerStatus.textContent = "多人連線工具無法使用，請重新整理頁面。"; multiplayerStatus.classList.add("is-error"); return; } // 繁體中文註解：工具載入失敗時明確提示且不假裝已連線
    const look = Math.max(0, outfitChoices.indexOf(selectedOutfit)); // 繁體中文註解：將本機服裝對應成伺服器角色外觀編號
    if (!multiplayerStarted) { multiplayerStarted = true; connectedPlayerName = name; MP.connect(SERVER_URL, { name, look, room: "" }); return; } // 繁體中文註解：首次開始遊戲時連入老師伺服器的預設班級房間
    if (name !== connectedPlayerName) { connectedPlayerName = name; MP.rename(name); return; } // 繁體中文註解：修改名稱時透過 MP API 重新加入房間
    if (MP.joined) { sharePlayerAppearance(); reportMultiplayerProgress(); } // 繁體中文註解：外觀設定變更時同步造型與目前進度
  }; // 繁體中文註解：結束多人連線啟動
  if (MP) { // 繁體中文註解：僅在官方多人工具成功載入時註冊事件
    MP.on("status", (state, message) => { multiplayerStatus.textContent = message || state; multiplayerStatus.classList.toggle("is-online", state === "online"); multiplayerStatus.classList.toggle("is-offline", state === "offline"); multiplayerStatus.classList.toggle("is-error", state === "error"); const canChat = state === "online" && MP.joined; multiplayerChatInput.disabled = !canChat; multiplayerChatForm.querySelector("button").disabled = !canChat; }); // 繁體中文註解：更新連線提示與聊天輸入可用狀態
    MP.on("welcome", () => { sharePlayerAppearance(); MP.send("appearance-request", {}); reportMultiplayerProgress(); }); // 繁體中文註解：加入成功後同步外觀、詢問既有玩家並回報進度
    MP.on("players", syncRemotePlayers); // 繁體中文註解：依官方玩家清單同步遠端角色與同房名單
    MP.on("chat", (message) => { const line = document.createElement("p"); line.textContent = `${message.sys ? "系統" : message.name || "玩家"}：${message.text || ""}`; multiplayerChat.appendChild(line); while (multiplayerChat.childElementCount > 40) multiplayerChat.firstElementChild.remove(); multiplayerChat.scrollTop = multiplayerChat.scrollHeight; }); // 繁體中文註解：以純文字安全顯示聊天與系統訊息
    MP.onMessage("appearance", (data, sender) => { const appearance = normalizeRemoteAppearance(data); if (!appearance || typeof sender !== "string" || sender === MP.me) return; remotePlayerAppearances.set(sender, appearance); const remote = remotePlayerModels.get(sender); if (remote) { if (remote.avatar) disposeAvatarModel(remote.avatar); applyRemoteAppearance(remote); } }); // 繁體中文註解：接收並驗證其他玩家的造型自訂訊息
    MP.onMessage("appearance-request", (_data, sender) => { if (typeof sender === "string" && sender !== MP.me) sharePlayerAppearance(); }); // 繁體中文註解：新玩家加入時回傳目前造型供其建立遠端角色
  } // 繁體中文註解：結束多人事件註冊
  multiplayerChatForm.addEventListener("submit", (event) => { // 繁體中文註解：將聊天文字送到同房玩家
    event.preventDefault(); // 繁體中文註解：避免聊天表單重新載入頁面
    const text = multiplayerChatInput.value.trim(); // 繁體中文註解：移除訊息前後空白
    if (!text || !MP || !MP.joined) return; // 繁體中文註解：沒有文字或未連線時不送出訊息
    MP.chat(text); // 繁體中文註解：透過官方 MP API 廣播聊天文字
    multiplayerChatInput.value = ""; // 繁體中文註解：送出後清空輸入欄位
  }); // 繁體中文註解：結束聊天表單處理
  const readCharacterAppearance = (formData = new FormData(characterForm)) => { // 繁體中文註解：驗證角色髮型、髮色、服裝、背包與寵物選項
    const companionValue = String(formData.get("companion") || ""); // 繁體中文註解：讀取同行寵物選項
    const requestedOutfit = String(formData.get("outfit") || ""); // 繁體中文註解：讀取穿著選項
    const requestedHairColor = String(formData.get("hairColor") || ""); // 繁體中文註解：讀取頭髮顏色
    return {
      companionChoice: ["dog", "cat", "rabbit", "none"].includes(companionValue) ? companionValue : "none",
      hairChoice: formData.get("hairStyle") === "long" ? "long" : "short",
      hairColor: /^#[0-9a-f]{6}$/i.test(requestedHairColor) ? requestedHairColor : selectedHairColor,
      outfitChoice: outfitChoices.includes(requestedOutfit) ? requestedOutfit : "cotton-apron",
      backpack: formData.has("backpack")
    }; // 繁體中文註解：回傳經驗證的角色造型設定
  }; // 繁體中文註解：結束角色外觀選項驗證
  const initializeCharacterPreview = () => { // 繁體中文註解：建立角色預覽專用場景、相機與燈光
    previewScene = new THREE.Scene(); // 繁體中文註解：建立獨立的角色預覽場景
    previewScene.background = new THREE.Color("#f7f1e4"); // 繁體中文註解：設定與角色表單一致的暖色背景
    previewCamera = new THREE.PerspectiveCamera(28, 1, 0.1, 50); // 繁體中文註解：建立適合小型角色預覽的透視相機
    previewCamera.position.set(0, 3.2, 8); // 繁體中文註解：從角色正前方略高處觀察造型
    previewCamera.lookAt(0, 1.8, 0); // 繁體中文註解：將預覽焦點對準角色身體
    previewRenderer = new THREE.WebGLRenderer({ canvas: characterPreviewCanvas, antialias: true }); // 繁體中文註解：將獨立 Three.js 渲染器連接到預覽畫布
    previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 繁體中文註解：控制預覽畫布解析度以兼顧效能
    previewRenderer.outputColorSpace = THREE.SRGBColorSpace; // 繁體中文註解：讓預覽顏色與主場景使用相同色彩空間
    previewRenderer.toneMapping = THREE.ACESFilmicToneMapping; // 繁體中文註解：讓預覽角色與主場景使用一致的亮部映射
    previewRenderer.toneMappingExposure = 1.15; // 繁體中文註解：讓角色預覽亮度接近遊戲場景
    previewScene.add(new THREE.HemisphereLight("#ffffff", "#92785d", 1.4)); // 繁體中文註解：為預覽角色提供柔和環境光
    const previewLight = new THREE.DirectionalLight("#fff2d7", 1.8); // 繁體中文註解：建立角色預覽主光源
    previewLight.position.set(-3, 5, 6); // 繁體中文註解：從角色左前上方照亮造型
    previewScene.add(previewLight); // 繁體中文註解：加入預覽主光源
    resizeCharacterPreview(); // 繁體中文註解：依畫布實際尺寸設定預覽視錐
  }; // 繁體中文註解：結束角色預覽場景初始化
  const resizeCharacterPreview = () => { // 繁體中文註解：依表單預覽畫布尺寸更新相機與渲染器
    if (!previewRenderer || !previewCamera) return; // 繁體中文註解：預覽場景尚未初始化時不執行尺寸更新
    const width = characterPreviewCanvas.clientWidth; // 繁體中文註解：取得預覽畫布顯示寬度
    const height = characterPreviewCanvas.clientHeight; // 繁體中文註解：取得預覽畫布顯示高度
    if (!width || !height) return; // 繁體中文註解：略過尚未完成版面配置的畫布
    previewCamera.aspect = width / height; // 繁體中文註解：依畫布比例調整透視相機
    previewCamera.updateProjectionMatrix(); // 繁體中文註解：套用新的預覽視錐
    previewRenderer.setSize(width, height, false); // 繁體中文註解：同步預覽 WebGL 畫布尺寸而不改變 CSS
    if (previewGroup) previewRenderer.render(previewScene, previewCamera); // 繁體中文註解：重新繪製目前角色預覽
  }; // 繁體中文註解：結束角色預覽畫布尺寸更新
  const updateCharacterPreview = () => { // 繁體中文註解：依表單選項即時重建角色預覽
    if (!previewScene || !previewRenderer) return; // 繁體中文註解：預覽場景尚未初始化時不執行更新
    const appearance = readCharacterAppearance(); // 繁體中文註解：取得並驗證目前表單外觀選項
    if (previewGroup) disposeAvatarModel(previewGroup); // 繁體中文註解：釋放前一組預覽模型資源
    previewGroup = new THREE.Group(); // 繁體中文註解：建立承載主角與寵物的預覽群組
    previewScene.add(previewGroup); // 繁體中文註解：將預覽群組加入獨立場景
    const colors = outfitColors[appearance.outfitChoice]; // 繁體中文註解：取得所選服裝的上衣與配件色彩
    const description = outfitDescriptions[appearance.outfitChoice]; // 繁體中文註解：取得所選服裝的風格與穿搭說明
    makeChibi({ parent: previewGroup, animate: false, shirtColor: colors[0], outfitAccent: colors[1], hairColor: appearance.hairColor, hairStyle: appearance.hairChoice, outfit: appearance.outfitChoice, backpack: appearance.backpack, scale: 0.84 }); // 繁體中文註解：建立與遊戲主角相同比例的預覽模型
    createCompanion(appearance.companionChoice, previewGroup); // 繁體中文註解：依寵物選擇同步預覽同行夥伴
    outfitStyleTag.textContent = description.tag; // 繁體中文註解：更新服裝風格標籤
    outfitScene.textContent = description.scene; // 繁體中文註解：更新適合穿著的情境
    outfitNote.textContent = description.note; // 繁體中文註解：更新簡短穿搭註記
    previewRenderer.render(previewScene, previewCamera); // 繁體中文註解：立即繪製最新角色外觀
    outfitPreview.classList.remove("is-changing"); // 繁體中文註解：清除前次服裝過場狀態
    void outfitPreview.offsetWidth; // 繁體中文註解：重新計算版面以重新播放切換動畫
    outfitPreview.classList.add("is-changing"); // 繁體中文註解：播放淡入與微縮放服裝預覽過場
  }; // 繁體中文註解：結束即時角色預覽更新
  const updateMusicToggleButton = () => { // 繁體中文註解：依照背景音樂播放狀態更新按鈕文字
    const isPlaying = !backgroundMusic.paused; // 繁體中文註解：確認背景音樂目前是否正在播放
    musicToggleButton.textContent = isPlaying ? "關閉音樂" : "開啟音樂"; // 繁體中文註解：顯示按下按鈕後可執行的音樂操作
    musicToggleButton.setAttribute("aria-pressed", String(isPlaying)); // 繁體中文註解：提供螢幕閱讀器可辨識的開關狀態
  }; // 繁體中文註解：結束音樂按鈕狀態更新
  const playBackgroundMusic = () => { // 繁體中文註解：開始並循環播放背景音樂
    backgroundMusic.play().then(updateMusicToggleButton).catch((error) => { updateMusicToggleButton(); stampDescription = "背景音樂無法自動播放，請確認瀏覽器的音訊設定。"; console.error("背景音樂播放失敗：", error); }); // 繁體中文註解：同步按鈕狀態，播放失敗時顯示提示並記錄錯誤
  }; // 繁體中文註解：結束背景音樂播放
  const toggleBackgroundMusic = () => { // 繁體中文註解：切換背景音樂播放或暫停
    if (backgroundMusic.paused) { playBackgroundMusic(); return; } // 繁體中文註解：音樂暫停時重新播放
    backgroundMusic.pause(); // 繁體中文註解：音樂播放時按下按鈕即可暫停
    updateMusicToggleButton(); // 繁體中文註解：更新音樂開關文字與可及性狀態
  }; // 繁體中文註解：結束音樂播放切換
  const openCharacterSettings = () => { // 繁體中文註解：開啟遊玩期間的角色設定表單
    if (!playerAvatar || activeQuizIndex >= 0 || certificateVisible) return; // 繁體中文註解：角色未建立或測驗及證書顯示時不開啟設定
    gameControls.hidden = true; // 繁體中文註解：編輯角色時隱藏右上角控制，避免覆蓋設定表單
    playerNameInput.value = playerDisplayName; // 繁體中文註解：載入目前角色名稱
    characterForm.elements.namedItem("companion").value = selectedCompanion; // 繁體中文註解：載入目前同行動物
    characterForm.querySelector(`input[name="hairStyle"][value="${selectedHairStyle}"]`).checked = true; // 繁體中文註解：載入目前髮型
    characterForm.elements.namedItem("hairColor").value = selectedHairColor; // 繁體中文註解：載入目前髮色
    characterForm.elements.namedItem("backpack").checked = selectedBackpack; // 繁體中文註解：載入目前背包設定
    characterForm.querySelector(`input[name="outfit"][value="${selectedOutfit}"]`).checked = true; // 繁體中文註解：載入目前穿著
    updateCharacterPreview(); // 繁體中文註解：顯示目前角色設定的預覽造型
    setupTitle.textContent = "角色設定"; // 繁體中文註解：切換為編輯模式標題
    setupDescription.textContent = "調整角色名稱、外觀與同行小動物。"; // 繁體中文註解：說明遊玩期間可修改的角色設定
    setupSubmit.textContent = "儲存設定"; // 繁體中文註解：將表單按鈕切換為儲存操作
    characterSetup.hidden = false; // 繁體中文註解：顯示角色設定表單
    playerNameInput.focus(); // 繁體中文註解：將鍵盤焦點放到角色名稱欄位
  }; // 繁體中文註解：結束角色設定表單開啟
  roleSettingsButton.addEventListener("click", openCharacterSettings); // 繁體中文註解：接上右上角角色設定按鈕
  musicToggleButton.addEventListener("click", toggleBackgroundMusic); // 繁體中文註解：接上資訊框內的音樂開關按鈕
  characterForm.addEventListener("change", updateCharacterPreview); // 繁體中文註解：選擇外觀、服裝或寵物時立即更新角色預覽
  characterForm.elements.namedItem("hairColor").addEventListener("input", updateCharacterPreview); // 繁體中文註解：拖動髮色選擇器時即時更新角色預覽
  characterForm.addEventListener("submit", (event) => { // 繁體中文註解：送出表單後建立或更新玩家主角與同行動物
    event.preventDefault(); // 繁體中文註解：避免表單送出造成頁面重新載入
    const firstSetup = !playerAvatar; // 繁體中文註解：判斷這次操作是首次建立還是遊玩期間修改
    const restarting = adventureRestartPending; // 繁體中文註解：辨識重玩後送出的新角色設定
    const formData = new FormData(characterForm); // 繁體中文註解：讀取玩家選擇的名稱與外觀選項
    const name = String(formData.get("playerName") || "").trim(); // 繁體中文註解：清除名稱前後空白
    if (!name) { playerNameInput.setCustomValidity("請輸入角色名稱。"); playerNameInput.reportValidity(); playerNameInput.setCustomValidity(""); return; } // 繁體中文註解：名稱空白時顯示明確驗證訊息且允許修正後重試
    playerNameInput.setCustomValidity(""); // 繁體中文註解：清除名稱欄位的自訂驗證訊息
    const appearance = readCharacterAppearance(formData); // 繁體中文註解：驗證本次角色外觀選項
    const companionChoice = appearance.companionChoice; // 繁體中文註解：讀取驗證後的寵物選項
    const hairChoice = appearance.hairChoice; // 繁體中文註解：讀取驗證後的髮型選項
    const outfitChoice = appearance.outfitChoice; // 繁體中文註解：讀取驗證後的服裝選項
    const startingPlatform = platforms[0]; // 繁體中文註解：取得玩家主角的起始島嶼
    const playerPosition = restarting ? new THREE.Vector3(startingPlatform.x + 2.0, 0.76, startingPlatform.z + 1.8) : playerAvatar ? playerAvatar.position.clone() : new THREE.Vector3(startingPlatform.x + 2.0, 0.76, startingPlatform.z + 1.8); // 繁體中文註解：重玩或首次設定時回到聖誕樹旁，編輯角色時保留原位置
    const playerRotation = restarting ? 0 : playerAvatar ? playerAvatar.rotation.y : 0; // 繁體中文註解：重玩時重設朝向，編輯時保留原朝向
    if (restarting) movementRoute = []; // 繁體中文註解：避免沿用上一輪尚未完成的移動路線
    if (playerAvatar) { const walkerIndex = walkers.indexOf(playerWalker); if (walkerIndex >= 0) walkers.splice(walkerIndex, 1); disposeAvatarModel(playerAvatar); } // 繁體中文註解：移除舊角色動畫與模型以避免重複顯示
    playerDisplayName = name.slice(0, 12); // 繁體中文註解：保存最多十二個字的角色名稱
    selectedCompanion = companionChoice; // 繁體中文註解：保存同行動物設定供後續編輯使用
    selectedHairStyle = hairChoice; // 繁體中文註解：保存髮型設定供後續編輯使用
    selectedHairColor = appearance.hairColor; // 繁體中文註解：保存髮色設定供後續編輯使用
    selectedOutfit = outfitChoice; // 繁體中文註解：保存穿著設定供後續編輯使用
    selectedBackpack = appearance.backpack; // 繁體中文註解：保存背包設定供後續編輯使用
    playerAvatar = makeChibi({ x: playerPosition.x, z: playerPosition.z, shirtColor: outfitColors[outfitChoice][0], outfitAccent: outfitColors[outfitChoice][1], hairColor: appearance.hairColor, hairStyle: hairChoice, outfit: outfitChoice, backpack: appearance.backpack, scale: 0.84 }); // 繁體中文註解：建立或更新旅人主角造型
    playerAvatar.rotation.y = playerRotation; // 繁體中文註解：保留角色設定前的面向
    playerWalker = walkers[walkers.length - 1]; // 繁體中文註解：取得主角的手腳關節動畫資料
    setPlayerWalking(movementRoute.length > 0); // 繁體中文註解：設定完成後沿用原本未走完的移動路線
    companionAvatar = createCompanion(companionChoice, playerAvatar); // 繁體中文註解：依選擇建立同行小動物或保持空值
    startMultiplayer(playerDisplayName); // 繁體中文註解：以角色名稱加入老師伺服器的同房遊戲
    if (firstSetup || restarting) { cameraFollowActive = false; target.set(0, 2.2, 0); theta = 0.72; phi = 0.78; cameraDistance = 22; camera.zoom = 1; updateCamera(); stampDescription = `歡迎「${playerDisplayName}」！先欣賞五島全景，再走進橘色印章圈完成測驗。`; } // 繁體中文註解：首次開始或重玩時回到五島全景並重設鏡頭
    else stampDescription = "角色設定已更新，繼續探索五座主題島吧！"; // 繁體中文註解：完成角色修改後提供確認訊息
    characterSetup.hidden = true; // 繁體中文註解：關閉角色設定畫面並開始遊戲
    gameControls.hidden = false; // 繁體中文註解：開始遊玩後顯示角色與音樂控制
    setupTitle.textContent = "設定你的旅程主角"; // 繁體中文註解：重設角色設定標題供下次開啟表單使用
    setupDescription.textContent = "準備好後，帶著主角一起探索五座主題島。"; // 繁體中文註解：重設初次設定說明
    setupSubmit.textContent = "開始探索"; // 繁體中文註解：重設表單按鈕標籤
    if (firstSetup) playBackgroundMusic(); // 繁體中文註解：在玩家開始探索的操作後啟動背景音樂
    adventureRestartPending = false; // 繁體中文註解：清除已完成的重玩標記
  }); // 繁體中文註解：結束玩家設定表單處理
  quizForm.addEventListener("submit", (event) => { // 繁體中文註解：確認答案後才發放該島紀念章
    event.preventDefault(); // 繁體中文註解：避免表單提交造成頁面重新載入
    const answer = new FormData(quizForm).get("answer"); // 繁體中文註解：讀取玩家明確選取的答案代碼
    if (!["A", "B", "C", "D"].includes(answer)) { quizFeedback.textContent = "請先選擇 A、B、C 或 D，再確認送出。"; return; } // 繁體中文註解：未選答案時禁止集章並提示玩家
    const answeredIndex = activeQuizIndex; // 繁體中文註解：保存本次作答對應的島嶼索引
    if (answeredIndex < 0) return; // 繁體中文註解：避免沒有有效島嶼索引時更新答案
    const previousAnswer = answersByStamp[answeredIndex]; // 繁體中文註解：取得此島原有答案以供更正統計
    if (!previousAnswer) firstSubmissionByStamp[answeredIndex] = true; // 繁體中文註解：記錄該島首次送出答案的進度
    if (previousAnswer) answerCounts[previousAnswer] -= 1; // 繁體中文註解：修改作答前先扣除舊答案票數
    answersByStamp[answeredIndex] = answer; // 繁體中文註解：保存該島最後確認的答案
    answerCounts[answer] += 1; // 繁體中文註解：累計目前有效的 A、B、C、D 作答次數
    lastAnswer = answer; // 繁體中文註解：更新最近送出答案供證書平手判定
    dismissedQuizIndex = answeredIndex; // 繁體中文註解：留在印章圈內時避免剛送出就再次彈題
    quizModal.hidden = true; // 繁體中文註解：完成作答後關閉測驗視窗
    activeQuizIndex = -1; // 繁體中文註解：解除測驗期間的角色移動鎖定
    if (!stampPoints[answeredIndex].stamped) finishStamp(answeredIndex); // 繁體中文註解：首次完成時點亮紀念章且不重複發章
    else { stampDescription = `已更新「${stampPoints[answeredIndex].name}」的答案。`; selectedStampIndex = -1; if (stampPoints.every((stamp) => stamp.stamped)) showTravelerCertificate(); } // 繁體中文註解：修改已集章答案並在全數完成後更新結果證書
    reportMultiplayerProgress(); // 繁體中文註解：將本次五島答題進度同步給同房玩家
    setPlayerWalking(movementRoute.length > 0); // 繁體中文註解：完成作答後恢復尚未走完的路線
  }); // 繁體中文註解：結束測驗答案確認處理
  document.getElementById("quizClose").addEventListener("click", closeIslandQuiz); // 繁體中文註解：允許關閉測驗但不會取得印章
  quizModal.addEventListener("click", (event) => { if (event.target === quizModal) closeIslandQuiz(); }); // 繁體中文註解：點擊測驗遮罩可退出但不會集章
  document.getElementById("certificateClose").addEventListener("click", closeTravelerCertificate); // 繁體中文註解：提供關閉結算證書操作
  playAgainButton.addEventListener("click", restartAdventure); // 繁體中文註解：重玩時清除集章並返回角色設定
  certificateModal.addEventListener("click", (event) => { if (event.target === certificateModal) closeTravelerCertificate(); }); // 繁體中文註解：點擊證書遮罩可返回島嶼
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && activeQuizIndex >= 0) { event.preventDefault(); closeIslandQuiz(); } else if (event.key === "Escape" && certificateVisible) { event.preventDefault(); closeTravelerCertificate(); } }); // 繁體中文註解：Escape 僅關閉視窗而不會跳過測驗取得印章
}); // 繁體中文註解：結束 p5.js 實例模式設定
