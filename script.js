document.addEventListener("DOMContentLoaded", () => {
  if (typeof VOCAB_DATA === "undefined" || !Array.isArray(VOCAB_DATA)) {
    alert("File data.js belum terbaca! Pastikan nama file persis 'data.js' dan berada satu folder dengan index.html.");
    return;
  }

  const ALL_CHAPTERS = ["16", "17", "18", "19", "20"];
  let currentChapter = "16";
  let mergedChapters = [...ALL_CHAPTERS];
  let currentFilter = "all";
  let currentQuizFilter = "all";
  let currentQuizType = "hanzi_to_meaning";
  let currentIndex = 0;
  let isFlipped = false;
  let activeDeck = [];
  let learnedIds = JSON.parse(localStorage.getItem("hsk4b_learned_ids") || "[]");

  // State Auto-Play Flashcard
  let isAutoPlaying = false;
  let autoPlayTimers = [];

  // State Kuis
  let quizQuestions = [];
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;
  let availableVoices = [];

  // State Susun Kalimat
  let scrambleTokens = [];
  let scrambleSelectedIndices = [];

  const flashcardView = document.getElementById("flashcardView");
  const listView = document.getElementById("listView");
  const quizView = document.getElementById("quizView");
  const flashcard = document.getElementById("flashcard");
  const cardStage = document.getElementById("cardStage");
  const emptyState = document.getElementById("emptyState");
  const quizContainer = document.getElementById("quizContainer");
  const quizEmptyState = document.getElementById("quizEmptyState");
  const customMergePanel = document.getElementById("customMergePanel");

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

  function speakMandarin(text, onEndCallback = null) {
    if (!text || !("speechSynthesis" in window)) {
      if (onEndCallback) onEndCallback();
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    utterance.rate = 0.5;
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

    if (onEndCallback) {
      utterance.onend = onEndCallback;
      utterance.onerror = onEndCallback;
    }

    window._activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
  }

  // --- AUTO-PLAY HANDS-FREE LOOP ---
  function clearAutoPlayTimers() {
    autoPlayTimers.forEach((id) => clearTimeout(id));
    autoPlayTimers = [];
  }

  function stopAutoPlay() {
    isAutoPlaying = false;
    clearAutoPlayTimers();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    const btn = document.getElementById("autoPlayBtn");
    if (btn) {
      btn.textContent = "▶️ Auto-Play";
      btn.style.background = "";
      btn.style.color = "";
    }
  }

  function runAutoPlayStep() {
    if (!isAutoPlaying || activeDeck.length === 0) {
      stopAutoPlay();
      return;
    }

    const card = activeDeck[currentIndex];
    isFlipped = false;
    renderCard();

    // 1. Baca kosakata pertama kali
    speakMandarin(card.hanzi);

    // 2. Jeda 1.6 detik, baca kosakata kedua kali
    const t1 = setTimeout(() => {
      if (!isAutoPlaying) return;
      speakMandarin(card.hanzi);
    }, 1600);

    // 3. Jeda 3.2 detik, balik kartu & bacakan kalimat contoh penuh
    const t2 = setTimeout(() => {
      if (!isAutoPlaying) return;
      isFlipped = true;
      renderCard();
      speakMandarin(card.contohZh);
    }, 3200);

    // 4. Jeda 7.2 detik, pindah ke kartu berikutnya
    const t3 = setTimeout(() => {
      if (!isAutoPlaying) return;
      currentIndex = (currentIndex + 1) % activeDeck.length;
      runAutoPlayStep();
    }, 7500);

    autoPlayTimers.push(t1, t2, t3);
  }

  function toggleAutoPlay() {
    if (isAutoPlaying) {
      stopAutoPlay();
    } else {
      if (activeDeck.length === 0) return;
      isAutoPlaying = true;
      const btn = document.getElementById("autoPlayBtn");
      if (btn) {
        btn.textContent = "⏸️ Stop";
        btn.style.background = "var(--primary)";
        btn.style.color = "#ffffff";
      }
      runAutoPlayStep();
    }
  }

  function getChapterWords() {
    if (currentChapter === "all") {
      return VOCAB_DATA.filter((item) => mergedChapters.includes(String(item.bab)));
    }
    return VOCAB_DATA.filter((item) => String(item.bab) === String(currentChapter));
  }

  function syncMergeChipsUI() {
    document.querySelectorAll(".merge-chip").forEach((chip) => {
      const ch = chip.dataset.mergeCh;
      const isSelected = mergedChapters.includes(ch);
      chip.classList.toggle("active", isSelected);
      chip.textContent = `${isSelected ? "✓" : "+"} Bab ${ch}`;
      chip.style.background = isSelected ? "var(--primary)" : "";
      chip.style.color = isSelected ? "#fff" : "";
      chip.style.borderColor = isSelected ? "var(--primary)" : "";
    });

    const allTabBtn = document.querySelector('.chapter-btn[data-chapter="all"]');
    if (allTabBtn) {
      const count = VOCAB_DATA.filter((item) => mergedChapters.includes(String(item.bab))).length;
      allTabBtn.textContent =
        mergedChapters.length === ALL_CHAPTERS.length ? `Semua (${count})` : `Gabung (${count})`;
    }
  }

  function getSelectedChapterLabel() {
    if (currentChapter !== "all") return `Bab ${currentChapter}`;
    if (mergedChapters.length === ALL_CHAPTERS.length) return "Semua Bab";
    const sorted = [...mergedChapters].sort((a, b) => Number(a) - Number(b));
    return `Bab ${sorted.join(", ")}`;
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

    const labelTitle = getSelectedChapterLabel();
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
    stopAutoPlay();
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
    stopAutoPlay();
    isFlipped = false;
    currentIndex = (currentIndex + 1) % activeDeck.length;
    renderCard();
  }

  function prevCard() {
    if (activeDeck.length === 0) return;
    stopAutoPlay();
    isFlipped = false;
    currentIndex = (currentIndex - 1 + activeDeck.length) % activeDeck.length;
    renderCard();
  }

  function setCardStatus(learned) {
    if (activeDeck.length === 0) return;
    stopAutoPlay();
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
        const babTag =
          currentChapter === "all"
            ? `<span style="font-size: 0.72rem; padding: 2px 6px; border-radius: 6px; background: var(--bg-body); color: var(--text-muted);">Bab ${item.bab}</span>`
            : "";
        return `
          <div class="vocab-item">
            <div class="vocab-main">
              <h3>
                <span>${item.hanzi}</span>
                <span class="vocab-pinyin">${item.pinyin}</span>
                ${babTag}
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

  function getRealDistractors(target) {
    const cleanPinyin = (p) => p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const targetChars = [...target.hanzi];
    const targetPy = cleanPinyin(target.pinyin);

    const scored = VOCAB_DATA.filter((item) => item.id !== target.id).map((item) => {
      let score = 0;
      for (const ch of targetChars) {
        if (item.hanzi.includes(ch)) score += 12;
      }
      const itemPy = cleanPinyin(item.pinyin);
      if (itemPy.slice(0, 2) === targetPy.slice(0, 2)) score += 4;
      if (item.hanzi.length === target.hanzi.length) score += 3;
      if (String(item.bab) === String(target.bab)) score += 2;
      score += Math.random() * 2.5;
      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((s) => s.item);
  }

  // Segmentasi kalimat contoh Mandarin menjadi potongan frasa/kata alami untuk Susun Kalimat
  function segmentChineseSentence(sentence, targetWord) {
    // Hapus tanda baca akhir untuk potongan lebih rapi, atau biarkan menyatu dengan kata terakhir
    const cleaned = sentence.replace(/[。！？，、；：“”‘’（）()]/g, " ").trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);

    let rawTokens = [];
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const segmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
      for (const part of parts) {
        // Pastikan kata target tetap utuh sebagai 1 blok
        const subParts = part.split(targetWord);
        subParts.forEach((sp, idx) => {
          if (sp) {
            for (const seg of segmenter.segment(sp)) {
              if (seg.segment.trim()) rawTokens.push(seg.segment);
            }
          }
          if (idx < subParts.length - 1) {
            rawTokens.push(targetWord);
          }
        });
      }
    } else {
      rawTokens = [...cleaned.replace(/\s+/g, "")];
    }

    // Jika potongan terlalu banyak (> 8 blok), gabungkan beberapa potongan pendek yang bersebelahan
    while (rawTokens.length > 7) {
      let minIdx = 0;
      let minLen = 999;
      for (let i = 0; i < rawTokens.length - 1; i++) {
        if (rawTokens[i] === targetWord || rawTokens[i + 1] === targetWord) continue;
        const combinedLen = rawTokens[i].length + rawTokens[i + 1].length;
        if (combinedLen < minLen) {
          minLen = combinedLen;
          minIdx = i;
        }
      }
      rawTokens.splice(minIdx, 2, rawTokens[minIdx] + rawTokens[minIdx + 1]);
    }

    return rawTokens;
  }

  function renderScrambleUI() {
    const answerBox = document.getElementById("scrambleAnswerBox");
    const bankBox = document.getElementById("scrambleBank");
    if (!answerBox || !bankBox) return;

    if (scrambleSelectedIndices.length === 0) {
      answerBox.innerHTML = `<span class="scramble-placeholder">Ketuk potongan kata di bawah sesuai urutan kalimat...</span>`;
    } else {
      answerBox.innerHTML = scrambleSelectedIndices
        .map(
          (tokIdx, orderPos) =>
            `<button class="scramble-chip selected" data-remove-order="${orderPos}">${scrambleTokens[tokIdx].text}</button>`
        )
        .join("");
    }

    bankBox.innerHTML = scrambleTokens
      .map((tok, idx) => {
        const isUsed = scrambleSelectedIndices.includes(idx);
        return `<button class="scramble-chip ${isUsed ? "used" : ""}" data-pick-tok="${idx}">${tok.text}</button>`;
      })
      .join("");
  }

  function startQuiz() {
    stopAutoPlay();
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
    const optionsContainer = document.getElementById("quizOptions");
    const scrambleArea = document.getElementById("scrambleArea");

    const feedback = document.getElementById("quizFeedback");
    const nextBtn = document.getElementById("nextQuizBtn");
    if (feedback) feedback.classList.add("hidden");
    if (nextBtn) nextBtn.classList.add("hidden");
    if (quizSubEl) quizSubEl.classList.add("hidden");

    if (currentQuizType === "scramble") {
      // Mode Susun Kalimat
      if (optionsContainer) optionsContainer.classList.add("hidden");
      if (scrambleArea) scrambleArea.classList.remove("hidden");
      if (audioBtn) audioBtn.classList.add("hidden");

      quizHanziEl.textContent = "Susun menjadi kalimat yang benar:";
      quizHanziEl.style.fontSize = "1.1rem";
      quizHanziEl.style.color = "var(--text-muted)";

      const orderedTokens = segmentChineseSentence(q.contohZh, q.hanzi);
      const indexed = orderedTokens.map((text, originalIndex) => ({ text, originalIndex }));

      // Acak urutan token sampai berbeda dari urutan aslinya
      let shuffled = [...indexed];
      if (shuffled.length > 1) {
        let attempts = 0;
        while (
          attempts < 10 &&
          shuffled.map((t) => t.text).join("") === orderedTokens.join("")
        ) {
          shuffled.sort(() => Math.random() - 0.5);
          attempts++;
        }
      }

      scrambleTokens = shuffled;
      scrambleSelectedIndices = [];
      renderScrambleUI();
      return;
    }

    // Mode Pilihan Ganda (4 opsi)
    quizHanziEl.style.color = "";
    if (optionsContainer) optionsContainer.classList.remove("hidden");
    if (scrambleArea) scrambleArea.classList.add("hidden");

    const distractors = getRealDistractors(q);
    const options = [q, ...distractors].sort(() => Math.random() - 0.5);

    if (currentQuizType === "listening_to_hanzi") {
      // Mode Kuis Mendengar (Audio Only)
      quizHanziEl.textContent = "🎧";
      quizHanziEl.style.fontSize = "3.2rem";
      quizHanziEl.style.lineHeight = "1.2";

      if (quizSubEl) {
        quizSubEl.textContent = "Dengarkan suara lalu pilih Hanzi yang tepat";
        quizSubEl.classList.remove("hidden");
      }
      if (audioBtn) audioBtn.classList.remove("hidden");

      // Langsung putar suara kosakata saat soal muncul
      speakMandarin(q.hanzi);

      if (optionsContainer) {
        optionsContainer.innerHTML = options
          .map(
            (opt) =>
              `<button class="quiz-option-btn" style="font-size: 1.4rem; text-align: center; letter-spacing: 2px;" data-option-id="${opt.id}">${opt.hanzi}</button>`
          )
          .join("");
      }
    } else if (currentQuizType === "cloze") {
      const maskedSentence = q.contohZh.includes(q.hanzi)
        ? q.contohZh.replaceAll(q.hanzi, " ____ ")
        : `${q.contohZh} (____)`;

      quizHanziEl.textContent = maskedSentence;
      quizHanziEl.style.fontSize = "1.5rem";
      quizHanziEl.style.lineHeight = "1.6";
      if (audioBtn) audioBtn.classList.add("hidden");

      if (optionsContainer) {
        optionsContainer.innerHTML = options
          .map(
            (opt) =>
              `<button class="quiz-option-btn" style="font-size: 1.4rem; text-align: center; letter-spacing: 2px;" data-option-id="${opt.id}">${opt.hanzi}</button>`
          )
          .join("");
      }
    } else if (currentQuizType === "meaning_to_hanzi") {
      quizHanziEl.textContent = q.arti;
      quizHanziEl.style.fontSize = "1.45rem";
      quizHanziEl.style.lineHeight = "1.5";
      if (audioBtn) audioBtn.classList.add("hidden");

      if (optionsContainer) {
        optionsContainer.innerHTML = options
          .map(
            (opt) =>
              `<button class="quiz-option-btn" style="font-size: 1.4rem; text-align: center; letter-spacing: 2px;" data-option-id="${opt.id}">${opt.hanzi}</button>`
          )
          .join("");
      }
    } else {
      // Hanzi -> Tebak Arti
      quizHanziEl.textContent = q.hanzi;
      quizHanziEl.style.fontSize = "3rem";
      quizHanziEl.style.lineHeight = "1.2";
      if (audioBtn) audioBtn.classList.remove("hidden");

      if (optionsContainer) {
        optionsContainer.innerHTML = options
          .map((opt) => `<button class="quiz-option-btn" data-option-id="${opt.id}">${opt.arti}</button>`)
          .join("");
      }
    }
  }

  function finishQuizQuestion(correctItem, isCorrect) {
    quizAnswered = true;
    updateWordLearnedState(correctItem.id, isCorrect);

    if (isCorrect) {
      quizScore += 1;
    }
    document.getElementById("quizScore").textContent = `Benar: ${quizScore} / ${quizQuestions.length}`;

    if (currentQuizType === "cloze" || currentQuizType === "scramble") {
      const quizHanziEl = document.getElementById("quizHanzi");
      if (quizHanziEl) {
        quizHanziEl.textContent = correctItem.contohZh;
        quizHanziEl.style.fontSize = "1.45rem";
        quizHanziEl.style.color = "";
      }
      speakMandarin(correctItem.contohZh);
    } else if (currentQuizType === "listening_to_hanzi") {
      const quizHanziEl = document.getElementById("quizHanzi");
      if (quizHanziEl) {
        quizHanziEl.textContent = correctItem.hanzi;
        quizHanziEl.style.fontSize = "3rem";
      }
      speakMandarin(correctItem.hanzi);
    } else if (currentQuizType === "meaning_to_hanzi") {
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
      nextBtn.textContent = quizIndex + 1 < quizQuestions.length ? "Soal Berikutnya →" : "Selesai & Ulangi ↺";
      nextBtn.classList.remove("hidden");
    }

    requestAnimationFrame(() => {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "smooth"
      });
    });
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

    if (e.target.closest("#autoPlayBtn")) {
      toggleAutoPlay();
      return;
    }

    const chapterBtn = e.target.closest(".chapter-btn");
    if (chapterBtn) {
      document.querySelectorAll(".chapter-btn").forEach((b) => b.classList.remove("active"));
      chapterBtn.classList.add("active");
      currentChapter = chapterBtn.dataset.chapter;

      if (customMergePanel) {
        customMergePanel.classList.toggle("hidden", currentChapter !== "all");
      }

      syncMergeChipsUI();
      buildDeck(false);
      renderList();
      if (quizView && quizView.classList.contains("active")) startQuiz();
      return;
    }

    const mergeChip = e.target.closest(".merge-chip");
    if (mergeChip) {
      const ch = mergeChip.dataset.mergeCh;
      if (mergedChapters.includes(ch)) {
        if (mergedChapters.length > 1) {
          mergedChapters = mergedChapters.filter((item) => item !== ch);
        }
      } else {
        mergedChapters.push(ch);
      }
      syncMergeChipsUI();
      buildDeck(false);
      renderList();
      if (quizView && quizView.classList.contains("active")) startQuiz();
      return;
    }

    if (e.target.closest("#selectAllMergeBtn")) {
      mergedChapters = [...ALL_CHAPTERS];
      syncMergeChipsUI();
      buildDeck(false);
      renderList();
      if (quizView && quizView.classList.contains("active")) startQuiz();
      return;
    }

    const modeBtn = e.target.closest(".mode-btn");
    if (modeBtn) {
      stopAutoPlay();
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

    // --- INTERAKSI SUSUN KALIMAT ---
    const pickTokBtn = e.target.closest("[data-pick-tok]");
    if (pickTokBtn && !quizAnswered) {
      const tokIdx = Number(pickTokBtn.dataset.pickTok);
      if (!scrambleSelectedIndices.includes(tokIdx)) {
        scrambleSelectedIndices.push(tokIdx);
        renderScrambleUI();
      }
      return;
    }

    const removeOrderBtn = e.target.closest("[data-remove-order]");
    if (removeOrderBtn && !quizAnswered) {
      const orderPos = Number(removeOrderBtn.dataset.removeOrder);
      scrambleSelectedIndices.splice(orderPos, 1);
      renderScrambleUI();
      return;
    }

    if (e.target.closest("#clearScrambleBtn") && !quizAnswered) {
      scrambleSelectedIndices = [];
      renderScrambleUI();
      return;
    }

    if (e.target.closest("#checkScrambleBtn") && !quizAnswered) {
      if (scrambleSelectedIndices.length === 0) return;
      const correctItem = quizQuestions[quizIndex];
      const userBuilt = scrambleSelectedIndices.map((idx) => scrambleTokens[idx].text).join("");
      const expectedClean = correctItem.contohZh.replace(/[。！？，、；：“”‘’（）()\s]/g, "");
      const isCorrect = userBuilt === expectedClean;

      finishQuizQuestion(correctItem, isCorrect);
      return;
    }

    // --- INTERAKSI PILIHAN GANDA ---
    const quizOpt = e.target.closest("[data-option-id]");
    if (quizOpt && !quizAnswered) {
      const correctItem = quizQuestions[quizIndex];
      const selectedId = quizOpt.dataset.optionId;
      const isCorrect = selectedId === correctItem.id;

      document.querySelectorAll(".quiz-option-btn").forEach((btn) => {
        const optId = btn.dataset.optionId;
        const optData = VOCAB_DATA.find((v) => v.id === optId);
        if (optData && currentQuizType !== "hanzi_to_meaning") {
          btn.innerHTML = `<strong>${optData.hanzi}</strong> <span style="font-size: 0.9rem; opacity: 0.85;">(${optData.pinyin})</span>`;
        }
        if (optId === correctItem.id) btn.classList.add("correct");
        else if (btn === quizOpt) btn.classList.add("wrong");
      });

      finishQuizQuestion(correctItem, isCorrect);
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

  syncMergeChipsUI();
  buildDeck(false);
  renderList();
});
