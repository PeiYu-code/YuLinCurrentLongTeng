// 已填入您的 Google Apps Script Web App 部署 URL
const GOOGLE_SHEET_URL = 'https://script.google.com/macros/s/AKfycbxYLpKNLpg_Keau68B-xMg-kZSfm_Z4luO-PcyzWjM0hhhuotfe2KPRHOjD7GVKLq9w/exec';

// 1. 單字資料庫 (包含所有單字)
const wordBank = [
  { eng: "theory", ch: "學說；理論(n.)" },
  { eng: "theoretical", ch: "理論上的(adj.)" },
  { eng: "psychology", ch: "心理學(n.)" },
  { eng: "psychological", ch: "心理上的(adj.)" },
  { eng: "demonstrate", ch: "表達；展示(vt.)" },
  { eng: "interpret", ch: "理解；詮釋(vt.)" },
  { eng: "interpretation", ch: "解釋；詮釋(n.)" },
  { eng: "stiff", ch: "僵硬的(adj.)" },
  { eng: "scratch", ch: "搔抓(vt.); 刮痕；抓傷(n.)" },
  { eng: "exhibit", ch: "表現；表露；展覽(vt.)" },
  { eng: "exhibition", ch: "表現；表露；展覽(n.)" },
  { eng: "gesture", ch: "手勢；姿勢(n.); 用動作示意(vi.)" },
  { eng: "moreover", ch: "此外(adv.)" },
  { eng: "conscious", ch: "意識到；注意到(adj.)" },
  { eng: "consciousness", ch: "意識(n.)" },
  { eng: "observe", ch: "觀察(vt.)" },
  { eng: "observation", ch: "觀察(n.)" },
  { eng: "reverse", ch: "相反的情況或事物(n.); 反轉(vt.); 相反的(adj.)" },
  { eng: "significant", ch: "重要的；顯著的(adj.)" },
  { eng: "significance", ch: "重要性；意義(n.)" },
  { eng: "circumstance", ch: "條件；狀況(n.)" },
  { eng: "initially", ch: "起初(adv.)" },
  { eng: "initial", ch: "最初的(adj.)" },
  { eng: "glance", ch: "匆匆一瞥(vi., n.)" },
  { eng: "automatically", ch: "無意識地；不假思索地(adv.)" },
  { eng: "automatic", ch: "自動的(adj.)" },
  { eng: "track", ch: "追蹤(vt.)" },
  { eng: "adore", ch: "愛慕；熱愛(vt.)" },
  { eng: "affection", ch: "喜愛(n.)" },
  { eng: "interact", ch: "互動；交流(vi.)" },
  { eng: "interaction", ch: "互動(n.)" },
  { eng: "meaningful", ch: "有意義的；重要的(adj.)" },
  { eng: "fellow", ch: "同伴的；同事的(adj.); 同事；同輩(n.)" },
  { eng: "account for", ch: "(數量上) 佔……" },
  { eng: "as well", ch: "此外；也" },
  { eng: "in the case of...", ch: "關於；在……的情況下" },
  { eng: "under the circumstances", ch: "在這種情況下" },
  { eng: "follow suit", ch: "照著做" },
  { eng: "aside from", ch: "除了……之外" },
  { eng: "best of all", ch: "最棒地" }
];


let currentQueue = [];
let activeEng = [null, null, null, null, null];
let activeCh = [null, null, null, null, null];
let selectedEngSlot = null;
let selectedChSlot = null;
let startTime = 0;
let timerInterval = null;
let completedCount = 0;

// 追蹤答錯相關數據
let wrongCount = 0;
let wrongWordsSet = new Set();

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function initGame() {
  clearInterval(timerInterval);
  completedCount = 0;
  wrongCount = 0;
  wrongWordsSet.clear();
  selectedEngSlot = null;
  selectedChSlot = null;

  document.getElementById('progress').textContent = `0 / ${wordBank.length}`;
  document.getElementById('timer').textContent = '00:00';
  document.getElementById('result-modal').classList.add('hidden');

  const indexedWords = wordBank.map((item, index) => ({ ...item, id: index }));
  currentQueue = shuffle(indexedWords);

  // 初始化前 5 個單字
  const initialItems = [];
  for (let i = 0; i < 5 && currentQueue.length > 0; i++) {
    initialItems.push(currentQueue.pop());
  }

  activeEng = [...initialItems];
  activeCh = shuffle([...initialItems]);

  // 開局初始化不執行 fade out 動畫，直接渲染
  updateSlotContentsSmoothly(-1, false);

  startTime = Date.now();
  timerInterval = setInterval(updateTimer, 1000);
}

function updateSlotContentsSmoothly(replacedEngIndex = -1, animate = true) {
  const engSlots = document.querySelectorAll('#english-column .slot');
  const chSlots = document.querySelectorAll('#chinese-column .slot');

  // 定義要觸發 fade 動畫的文字元素 (Span)
  let fadingSpans = [];

  if (animate) {
    // 右側全部中文均套用淡入淡出
    chSlots.forEach(slot => {
      const span = slot.querySelector('.slot-text');
      if (span) fadingSpans.push(span);
    });

    // 左側英文只針對「新替補位置」的文字套用淡入淡出
    if (replacedEngIndex !== -1 && engSlots[replacedEngIndex]) {
      const span = engSlots[replacedEngIndex].querySelector('.slot-text');
      if (span) fadingSpans.push(span);
    }
  }

  const updateTexts = () => {
    // 1. 更新左側英文 (維持原位，僅替換指定 Index)
    engSlots.forEach((slot, i) => {
      const span = slot.querySelector('.slot-text');
      if (activeEng[i]) {
        span.textContent = activeEng[i].eng;
        slot.dataset.id = activeEng[i].id;
        slot.style.visibility = 'visible';
      } else {
        slot.style.visibility = 'hidden';
        slot.dataset.id = '';
      }
      slot.classList.remove('selected', 'wrong');
    });

    // 2. 更新右側中文 (全新打亂後的順序)
    chSlots.forEach((slot, i) => {
      const span = slot.querySelector('.slot-text');
      if (activeCh[i]) {
        span.textContent = activeCh[i].ch;
        slot.dataset.id = activeCh[i].id;
        slot.style.visibility = 'visible';
      } else {
        slot.style.visibility = 'hidden';
        slot.dataset.id = '';
      }
      slot.classList.remove('selected', 'wrong');
    });

    // 文字替換後，移除透明度遮罩觸發 Fade In
    fadingSpans.forEach(span => span.classList.remove('text-fade-out'));
  };

  if (animate && fadingSpans.length > 0) {
    // 觸發 Fade Out
    fadingSpans.forEach(span => span.classList.add('text-fade-out'));
    // 等待 Fade Out 完成後更換文字，再 Fade In
    setTimeout(updateTexts, 600);
  } else {
    updateTexts();
  }
}

function updateTimer() {
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const seconds = String(elapsed % 60).padStart(2, '0');
  document.getElementById('timer').textContent = `${minutes}:${seconds}`;
}

function handleEngClick(e) {
  const slot = e.currentTarget;
  if (!slot.dataset.id) return;

  document.querySelectorAll('#english-column .slot').forEach(s => s.classList.remove('selected', 'wrong'));
  slot.classList.add('selected');
  selectedEngSlot = slot;

  checkMatch();
}

function handleChClick(e) {
  const slot = e.currentTarget;
  if (!slot.dataset.id) return;

  document.querySelectorAll('#chinese-column .slot').forEach(s => s.classList.remove('selected', 'wrong'));
  slot.classList.add('selected');
  selectedChSlot = slot;

  checkMatch();
}

function checkMatch() {
  if (!selectedEngSlot || !selectedChSlot) return;

  const engId = selectedEngSlot.dataset.id;
  const chId = selectedChSlot.dataset.id;

  if (engId === chId) {
    completedCount++;
    document.getElementById('progress').textContent = `${completedCount} / ${wordBank.length}`;

    // 取得配對成功的英文索引
    const engIndex = activeEng.findIndex(item => item && String(item.id) === engId);

    // 抽出一組新單字
    const newItem = currentQueue.length > 0 ? currentQueue.pop() : null;

    // 1. 左側英文：只更新被消除的那格，其他 4 格不變
    activeEng[engIndex] = newItem;

    // 2. 右側中文：扣除舊單字、加入新單字並洗牌
    activeCh = activeCh.filter(item => item && String(item.id) !== chId);
    if (newItem) {
      activeCh.push(newItem);
    }
    activeCh = shuffle(activeCh);

    selectedEngSlot = null;
    selectedChSlot = null;

    // 若英文全數清空，宣告通關
    if (activeEng.every(item => item === null)) {
      setTimeout(showResult, 600);
    } else {
      // 傳入 engIndex，讓系統知道「只有該格英文需要 fade 效果」
      updateSlotContentsSmoothly(engIndex, true);
    }
  } else {
    // 答錯時：紀錄錯題數與錯過的英文單字
    wrongCount++;
    const wrongWordObj = wordBank[parseInt(engId, 10)];
    if (wrongWordObj) {
      wrongWordsSet.add(wrongWordObj.eng);
    }

    selectedEngSlot.classList.add('wrong');
    selectedChSlot.classList.add('wrong');

    const eSlot = selectedEngSlot;
    const cSlot = selectedChSlot;

    setTimeout(() => {
      eSlot.classList.remove('selected', 'wrong');
      cSlot.classList.remove('selected', 'wrong');
    }, 500);

    selectedEngSlot = null;
    selectedChSlot = null;
  }
}

// 發送詳細數據至 Google Sheets
function sendResultToGoogleSheet(timeSpent, correctCount, wrongCount, wrongWords) {
  if (!GOOGLE_SHEET_URL) return;

  const payload = {
    timestamp: new Date().toLocaleString('zh-TW'), // 學生做測驗的時間
    timeSpent: timeSpent,                          // 做了多久
    correctCount: correctCount,                    // 對了幾題
    wrongCount: wrongCount,                        // 錯了幾題
    wrongWords: wrongWords                         // 考錯的單字
  };

  fetch(GOOGLE_SHEET_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  }).catch(error => console.error('Error sending data to Google Sheet:', error));
}

function showResult() {
  clearInterval(timerInterval);
  const finalTime = document.getElementById('timer').textContent;
  document.getElementById('final-time').textContent = finalTime;
  document.getElementById('result-modal').classList.remove('hidden');

  // 對題數為總題數 (所有單字皆完成配對)
  const correctCount = wordBank.length;
  // 將錯字 Set 轉為以逗點分隔的字串
  const wrongWordsString = wrongWordsSet.size > 0 ? Array.from(wrongWordsSet).join(', ') : '無';

  // 通關時發送資料
  sendResultToGoogleSheet(finalTime, correctCount, wrongCount, wrongWordsString);
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#english-column .slot').forEach(slot => {
    slot.addEventListener('click', handleEngClick);
  });

  document.querySelectorAll('#chinese-column .slot').forEach(slot => {
    slot.addEventListener('click', handleChClick);
  });

  document.getElementById('restart-btn').addEventListener('click', initGame);
  document.getElementById('modal-restart-btn').addEventListener('click', initGame);

  initGame();
});
