document.addEventListener("DOMContentLoaded", () => {
  if (typeof VOCAB_DATA === "undefined" || !Array.isArray(VOCAB_DATA)) {
    alert("File data.js belum terbaca! Pastikan nama file persis 'data.js' dan berada satu folder dengan index.html.");
    return;
  }

  let currentChapter = "16";
  let currentFilter = "all";
  let currentQuizFilter = "all";
  let currentQuizType = "hanzi_match";
  let currentIndex = 0;
  let isFlipped = false;
  let activeDeck = [];
  let learnedIds = JSON.parse(localStorage.getItem("hsk4b_learned_ids") || "[]");

  let quizQuestions = [];
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;
  let availableVoices = [];

  const flashcardView = document.getElementById("flashcardView");
  const listView = document.getElementById("listView");
  const quizView = document.getElementById("quizView");
  const flashcard = document.getElementById("flashcard");
  const cardStage = document.getElementById("cardStage");
  const emptyState = document.getElementById("emptyState");
  const quizContainer = document.getElementById("quizContainer");
  const quizEmptyState = document.getElementById("quizEmptyState");

  // Kamus aksara mirip bentuk (形近字) & mirip bunyi (同音字) untuk pengecoh visual
  const SIMILAR_CHAR_MAP = {
    "礼": ["扎", "乱", "理", "体"],
    "貌": ["猫", "冒", "贸", "拍"],
    "博": ["傅", "搏", "薄", "传"],
    "士": ["土", "仕", "干", "工"],
    "重": ["垂", "量", "懂", "种"],
    "视": ["现", "观", "觉", "规"],
    "签": ["答", "检", "脸", "捡"],
    "证": ["政", "正", "征", "症"],
    "严": ["亚", "产", "业", "芦"],
    "格": ["略", "客", "络", "路"],
    "究": ["穷", "突", "空", "穿"],
    "竟": ["竞", "意", "音", "章"],
    "推": ["准", "谁", "难", "维"],
    "迟": ["达", "远", "近", "进"],
    "输": ["偷", "愉", "喻", "轮"],
    "脱": ["说", "税", "阅", "悦"],
    "凉": ["京", "惊", "谅", "景"],
    "快": ["块", "决", "诀", "诀"],
    "零": ["雪", "雷", "需", "雾"],
    "钱": ["浅", "线", "践", "残"],
    "理": ["里", "埋", "礼", "鲤"],
    "发": ["友", "拔", "拨", "废"],
    "态": ["太", "大", "犬", "状"],
    "度": ["席", "座", "废", "庆"],
    "骄": ["桥", "娇", "侨", "轿"],
    "傲": ["熬", "遨", "警", "敬"],
    "害": ["割", "容", "客", "审"],
    "羞": ["差", "着", "美", "养"],
    "尊": ["遵", "蹲", "奠", "酋"],
    "敬": ["警", "惊", "傲", "故"],
    "批": ["比", "此", "北", "屁"],
    "评": ["平", "苹", "坪", "秤"],
    "表": ["衣", "丧", "麦", "青"],
    "扬": ["场", "汤", "肠", "杨"],
    "批": ["比", "屁", "挑", "抱"],
    "准": ["推", "谁", "难", "唯"],
    "确": ["碗", "碰", "破", "硬"],
    "抱": ["跑", "泡", "炮", "饱"],
    "歉": ["谦", "嫌", "赚", "廉"],
    "感": ["惑", "咸", "喊", "减"],
    "激": ["缴", "邀", "散", "微"],
    "商": ["摘", "滴", "敌", "适"],
    "量": ["重", "童", "里", "置"],
    "顺": ["须", "烦", "领", "顶"],
    "利": ["梨", "犁", "和", "私"],
    "顺": ["须", "烦", "项", "预"],
    "随": ["堕", "惰", "髓", "腿"],
    "便": ["使", "硬", "更", "丈"],
    "仔": ["子", "字", "存", "好"],
    "细": ["红", "组", "终", "经"],
    "粗": ["组", "租", "祖", "阻"],
    "心": ["必", "思", "忘", "念"],
    "骄": ["娇", "桥", "轿", "侨"],
    "傲": ["熬", "遨", "敬", "警"],
    "浪": ["狼", "娘", "粮", "良"],
    "费": ["佛", "拂", "沸", "第"],
    "节": ["爷", "卫", "印", "即"],
    "约": ["钓", "勺", "的", "药"],
    "耐": ["而", "需", "端", "瑞"],
    "烦": ["顺", "须", "顶", "项"],
    "热": ["熟", "势", "执", "丸"],
    "闹": ["闲", "闭", "间", "问"],
    "安": ["字", "宴", "案", "按"],
    "静": ["净", "睁", "争", "挣"],
    "孤": ["狐", "抓", "瓜", "弧"],
    "单": ["兽", "甲", "由", "申"],
    "寂": ["叔", "淑", "督", "椒"],
    "寞": ["漠", "幕", "慕", "墓"],
    "陪": ["部", "倍", "赔", "培"],
    "伴": ["半", "判", "胖", "拌"],
    "鼓": ["故", "胡", "古", "苦"],
    "励": ["厉", "历", "力", "协"],
    "批": ["挑", "抱", "比", "屁"],
    "评": ["平", "苹", "秤", "坪"],
    "拒": ["柜", "距", "矩", "巨"],
    "绝": ["色", "艳", "纪", "级"],
    "接": ["按", "拉", "推", "提"],
    "受": ["爱", "授", "爱", "变"],
    "原": ["愿", "源", "厚", "厅"],
    "谅": ["凉", "惊", "京", "景"],
    "误": ["吴", "娱", "悟", "话"],
    "会": ["云", "去", "合", "全"],
    "解": ["角", "触", "鲜", "样"],
    "释": ["译", "择", "泽", "驿"],
    "误": ["悟", "话", "语", "请"],
    "传": ["转", "专", "团", "博"],
    "统": ["充", "流", "终", "结"],
    "风": ["凤", "凡", "气", "飞"],
    "俗": ["浴", "谷", "容", "欲"],
    "习": ["羽", "刁", "刃", "力"],
    "惯": ["贯", "实", "贵", "遗"],
    "禁": ["楚", "林", "森", "梦"],
    "止": ["正", "上", "步", "企"],
    "允": ["充", "兄", "元", "先"],
    "许": ["午", "计", "记", "讲"],
    "违": ["伟", "围", "卫", "韩"],
    "反": ["友", "板", "饭", "返"],
    "规": ["观", "视", "觉", "现"],
    "定": ["走", "是", "足", "之"],
    "纪": ["记", "红", "约", "级"],
    "律": ["建", "津", "健", "笔"],
    "负": ["鱼", "免", "色", "角"],
    "责": ["贵", "青", "表", "素"],
    "任": ["仕", "住", "往", "王"],
    "承": ["蒸", "函", "水", "永"],
    "担": ["但", "胆", "坦", "查"],
    "逃": ["桃", "挑", "跳", "兆"],
    "避": ["僻", "壁", "臂", "劈"],
    "诚": ["城", "成", "盛", "减"],
    "实": ["买", "头", "卖", "定"],
    "虚": ["虎", "虑", "处", "戏"],
    "假": ["暇", "霞", "虾", "段"],
    "骄": ["娇", "桥", "轿", "侨"],
    "谦": ["歉", "嫌", "赚", "廉"],
    "虚": ["虎", "虑", "处", "戏"]
  };

  function loadVoices() {
    if ("speechSynthesis" in window) {
      availableVoices = window.speechSynthesis.getVoices();
    }
  }
  loadVoices();
  if ("speechSynthesis" in window && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  const savedTheme = localStorage.getItem("hsk4b_theme");
  const themeToggleBtn = document.getElementById("themeToggle");
  if (savedTheme === "dark") {
    document.body.classList.add("dark");
    if (themeToggleBtn) themeToggleBtn.textContent = "☀️";
  }

  function speakMandarin(text) {
    if (!text || !("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    utterance.rate = 0.9;
    utterance.volume = 1.0;

    if (availableVoices.length === 0) {
      availableVoices = window.speechSynthesis.getVoices();
    }

    const zhVoice =
      availableVoices.find((v) => v.lang === "zh-CN" || v.lang === "zh_CN") ||
      availableVoices.find((v) => v.lang.toLowerCase().startsWith("zh"));

    if (zhVoice) {
      utterance.voice = zhVoice;
    }

    window._activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  }

  function getChapterWords() {
    if (currentChapter === "all") return [...VOCAB_DATA];
    return VOCAB_DATA.filter((item) => String(item.bab) === String(currentChapter));
  }

  function updateWordLearnedState(wordId, isLearned) {
    if (isLearned) {
      if (!learnedIds.includes(wordId)) {
        learnedIds.push(wordId);
      }
    } else {
      learnedIds = learnedIds.filter((id) => id !== wordId);
    }
    localStorage.setItem("hsk4b_learned_ids", JSON.stringify(learnedIds));
    updateProgress();
    renderList();
  }

  function updateProgress() {
    const chapterWords = getChapterWords();
    const total = chapterWords.length;
    const learnedCount = chapterWords.filter((w) => learnedIds.includes(w.id)).length;
    const percent = total === 0 ? 0 : Math.round((learnedCount / total) * 100);

    const labelTitle = currentChapter === "all" ? "Semua Bab" : `Bab ${currentChapter}`;
    const progressLabel = document.getElementById("progressLabel");
    const progressPercent = document.getElementById("progressPercent");
    const progressBarFill = document.getElementById("progressBarFill");

    if (progressLabel) progressLabel.textContent = `Progres ${labelTitle}: ${learnedCount} / ${total} Hafal`;
    if (progressPercent) progressPercent.textContent = `${percent}%`;
    if (progressBarFill) progressBarFill.style.width = `${percent}%`;
  }

  function renderCard() {
    if (!cardStage || !emptyState) return;

    if (activeDeck.length === 0) {
      cardStage.classList.add("hidden");
      emptyState.classList.remove("hidden");
      return;
    }

    cardStage.classList.remove("hidden");
    emptyState.classList.add("hidden");

    const card = activeDeck[currentIndex];
    const isLearned = learnedIds.includes(card.id);

    if (flashcard) flashcard.classList.toggle("flipped", isFlipped);
    document.getElementById("cardCounter").textContent =
      `${currentIndex + 1} / ${activeDeck.length} ${isLearned ? "• ✅ Sudah Hafal" : ""}`;

    document.getElementById("cardBabBadge").textContent = `Bab ${card.bab}`;
    document.getElementById("cardBabBadgeBack").textContent = `Bab ${card.bab}`;
    document.getElementById("cardHanzi").textContent = card.hanzi;

    document.getElementById("backHanzi").textContent = card.hanzi;
    document.getElementById("cardPinyin").textContent = card.pinyin;
    document.getElementById("cardMeaning").textContent = card.arti;
    document.getElementById("cardExampleZh").textContent = card.contohZh;
    const exPinyinEl = document.getElementById("cardExamplePinyin");
    if (exPinyinEl) exPinyinEl.textContent = card.contohPinyin || "";
    document.getElementById("cardExampleId").textContent = card.contohId;
  }

  function buildDeck(shuffle = false) {
    const chapterWords = getChapterWords();
    if (currentFilter === "learned") {
      activeDeck = chapterWords.filter((item) => learnedIds.includes(item.id));
    } else if (currentFilter === "unlearned") {
      activeDeck = chapterWords.filter((item) => !learnedIds.includes(item.id));
    } else {
      activeDeck = [...chapterWords];
    }

    if (shuffle) {
      for (let i = activeDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [activeDeck[i], activeDeck[j]] = [activeDeck[j], activeDeck[i]];
      }
    }

    currentIndex = 0;
    isFlipped = false;
    updateProgress();
    renderCard();
  }

  function flipCard() {
    if (activeDeck.length === 0 || !flashcard) return;
    isFlipped = !isFlipped;
    flashcard.classList.toggle("flipped", isFlipped);
  }

  function nextCard() {
    if (activeDeck.length === 0) return;
    isFlipped = false;
    currentIndex = (currentIndex + 1) % activeDeck.length;
    renderCard();
  }

  function prevCard() {
    if (activeDeck.length === 0) return;
    isFlipped = false;
    currentIndex = (currentIndex - 1 + activeDeck.length) % activeDeck.length;
    renderCard();
  }

  function setCardStatus(learned) {
    if (activeDeck.length === 0) return;
    const card = activeDeck[currentIndex];
    updateWordLearnedState(card.id, learned);

    if (currentFilter !== "all") {
      buildDeck(false);
    } else {
      nextCard();
    }
  }

  function renderList() {
    const container = document.getElementById("vocabListContainer");
    if (!container) return;

    const searchInput = document.getElementById("searchInput");
    const keyword = searchInput ? searchInput.value.trim().toLowerCase() : "";

    const words = getChapterWords().filter((item) => {
      if (!keyword) return true;
      return (
        item.hanzi.includes(keyword) ||
        item.pinyin.toLowerCase().includes(keyword) ||
        item.arti.toLowerCase().includes(keyword)
      );
    });

    container.innerHTML = words
      .map((item) => {
        const isLearned = learnedIds.includes(item.id);
        return `
          <div class="vocab-item">
            <div class="vocab-main">
              <h3>
                <span>${item.hanzi}</span>
                <span class="vocab-pinyin">${item.pinyin}</span>
              </h3>
              <div class="vocab-meaning">${item.arti}</div>
              <div class="vocab-example">
                <div>${item.contohZh}</div>
                <div class="vocab-example-pinyin">${item.contohPinyin || ""}</div>
                <div>${item.contohId}</div>
              </div>
            </div>
            <div class="vocab-actions">
              <button class="icon-btn" data-speak="${item.hanzi}" title="Dengarkan">🔊</button>
              <button class="secondary-btn" data-toggle-id="${item.id}">
                ${isLearned ? "✅ Hafal" : "⬜ Tandai"}
              </button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Generator 3 pengecoh karakter Hanzi yang bentuk goresannya hampir identik dengan target
  function generateVisualHanziLookalikes(target) {
    const chars = [...target.hanzi];
    const variants = new Set();

    // 1. Cari dulu kata dari VOCAB_DATA yang punya karakter sama persis (misal 重视 -> 重点, 尊重)
    for (const item of VOCAB_DATA) {
      if (item.id === target.id || item.hanzi === target.hanzi) continue;
      if (item.hanzi.length === target.hanzi.length && chars.some((c) => item.hanzi.includes(c))) {
        variants.add(item.hanzi);
      }
      if (variants.size >= 2) break;
    }

    // 2. Bangun varian mutasi goresan mirip dari kamus SIMILAR_CHAR_MAP
    const candidateMutations = [];
    chars.forEach((ch, idx) => {
      const lookalikes = SIMILAR_CHAR_MAP[ch] || [];
      lookalikes.forEach((altChar) => {
        const mutated = [...chars];
        mutated[idx] = altChar;
        const word = mutated.join("");
        if (word !== target.hanzi) {
          candidateMutations.push(word);
        }
      });
    });

    // Acak mutasi yang terkumpul
    candidateMutations.sort(() => Math.random() - 0.5);
    for (const mut of candidateMutations) {
      variants.add(mut);
      if (variants.size >= 3) break;
    }

    // 3. Fallback jika masih kurang dari 3 (ambil karakter acak dari kosakata lain untuk mutasi 1 huruf)
    const allSingleChars = [...new Set(VOCAB_DATA.flatMap((v) => [...v.hanzi]))].filter(
      (c) => !chars.includes(c)
    );
    let safety = 0;
    while (variants.size < 3 && safety < 50) {
      safety++;
      const pos = Math.floor(Math.random() * chars.length);
      const randChar = allSingleChars[Math.floor(Math.random() * allSingleChars.length)];
      const mutated = [...chars];
      mutated[pos] = randChar;
      const word = mutated.join("");
      if (word !== target.hanzi) variants.add(word);
    }

    return [...variants].slice(0, 3).map((hanziText, i) => ({
      id: `fake_${i}_${hanziText}`,
      hanzi: hanziText,
      isRealVocab: VOCAB_DATA.find((v) => v.hanzi === hanziText) || null
    }));
  }

  // Untuk Kalimat Rumpang: ambil 3 kata asli lain dengan jumlah karakter sama
  function getClozeDistractors(target) {
    const sameLen = VOCAB_DATA.filter(
      (item) => item.id !== target.id && item.hanzi.length === target.hanzi.length
    ).sort(() => Math.random() - 0.5);

    const others = VOCAB_DATA.filter((item) => item.id !== target.id).sort(() => Math.random() - 0.5);
    const pool = [...sameLen, ...others];
    const unique = [];
    const seen = new Set([target.id]);

    for (const item of pool) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        unique.push(item);
      }
      if (unique.length === 3) break;
    }
    return unique;
  }

  function startQuiz() {
    let pool = getChapterWords();
    if (currentQuizFilter === "unlearned") {
      pool = pool.filter((item) => !learnedIds.includes(item.id));
    }

    if (pool.length === 0) {
      if (quizContainer) quizContainer.classList.add("hidden");
      if (quizEmptyState) quizEmptyState.classList.remove("hidden");
      return;
    }

    if (quizContainer) quizContainer.classList.remove("hidden");
    if (quizEmptyState) quizEmptyState.classList.add("hidden");

    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    quizQuestions = shuffled;
    quizIndex = 0;
    quizScore = 0;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    quizAnswered = false;
    const q = quizQuestions[quizIndex];
    document.getElementById("quizProgress").textContent = `Soal ${quizIndex + 1} / ${quizQuestions.length}`;
    document.getElementById("quizScore").textContent = `Benar: ${quizScore} / ${quizQuestions.length}`;

    const quizHanziEl = document.getElementById("quizHanzi");
    const quizSubEl = document.getElementById("quizSubPrompt");
    const audioBtn = document.getElementById("quizAudioBtn");

    if (quizSubEl) quizSubEl.classList.add("hidden");
    if (audioBtn) audioBtn.classList.add("hidden");

    let options = [];

    if (currentQuizType === "cloze") {
      const maskedSentence = q.contohZh.includes(q.hanzi)
        ? q.contohZh.replaceAll(q.hanzi, " ____ ")
        : `${q.contohZh} (____)`;

      quizHanziEl.textContent = maskedSentence;
      quizHanziEl.style.fontSize = "1.5rem";
      quizHanziEl.style.lineHeight = "1.6";

      const distractors = getClozeDistractors(q);
      options = [q, ...distractors].sort(() => Math.random() - 0.5);
    } else {
      // Tebak Hanzi Mirip: Soal Arti Indonesia, pilihan 4 Hanzi dengan struktur goresan hampir identik
      quizHanziEl.textContent = q.arti;
      quizHanziEl.style.fontSize = "1.45rem";
      quizHanziEl.style.lineHeight = "1.5";

      const fakeLookalikes = generateVisualHanziLookalikes(q);
      options = [q, ...fakeLookalikes].sort(() => Math.random() - 0.5);
    }

    const feedback = document.getElementById("quizFeedback");
    const nextBtn = document.getElementById("nextQuizBtn");
    if (feedback) feedback.classList.add("hidden");
    if (nextBtn) nextBtn.classList.add("hidden");

    const optionsContainer = document.getElementById("quizOptions");
    if (optionsContainer) {
      optionsContainer.innerHTML = options
        .map(
          (opt) =>
            `<button class="quiz-option-btn" style="font-size: 1.45rem; text-align: center; letter-spacing: 2px;" data-option-id="${opt.id}">${opt.hanzi}</button>`
        )
        .join("");
    }
  }

  // Event Delegation Global
  document.addEventListener("click", (e) => {
    if (e.target.closest("#themeToggle")) {
      document.body.classList.toggle("dark");
      const isDark = document.body.classList.contains("dark");
      localStorage.setItem("hsk4b_theme", isDark ? "dark" : "light");
      e.target.closest("#themeToggle").textContent = isDark ? "☀️" : "🌙";
      return;
    }

    const chapterBtn = e.target.closest(".chapter-btn");
    if (chapterBtn) {
      document.querySelectorAll(".chapter-btn").forEach((b) => b.classList.remove("active"));
      chapterBtn.classList.add("active");
      currentChapter = chapterBtn.dataset.chapter;
      buildDeck(false);
      renderList();
      if (quizView && quizView.classList.contains("active")) startQuiz();
      return;
    }

    const modeBtn = e.target.closest(".mode-btn");
    if (modeBtn) {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      modeBtn.classList.add("active");
      const mode = modeBtn.dataset.mode;
      if (flashcardView) flashcardView.classList.toggle("active", mode === "flashcard");
      if (listView) listView.classList.toggle("active", mode === "list");
      if (quizView) quizView.classList.toggle("active", mode === "quiz");
      if (mode === "quiz") startQuiz();
      if (mode === "flashcard") buildDeck(false);
      return;
    }

    if (e.target.closest("#frontAudioBtn") || e.target.closest("#backAudioBtn")) {
      e.stopPropagation();
      if (activeDeck[currentIndex]) speakMandarin(activeDeck[currentIndex].hanzi);
      return;
    }
    if (e.target.closest("#quizAudioBtn")) {
      if (quizQuestions[quizIndex]) speakMandarin(quizQuestions[quizIndex].hanzi);
      return;
    }

    const speakBtn = e.target.closest("[data-speak]");
    if (speakBtn) {
      speakMandarin(speakBtn.dataset.speak);
      return;
    }
    const toggleListBtn = e.target.closest("[data-toggle-id]");
    if (toggleListBtn) {
      const id = toggleListBtn.dataset.toggleId;
      const willBeLearned = !learnedIds.includes(id);
      updateWordLearnedState(id, willBeLearned);
      renderCard();
      return;
    }

    if (e.target.closest("#flashcardWrapper") || e.target.closest("#flipBtn")) {
      flipCard();
      return;
    }

    if (e.target.closest("#nextBtn")) { nextCard(); return; }
    if (e.target.closest("#prevBtn")) { prevCard(); return; }
    if (e.target.closest("#markLearnedBtn")) { setCardStatus(true); return; }
    if (e.target.closest("#markUnlearnedBtn")) { setCardStatus(false); return; }
    if (e.target.closest("#shuffleBtn")) { buildDeck(true); return; }

    if (e.target.closest("#showAllBtn")) {
      currentFilter = "all";
      const sFilter = document.getElementById("statusFilter");
      if (sFilter) sFilter.value = "all";
      buildDeck(false);
      return;
    }

    if (e.target.closest("#resetProgressBtn")) {
      const chapterIds = getChapterWords().map((w) => w.id);
      learnedIds = learnedIds.filter((id) => !chapterIds.includes(id));
      localStorage.setItem("hsk4b_learned_ids", JSON.stringify(learnedIds));
      buildDeck(false);
      renderList();
      if (quizView && quizView.classList.contains("active")) startQuiz();
      return;
    }

    if (e.target.closest("#restartQuizBtn")) {
      startQuiz();
      return;
    }

    if (e.target.closest("#quizShowAllBtn")) {
      currentQuizFilter = "all";
      const qFilter = document.getElementById("quizFilter");
      if (qFilter) qFilter.value = "all";
      startQuiz();
      return;
    }

    const quizOpt = e.target.closest("[data-option-id]");
    if (quizOpt && !quizAnswered) {
      quizAnswered = true;
      const correctItem = quizQuestions[quizIndex];
      const selectedId = quizOpt.dataset.optionId;
      const isCorrect = selectedId === correctItem.id;

      document.querySelectorAll(".quiz-option-btn").forEach((btn) => {
        const optId = btn.dataset.optionId;
        const optData = VOCAB_DATA.find((v) => v.id === optId);
        if (optData) {
          btn.innerHTML = `<strong>${optData.hanzi}</strong> <span style="font-size: 0.9rem; opacity: 0.85;">(${optData.pinyin})</span>`;
        } else {
          // Varian jebakan visual
          btn.innerHTML = `<strong>${btn.textContent}</strong> <span style="font-size: 0.82rem; opacity: 0.75;">(jebakan bentuk)</span>`;
        }

        if (optId === correctItem.id) btn.classList.add("correct");
        else if (btn === quizOpt) btn.classList.add("wrong");
      });

      updateWordLearnedState(correctItem.id, isCorrect);

      if (isCorrect) {
        quizScore += 1;
      }
      document.getElementById("quizScore").textContent = `Benar: ${quizScore} / ${quizQuestions.length}`;

      if (currentQuizType === "cloze") {
        const quizHanziEl = document.getElementById("quizHanzi");
        if (quizHanziEl) quizHanziEl.textContent = correctItem.contohZh;
        speakMandarin(correctItem.contohZh);
      } else {
        speakMandarin(correctItem.hanzi);
      }

      const statusBadge = isCorrect
        ? `<div style="color: var(--success); font-weight: 700; margin-bottom: 6px;">✅ Benar! Masuk daftar Sudah Hafal</div>`
        : `<div style="color: var(--danger); font-weight: 700; margin-bottom: 6px;">❌ Salah! Kembali ke daftar Belum Hafal</div>`;

      const feedback = document.getElementById("quizFeedback");
      if (feedback) {
        feedback.innerHTML = `
          ${statusBadge}
          <strong>${correctItem.hanzi} (${correctItem.pinyin})</strong>: ${correctItem.arti}<br>
          <em>${correctItem.contohZh}</em><br>
          <small style="color: var(--primary);">${correctItem.contohPinyin || ""}</small><br>
          <small style="color: var(--text-muted);">${correctItem.contohId}</small>
        `;
        feedback.classList.remove("hidden");
      }

      const nextBtn = document.getElementById("nextQuizBtn");
      if (nextBtn) {
        nextBtn.textContent = quizIndex + 1 < quizQuestions.length ? "Soal Berikutnya →" : "Selesai & Ulangi Bab Ini ↺";
        nextBtn.classList.remove("hidden");
      }

      requestAnimationFrame(() => {
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "smooth"
        });
      });

      return;
    }

    if (e.target.closest("#nextQuizBtn")) {
      if (quizIndex + 1 < quizQuestions.length) {
        quizIndex++;
        renderQuizQuestion();
      } else {
        startQuiz();
      }
      requestAnimationFrame(() => {
        const quizBox = document.getElementById("quizContainer");
        if (quizBox) {
          const yOffset = quizBox.getBoundingClientRect().top + window.scrollY - 12;
          window.scrollTo({
            top: yOffset,
            behavior: "smooth"
          });
        }
      });
    }
  });

  const statusFilter = document.getElementById("statusFilter");
  if (statusFilter) {
    statusFilter.addEventListener("change", (e) => {
      currentFilter = e.target.value;
      buildDeck(false);
    });
  }

  const quizTypeSelect = document.getElementById("quizType");
  if (quizTypeSelect) {
    quizTypeSelect.addEventListener("change", (e) => {
      currentQuizType = e.target.value;
      startQuiz();
    });
  }

  const quizFilter = document.getElementById("quizFilter");
  if (quizFilter) {
    quizFilter.addEventListener("change", (e) => {
      currentQuizFilter = e.target.value;
      startQuiz();
    });
  }

  const searchInput = document.getElementById("searchInput");
  if (searchInput) {
    searchInput.addEventListener("input", renderList);
  }

  document.addEventListener("keydown", (e) => {
    if (!flashcardView || !flashcardView.classList.contains("active")) return;
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;

    if (e.code === "Space") {
      e.preventDefault();
      flipCard();
    } else if (e.code === "ArrowRight") {
      nextCard();
    } else if (e.code === "ArrowLeft") {
      prevCard();
    } else if (e.key.toLowerCase() === "k") {
      setCardStatus(true);
    } else if (e.key.toLowerCase() === "u") {
      setCardStatus(false);
    }
  });

  buildDeck(false);
  renderList();
});
