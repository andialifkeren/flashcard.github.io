document.addEventListener("DOMContentLoaded", () => {
  // Cek apakah data.js berhasil dimuat
  if (typeof VOCAB_DATA === "undefined" || !Array.isArray(VOCAB_DATA)) {
    alert("File data.js belum terbaca! Pastikan nama file persis 'data.js' dan berada satu folder dengan index.html.");
    return;
  }

  let currentChapter = "16";
  let currentFilter = "all";
  let currentQuizFilter = "all";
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

  // Muat daftar suara sistem iOS sejak awal
  function loadVoices() {
    if ("speechSynthesis" in window) {
      availableVoices = window.speechSynthesis.getVoices();
    }
  }
  loadVoices();
  if ("speechSynthesis" in window && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  // Tema Gelap / Terang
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
    document.getElementById("quizHanzi").textContent = q.hanzi;

    const feedback = document.getElementById("quizFeedback");
    const nextBtn = document.getElementById("nextQuizBtn");
    if (feedback) feedback.classList.add("hidden");
    if (nextBtn) nextBtn.classList.add("hidden");

    const distractors = VOCAB_DATA.filter((item) => item.id !== q.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const options = [q, ...distractors].sort(() => Math.random() - 0.5);
    const optionsContainer = document.getElementById("quizOptions");

    if (optionsContainer) {
      optionsContainer.innerHTML = options
        .map((opt) => `<button class="quiz-option-btn" data-option-id="${opt.id}">${opt.arti}</button>`)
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
        if (btn.dataset.optionId === correctItem.id) btn.classList.add("correct");
        else if (btn === quizOpt) btn.classList.add("wrong");
      });

      updateWordLearnedState(correctItem.id, isCorrect);

      if (isCorrect) {
        quizScore += 1;
      }
      document.getElementById("quizScore").textContent = `Benar: ${quizScore} / ${quizQuestions.length}`;

      const statusBadge = isCorrect
        ? `<div style="color: var(--success); font-weight: 700; margin-bottom: 6px;">✅ Benar! Masuk daftar Sudah Hafal</div>`
        : `<div style="color: var(--danger); font-weight: 700; margin-bottom: 6px;">❌ Salah! Kembali ke daftar Belum Hafal</div>`;

      const feedback = document.getElementById("quizFeedback");
      if (feedback) {
        feedback.innerHTML = `
          ${statusBadge}
          <strong>${correctItem.hanzi} (${correctItem.pinyin})</strong>: ${correctItem.arti}<br>
          <em>${correctItem.contohZh}</em><br>
          <small style="color: var(--primary);">${correctItem.contohPinyin || ""}</small>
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

  // Jalankan pertama kali
  buildDeck(false);
  renderList();
});
