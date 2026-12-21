/**
 * ============================================================================
 * AbdoHany.Files — Interactive Quizzes & Instant Explanation Engine (js/quizzes.js)
 * ============================================================================
 * يدعم:
 * - التنظيم الهرمي (الفرقة ← الترم ← المادة ← الفصل/الموضوع)
 * - أنواع الأسئلة: MCQ, True/False, Code Output مع إبراز الصياغة البرمجية
 * - التصحيح الفوري مع تمييز الإجابة الخاطئة بالأحمر والصحيحة بالأخضر + صندوق "شرح الإجابة"
 * - مؤقت اختياري، شريط تقدم، حفظ أفضل الدرجات في localStorage (جاهز للمزامنة السحابية Phase 3)
 * - إعادة الأسئلة الخاطئة فقط لإتقان نقاط الضعف
 * ============================================================================
 */

(function (global) {
  "use strict";

  const SCORES_STORAGE_KEY = "abdohany_files_quiz_scores_v1";
  const CUSTOM_QUIZZES_KEY = "abdohany_files_custom_quizzes_v1";

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * إبراز بسيط وآمن لصياغة C++ داخل كتل الكود
   */
  function highlightCppCode(rawCode) {
    let html = escapeHtml(rawCode || "");
    // Comments
    html = html.replace(/(\/\/[^\n]*)/g, '<span class="tok-comment">$1</span>');
    // Strings
    html = html.replace(/(&quot;[^&]*?&quot;)/g, '<span class="tok-string">$1</span>');
    // Preprocessor
    html = html.replace(/(#\s*(?:include|define)\b[^\n]*)/g, '<span class="tok-prep">$1</span>');
    // Keywords
    html = html.replace(
      /\b(int|double|float|char|bool|void|const|static|class|struct|public|private|protected|virtual|override|return|if|else|for|while|do|switch|case|break|continue|new|delete|nullptr|using|namespace|std|cout|cin|endl|static_cast)\b/g,
      '<span class="tok-kw">$1</span>'
    );
    // Numbers
    html = html.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    return html;
  }

  /**
   * تنسيق النص المضمّن الذي يحتوي على كود بين علامتي `...`
   */
  function formatInlineCode(text) {
    return escapeHtml(text).replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  function formatSeconds(sec) {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  async function loadScores() {
    try {
      if (QuizEngine.syncAdapter && typeof QuizEngine.syncAdapter.pull === "function") {
        try {
          const remoteScores = await QuizEngine.syncAdapter.pull();
          if (remoteScores && typeof remoteScores === "object") {
            localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(remoteScores));
            return remoteScores;
          }
        } catch (e) {
          // Fallback to local
        }
      }
      const raw = localStorage.getItem(SCORES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function loadQuizzesData() {
    try {
      const saved = localStorage.getItem(CUSTOM_QUIZZES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.quizzes)) return parsed;
      }
    } catch (e) {
      // fallback
    }
    return JSON.parse(JSON.stringify(global.QUIZZES_DATA || { quizzes: [] }));
  }

  const QuizEngine = {
    container: null,
    academicData: null,
    quizzesData: { quizzes: [] },
    scores: {},
    syncAdapter: null, // Phase 3 Cloud Sync hook
    onNotify: null,

    // Browse filters
    filters: {
      levelId: "level-2",
      termId: "term-1",
      subjectId: "all",
      topic: "all"
    },

    // Active runner state
    session: null,
    timerEnabled: true,
    timerHandle: null,

    init(options = {}) {
      this.container =
        options.container || document.getElementById("quizzes-widget-container");
      this.academicData = options.academicData || global.ACADEMIC_DATA || {};
      this.quizzesData = options.quizzesData || loadQuizzesData();
      loadScores().then(scores => {
        this.scores = scores;
        if (!this.session && this.container) {
          this.render();
        }
      });
      this.onNotify =
        typeof options.onNotify === "function" ? options.onNotify : null;
      this.onQuizComplete =
        typeof options.onQuizComplete === "function" ? options.onQuizComplete : null;

      this.filters.levelId = this.academicData.meta?.defaultLevelId || "level-2";
      this.filters.termId = this.academicData.meta?.defaultTermId || "term-1";

      if (this.container) {
        this.render();
      }
      return this;
    },

    setAcademicData(data) {
      this.academicData = data || {};
      if (!this.session && this.container) {
        this.render();
      }
    },

    setContext(levelId, termId) {
      if (levelId) this.filters.levelId = levelId;
      if (termId) this.filters.termId = termId;
      this.filters.subjectId = "all";
      this.filters.topic = "all";
      if (!this.session && this.container) {
        this.render();
      }
    },

    getQuizzesData() {
      return this.quizzesData;
    },

    saveCustomQuizzesData(nextData) {
      this.quizzesData = nextData;
      try {
        localStorage.setItem(CUSTOM_QUIZZES_KEY, JSON.stringify(nextData));
      } catch (e) {
        // ignore
      }
      if (!this.session && this.container) {
        this.render();
      }
    },

    resetCustomQuizzesData() {
      localStorage.removeItem(CUSTOM_QUIZZES_KEY);
      this.quizzesData = JSON.parse(
        JSON.stringify(global.QUIZZES_DATA || { quizzes: [] })
      );
      if (!this.session && this.container) {
        this.render();
      }
    },

    /**
     * Phase 3 Cloud Sync Hook
     */
    async setSyncAdapter(adapter) {
      this.syncAdapter = adapter || null;
      if (this.syncAdapter && typeof this.syncAdapter.pull === "function") {
        try {
          const remoteScores = await this.syncAdapter.pull();
          if (remoteScores && typeof remoteScores === "object") {
            this.scores = remoteScores;
            localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(this.scores));
            if (!this.session && this.container) this.render();
          }
        } catch (e) {
          // keep local scores
        }
      }
    },

    saveScores() {
      try {
        localStorage.setItem(SCORES_STORAGE_KEY, JSON.stringify(this.scores));
      } catch (e) {
        // ignore
      }
      if (this.syncAdapter && typeof this.syncAdapter.push === "function") {
        Promise.resolve(this.syncAdapter.push(this.scores)).catch(() => {});
      }
    },

    recordQuizScore(quizId, score, total) {
      if (!quizId || total <= 0) return;
      const percent = Math.round((score / total) * 100);
      const prev = this.scores[quizId] || {
        bestScore: 0,
        bestPercent: 0,
        attempts: 0
      };
      this.scores[quizId] = {
        bestScore: Math.max(prev.bestScore, score),
        bestPercent: Math.max(prev.bestPercent, percent),
        totalQuestions: total,
        attempts: prev.attempts + 1,
        lastAttemptAt: new Date().toISOString()
      };
      this.saveScores();
    },

    getLevelName(id) {
      const f = (this.academicData.levels || []).find((l) => l.id === id);
      return f ? f.name : id;
    },

    getTermName(id) {
      const f = (this.academicData.terms || []).find((t) => t.id === id);
      return f ? f.name : id;
    },

    getSubjectName(id) {
      const f = (this.academicData.subjects || []).find((s) => s.id === id);
      return f ? f.name : id;
    },

    stopTimer() {
      if (this.timerHandle) {
        clearInterval(this.timerHandle);
        this.timerHandle = null;
      }
    },

    startTimer() {
      this.stopTimer();
      if (!this.timerEnabled || !this.session || this.session.finished) return;
      this.timerHandle = setInterval(() => {
        if (!this.session || this.session.finished) {
          this.stopTimer();
          return;
        }
        this.session.elapsedSeconds += 1;
        const timerEl = document.getElementById("quiz-timer-readout");
        if (timerEl) {
          timerEl.textContent = formatSeconds(this.session.elapsedSeconds);
        }
      }, 1000);
    },

    startQuiz(quizId, subsetQuestions = null, isRetryWrong = false) {
      const quiz = (this.quizzesData.quizzes || []).find((q) => q.id === quizId);
      if (!quiz) return;

      const questions =
        Array.isArray(subsetQuestions) && subsetQuestions.length > 0
          ? subsetQuestions
          : quiz.questions || [];

      if (questions.length === 0) {
        if (this.onNotify) {
          this.onNotify("لسه مفيش أسئلة هنا", "info");
        }
        return;
      }

      this.session = {
        quiz,
        questions,
        isRetryWrong,
        currentIndex: 0,
        selectedOption: null,
        submitted: false,
        hintVisible: false,
        score: 0,
        wrongQuestions: [],
        elapsedSeconds: 0
      };

      this.render();
      this.startTimer();
    },

    exitQuiz() {
      this.stopTimer();
      this.session = null;
      this.render();
    },

    selectOption(idx) {
      if (!this.session || this.session.submitted) return;
      this.session.selectedOption = idx;
      this.render();
    },

    submitAnswer() {
      if (!this.session || this.session.submitted) return;
      if (this.session.selectedOption === null) return;

      const q = this.session.questions[this.session.currentIndex];
      const isCorrect = this.session.selectedOption === q.correctIndex;

      this.session.submitted = true;
      if (isCorrect) {
        this.session.score += 1;
      } else {
        this.session.wrongQuestions.push({
          question: q,
          chosenIndex: this.session.selectedOption
        });
      }

      this.render();
    },

    nextQuestion() {
      if (!this.session) return;
      if (this.session.currentIndex + 1 < this.session.questions.length) {
        this.session.currentIndex += 1;
        this.session.selectedOption = null;
        this.session.submitted = false;
        this.session.hintVisible = false;
        this.render();
      } else {
        this.session.finished = true;
        this.stopTimer();
        if (!this.session.isRetryWrong) {
          this.recordQuizScore(
            this.session.quiz.id,
            this.session.score,
            this.session.questions.length
          );
        }
        if (this.onQuizComplete) this.onQuizComplete();
        this.render();
      }
    },

    render() {
      if (!this.container) return;
      if (this.session) {
        if (this.session.finished) {
          this.renderSummary();
        } else {
          this.renderRunner();
        }
      } else {
        this.renderLobby();
      }
    },

    // ========================================================================
    // View A: Quiz Lobby & Hierarchy Filters
    // ========================================================================
    renderLobby() {
      const levels = this.academicData.levels || [];
      const terms = this.academicData.terms || [];
      const allQuizzes = this.quizzesData.quizzes || [];

      const contextQuizzes = allQuizzes.filter(
        (q) => q.levelId === this.filters.levelId && q.termId === this.filters.termId
      );

      const subjectIdsInQuizzes = Array.from(
        new Set(contextQuizzes.map((q) => q.subjectId).filter(Boolean))
      );

      const filteredBySubject =
        this.filters.subjectId === "all"
          ? contextQuizzes
          : contextQuizzes.filter((q) => q.subjectId === this.filters.subjectId);

      const topics = Array.from(
        new Set(filteredBySubject.map((q) => q.topic).filter(Boolean))
      );

      const finalQuizzes =
        this.filters.topic === "all"
          ? filteredBySubject
          : filteredBySubject.filter((q) => q.topic === this.filters.topic);

      this.container.innerHTML = `
        <div class="quiz-lobby">
          <div class="controls-card quiz-controls-card">
            <div class="selectors-row">
              <div class="selector-group">
                <span class="selector-label"><span class="mono-tag">01::</span> الفرقة الدراسية</span>
                <div class="pill-group">
                  ${levels
                    .map(
                      (lvl) => `
                    <button type="button" class="filter-pill ${lvl.id === this.filters.levelId ? "is-active" : ""}" data-quiz-level="${escapeHtml(lvl.id)}">
                      <span>${escapeHtml(lvl.name)}</span>
                      <span class="pill-code">${escapeHtml(lvl.code || "")}</span>
                    </button>
                  `
                    )
                    .join("")}
                </div>
              </div>

              <div class="selector-group">
                <span class="selector-label"><span class="mono-tag">02::</span> الفصل الدراسي</span>
                <div class="pill-group">
                  ${terms
                    .map(
                      (term) => `
                    <button type="button" class="filter-pill ${term.id === this.filters.termId ? "is-active" : ""}" data-quiz-term="${escapeHtml(term.id)}">
                      <span>${escapeHtml(term.name)}</span>
                      <span class="pill-code">${escapeHtml(term.code || "")}</span>
                    </button>
                  `
                    )
                    .join("")}
                </div>
              </div>
            </div>

            <div class="search-filter-row" style="justify-content: space-between;">
              <div class="dropdown-filters">
                <select class="filter-select" id="quiz-subject-filter" aria-label="تصفية حسب المادة">
                  <option value="all">كل المواد (${contextQuizzes.length} اختبارات)</option>
                  ${subjectIdsInQuizzes
                    .map(
                      (sid) =>
                        `<option value="${escapeHtml(sid)}" ${this.filters.subjectId === sid ? "selected" : ""}>${escapeHtml(this.getSubjectName(sid))}</option>`
                    )
                    .join("")}
                </select>

                <select class="filter-select" id="quiz-topic-filter" aria-label="تصفية حسب الفصل أو الموضوع">
                  <option value="all">كل الفصول / الموضوعات</option>
                  ${topics
                    .map(
                      (tp) =>
                        `<option value="${escapeHtml(tp)}" ${this.filters.topic === tp ? "selected" : ""}>${escapeHtml(tp)}</option>`
                    )
                    .join("")}
                </select>
              </div>

              <label class="search-all-toggle" title="تفعيل أو إيقاف عداد الوقت أثناء الاختبار">
                <input type="checkbox" id="quiz-timer-toggle" ${this.timerEnabled ? "checked" : ""} />
                <span>تفعيل المؤقت (Timer)</span>
              </label>
            </div>
          </div>

          <div class="quiz-cards-grid">
            ${
              finalQuizzes.length === 0
                ? `
              <div class="empty-state" style="grid-column: 1 / -1;">
                <div class="empty-state-code">{ quizzes: [] }</div>
                <h3>لا توجد اختبارات مضافة لهذا الاختيار بعد</h3>
                <p>جرّب اختيار <strong>الفرقة الثانية • الترم الأول</strong> لتجربة اختبارات البرمجة وهياكل البيانات، أو أضف أسئلة جديدة عبر مولّد البيانات.</p>
              </div>
            `
                : finalQuizzes.map((q) => this.renderQuizCard(q)).join("")
            }
          </div>
        </div>
      `;

      this.bindLobbyEvents();
    },

    renderQuizCard(quiz) {
      const saved = this.scores[quiz.id];
      const qCount = (quiz.questions || []).length;

      return `
        <article class="quiz-card" data-quiz-id="${escapeHtml(quiz.id)}">
          <div>
            <div class="quiz-card-top">
              <span class="subject-code-badge">${escapeHtml(this.getSubjectName(quiz.subjectId))}</span>
              <span class="quiz-difficulty-pill">${escapeHtml(quiz.difficulty || "متوسط")}</span>
            </div>
            <div class="quiz-topic-label mono-tag">:: ${escapeHtml(quiz.topic || "موضوع عام")}</div>
            <h3 class="quiz-card-title">${escapeHtml(quiz.title)}</h3>
            <p class="quiz-card-desc">${escapeHtml(quiz.description || "")}</p>
          </div>

          <div class="quiz-card-bottom">
            <div class="quiz-card-stats">
              <span class="mono-num">❓ ${qCount} أسئلة</span>
              <span class="mono-num">⏱️ ~${quiz.estimatedMinutes || 5} د</span>
              ${
                saved
                  ? `<span class="quiz-best-badge mono-num">🏆 الأفضل: ${saved.bestPercent}%</span>`
                  : `<span class="quiz-unattempted-badge">لم يُجرَّب بعد</span>`
              }
            </div>
            <button type="button" class="btn btn-primary quiz-start-btn" data-start-quiz="${escapeHtml(quiz.id)}">
              <span>ابدأ الاختبار</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>
          </div>
        </article>
      `;
    },

    bindLobbyEvents() {
      this.container.querySelectorAll("[data-quiz-level]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.filters.levelId = btn.getAttribute("data-quiz-level");
          this.filters.subjectId = "all";
          this.filters.topic = "all";
          this.render();
        });
      });

      this.container.querySelectorAll("[data-quiz-term]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.filters.termId = btn.getAttribute("data-quiz-term");
          this.filters.subjectId = "all";
          this.filters.topic = "all";
          this.render();
        });
      });

      const subjSel = document.getElementById("quiz-subject-filter");
      if (subjSel) {
        subjSel.addEventListener("change", (e) => {
          this.filters.subjectId = e.target.value;
          this.filters.topic = "all";
          this.render();
        });
      }

      const topicSel = document.getElementById("quiz-topic-filter");
      if (topicSel) {
        topicSel.addEventListener("change", (e) => {
          this.filters.topic = e.target.value;
          this.render();
        });
      }

      const timerToggle = document.getElementById("quiz-timer-toggle");
      if (timerToggle) {
        timerToggle.addEventListener("change", (e) => {
          this.timerEnabled = e.target.checked;
        });
      }

      this.container.querySelectorAll("[data-start-quiz]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.startQuiz(btn.getAttribute("data-start-quiz"));
        });
      });
    },

    // ========================================================================
    // View B: Active Quiz Runner & Instant Error Explanation
    // ========================================================================
    renderRunner() {
      const s = this.session;
      const q = s.questions[s.currentIndex];
      const total = s.questions.length;
      const progressPercent = Math.round(((s.currentIndex + (s.submitted ? 1 : 0)) / total) * 100);
      const isCorrect = s.submitted && s.selectedOption === q.correctIndex;
      const isWrong = s.submitted && s.selectedOption !== q.correctIndex;

      const typeLabelMap = {
        mcq: "اختيار من متعدد",
        tf: "صح أو خطأ",
        code: "تتبع مخرجات الكود"
      };
      const letters = ["A", "B", "C", "D", "E"];
      const questionHints = Array.isArray(q.hints)
        ? q.hints.map((h) => String(h || "").trim()).filter(Boolean)
        : q.hint
          ? [String(q.hint).trim()].filter(Boolean)
          : [];

      this.container.innerHTML = `
        <div class="quiz-runner-card">
          <!-- Runner Header -->
          <div class="quiz-runner-header">
            <div>
              <div class="quiz-runner-meta">
                <span class="mono-tag">${escapeHtml(s.quiz.topic)}</span>
                ${
                  s.isRetryWrong
                    ? `<span class="quiz-retry-pill">وضع مراجعة الأخطاء</span>`
                    : ""
                }
              </div>
              <h2 class="quiz-runner-title">${escapeHtml(s.quiz.title)}</h2>
            </div>

            <div class="quiz-runner-hud">
              <span class="hud-chip mono-num">سؤال ${s.currentIndex + 1} من ${total}</span>
              <span class="hud-chip hud-chip--score mono-num">النقاط: ${s.score}</span>
              ${
                this.timerEnabled
                  ? `<span class="hud-chip hud-chip--timer mono-num" id="quiz-timer-readout">${formatSeconds(s.elapsedSeconds)}</span>`
                  : ""
              }
              <button type="button" class="btn btn-ghost btn-sm" id="quiz-exit-btn">خروج</button>
            </div>
          </div>

          <div class="todo-progress-track" style="margin-bottom: 1.1rem;">
            <div class="todo-progress-fill" style="width: ${progressPercent}%"></div>
          </div>

          <!-- Question Body -->
          <div class="quiz-question-box">
            <span class="quiz-q-type-badge mono-tag">${escapeHtml(typeLabelMap[q.type] || "سؤال")}</span>
            <h3 class="quiz-q-prompt">${formatInlineCode(q.prompt)}</h3>

            ${
              q.code
                ? `<pre class="quiz-code-block" dir="ltr"><code>${highlightCppCode(q.code)}</code></pre>`
                : ""
            }

            ${
              questionHints.length > 0
                ? `
              <div class="quiz-hint-wrap">
                <button type="button" class="btn btn-ghost btn-sm quiz-hint-toggle" id="quiz-hint-toggle-btn">
                  💡 ${s.hintVisible ? "إخفاء التلميح" : `عرض تلميح (${questionHints.length})`}
                </button>
                ${
                  s.hintVisible
                    ? `
                  <div class="quiz-hint-box" role="note">
                    ${questionHints
                      .map(
                        (h, hi) =>
                          `<div class="quiz-hint-item"><span class="mono-tag">HINT${questionHints.length > 1 ? ` ${hi + 1}` : ""}::</span> <span>${formatInlineCode(h)}</span></div>`
                      )
                      .join("")}
                  </div>
                `
                    : ""
                }
              </div>
            `
                : ""
            }

            <!-- Options -->
            <div class="quiz-options-list" role="radiogroup" aria-label="خيارات الإجابة">
              ${(q.options || [])
                .map((opt, idx) => {
                  let stateClass = "";
                  if (!s.submitted) {
                    if (s.selectedOption === idx) stateClass = "is-selected";
                  } else {
                    if (idx === q.correctIndex) stateClass = "is-correct";
                    else if (idx === s.selectedOption && idx !== q.correctIndex)
                      stateClass = "is-wrong";
                  }

                  return `
                    <button
                      type="button"
                      class="quiz-option-btn ${stateClass}"
                      data-quiz-option="${idx}"
                      ${s.submitted ? "disabled" : ""}
                    >
                      <span class="quiz-option-letter mono-tag">${letters[idx] || idx + 1}</span>
                      <span class="quiz-option-text">${formatInlineCode(opt)}</span>
                      ${
                        s.submitted && idx === q.correctIndex
                          ? `<span class="quiz-option-status">✓ الإجابة الصحيحة</span>`
                          : ""
                      }
                      ${
                        s.submitted && idx === s.selectedOption && idx !== q.correctIndex
                          ? `<span class="quiz-option-status">✕ إجابتك</span>`
                          : ""
                      }
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>

          <!-- Instant Feedback & Explanation Box -->
          ${
            s.submitted
              ? `
            <div class="quiz-feedback-box ${isCorrect ? "feedback-correct" : "feedback-wrong"}" role="status">
              <div class="feedback-header">
                <strong>
                  ${
                    isCorrect
                      ? "عاش! إجابة صح 👏"
                      : "للأسف غلط — بص على الشرح ده:"
                  }
                </strong>
              </div>
              ${
                isWrong
                  ? `
                <div class="explanation-card">
                  <div class="explanation-label">
                    <span class="mono-tag">::</span>
                    <strong>شرح الإجابة</strong>
                  </div>
                  <p class="explanation-text">${formatInlineCode(q.explanation || "الإجابة الصحيحة موضحة باللون الأخضر أعلاه.")}</p>
                </div>
              `
                  : ""
              }
              ${
                q.takeaway
                  ? `
                <div class="takeaway-line">
                  <span class="mono-tag">KEY::</span>
                  <span>${formatInlineCode(q.takeaway)}</span>
                </div>
              `
                  : ""
              }
            </div>
          `
              : ""
          }

          <!-- Action Bar -->
          <div class="quiz-runner-actions">
            ${
              !s.submitted
                ? `
              <button
                type="button"
                class="btn btn-primary"
                id="quiz-submit-btn"
                ${s.selectedOption === null ? "disabled" : ""}
              >
                تأكيد الإجابة
              </button>
            `
                : `
              <button type="button" class="btn btn-teal" id="quiz-next-btn">
                ${
                  s.currentIndex + 1 < total
                    ? "السؤال التالي ←"
                    : "عرض النتيجة النهائية 🏆"
                }
              </button>
            `
            }
          </div>
        </div>
      `;

      this.bindRunnerEvents();
    },

    bindRunnerEvents() {
      document.getElementById("quiz-exit-btn")?.addEventListener("click", () => {
        this.exitQuiz();
      });

      this.container.querySelectorAll("[data-quiz-option]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.selectOption(Number(btn.getAttribute("data-quiz-option")));
        });
      });

      document.getElementById("quiz-submit-btn")?.addEventListener("click", () => {
        this.submitAnswer();
      });

      document.getElementById("quiz-next-btn")?.addEventListener("click", () => {
        this.nextQuestion();
      });

      document.getElementById("quiz-hint-toggle-btn")?.addEventListener("click", () => {
        if (!this.session) return;
        this.session.hintVisible = !this.session.hintVisible;
        this.render();
      });
    },

    // ========================================================================
    // View C: End Summary & Retry Wrong Questions
    // ========================================================================
    renderSummary() {
      const s = this.session;
      const total = s.questions.length;
      const percent = Math.round((s.score / total) * 100);
      const wrongCount = s.wrongQuestions.length;

      // Play success sound if score is good (>= 50%)
      if (percent >= 50 && window.SoundFX) {
        window.SoundFX.playQuizSuccess();
      } else if (percent < 50 && window.SoundFX) {
        window.SoundFX.playError();
      }

      let mastery = { title: "محتاج تراجع شوية كمان", badge: "📚", cls: "mastery-low" };
      if (percent >= 90) mastery = { title: "وحش! ممتاز جداً!", badge: "🏆", cls: "mastery-high" };
      else if (percent >= 75) mastery = { title: "شغل عالي أوي!", badge: "⭐", cls: "mastery-good" };
      else if (percent >= 50) mastery = { title: "كويس جداً — كمّل تدريب", badge: "👍", cls: "mastery-mid" };

      const saved = this.scores[s.quiz.id];

      this.container.innerHTML = `
        <div class="quiz-summary-card">
          <div class="summary-hero">
            <div class="summary-badge ${mastery.cls}">${mastery.badge} ${mastery.title}</div>
            <h2 class="summary-title">${escapeHtml(s.quiz.title)}</h2>

            <div class="summary-metrics">
              <div class="summary-metric">
                <span class="stat-label">الدرجة النهائية</span>
                <strong class="mono-num">${s.score} / ${total}</strong>
              </div>
              <div class="summary-metric">
                <span class="stat-label">النسبة المئوية</span>
                <strong class="mono-num">${percent}%</strong>
              </div>
              ${
                this.timerEnabled
                  ? `
                <div class="summary-metric">
                  <span class="stat-label">الوقت المستغرق</span>
                  <strong class="mono-num">${formatSeconds(s.elapsedSeconds)}</strong>
                </div>
              `
                  : ""
              }
              ${
                saved
                  ? `
                <div class="summary-metric">
                  <span class="stat-label">أفضل نتيجة مسجلة</span>
                  <strong class="mono-num">${saved.bestPercent}%</strong>
                </div>
              `
                  : ""
              }
            </div>
          </div>

          ${
            wrongCount > 0
              ? `
            <div class="summary-wrong-review">
              <h3>الأسئلة التي تحتاج مراجعة (${wrongCount})</h3>
              <div class="wrong-review-list">
                ${s.wrongQuestions
                  .map(
                    ({ question, chosenIndex }) => `
                  <div class="wrong-review-item">
                    <div class="wrong-review-q">${formatInlineCode(question.prompt)}</div>
                    <div class="wrong-review-answers">
                      <span class="badge-wrong">إجابتك: ${formatInlineCode(question.options[chosenIndex])}</span>
                      <span class="badge-correct">الصحيحة: ${formatInlineCode(question.options[question.correctIndex])}</span>
                    </div>
                    <p class="wrong-review-exp">${formatInlineCode(question.explanation || "")}</p>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>
          `
              : `
            <div class="quiz-feedback-box feedback-correct" style="text-align:center;">
              <strong>قفلته! كل الإجابات صح 🎉</strong>
            </div>
          `
          }

          <div class="summary-actions">
            ${
              wrongCount > 0
                ? `
              <button type="button" class="btn btn-teal" id="retry-wrong-btn">
                إعادة الأسئلة الخاطئة فقط (${wrongCount})
              </button>
            `
                : ""
            }
            <button type="button" class="btn btn-primary" id="retry-all-btn">
              إعادة الاختبار كاملاً
            </button>
            <button type="button" class="btn btn-outline" id="back-to-quizzes-btn">
              العودة لقائمة الاختبارات
            </button>
          </div>
        </div>
      `;

      document.getElementById("retry-wrong-btn")?.addEventListener("click", () => {
        const subset = s.wrongQuestions.map((w) => w.question);
        this.startQuiz(s.quiz.id, subset, true);
      });

      document.getElementById("retry-all-btn")?.addEventListener("click", () => {
        this.startQuiz(s.quiz.id);
      });

      document.getElementById("back-to-quizzes-btn")?.addEventListener("click", () => {
        this.exitQuiz();
      });
    }
  };

  // ==========================================================================
  // Quiz Bank Importer (.json, .csv, fixed .txt) + Validation & Templates
  // ==========================================================================
  const VALID_TYPES = ["mcq", "tf", "code"];
  const LETTER_INDEX_MAP = { a: 0, b: 1, c: 2, d: 3, e: 4 };

  function stripBom(text) {
    return String(text || "").replace(/^\uFEFF/, "");
  }

  function normalizeType(rawType, code, options) {
    const t = String(rawType || "").trim().toLowerCase();
    if (VALID_TYPES.includes(t)) return t;
    if (t === "true/false" || t === "true_false" || t === "boolean") return "tf";
    if (code && String(code).trim()) return "code";
    if (
      Array.isArray(options) &&
      options.length === 2 &&
      options.every((o) => /^(صح|خطأ|true|false)$/i.test(String(o).trim()))
    ) {
      return "tf";
    }
    return "mcq";
  }

  function parseHintsList(rawHints, rawSingleHint, rawTakeaway) {
    const list = [];
    const pushSplit = (val) => {
      if (Array.isArray(val)) {
        val.forEach((v) => pushSplit(v));
        return;
      }
      if (val == null) return;
      String(val)
        .split(/\s*\|\s*|\n+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => list.push(s));
    };
    pushSplit(rawHints);
    pushSplit(rawSingleHint);
    if (list.length === 0 && rawTakeaway) {
      pushSplit(rawTakeaway);
    }
    return Array.from(new Set(list));
  }

  function resolveCorrectIndex(rawCorrect, rawCorrectIndex, options) {
    if (
      rawCorrectIndex !== undefined &&
      rawCorrectIndex !== null &&
      String(rawCorrectIndex).trim() !== ""
    ) {
      const idx = Number(rawCorrectIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < options.length) {
        return idx;
      }
      return -1;
    }

    if (rawCorrect === undefined || rawCorrect === null) return -1;
    const val = String(rawCorrect).trim();
    if (!val) return -1;

    // 1. Exact option text match (case-insensitive)
    const exactIdx = options.findIndex(
      (opt) => opt.trim().toLowerCase() === val.toLowerCase()
    );
    if (exactIdx !== -1) return exactIdx;

    // 2. Letter A-E
    const lower = val.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(LETTER_INDEX_MAP, lower)) {
      const idx = LETTER_INDEX_MAP[lower];
      return idx < options.length ? idx : -1;
    }

    // 3. 1-based number (1..N)
    if (/^\d+$/.test(val)) {
      const num = Number(val);
      if (num >= 1 && num <= options.length) {
        return num - 1;
      }
      return -1;
    }

    return -1;
  }

  function parseCsvRows(text) {
    const clean = stripBom(text);
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cell);
          cell = "";
        } else if (ch === "\r" && next === "\n") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          row.push(cell);
          rows.push(row);
          row = [];
          cell = "";
        } else {
          cell += ch;
        }
      }
    }

    if (cell.length > 0 || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }

    return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
  }

  function parseJSONBank(content) {
    const parsed = JSON.parse(stripBom(content));
    let items = [];
    if (Array.isArray(parsed)) {
      items = parsed;
    } else if (parsed && Array.isArray(parsed.questions)) {
      items = parsed.questions;
    } else if (parsed && Array.isArray(parsed.quizzes)) {
      items = parsed.quizzes.flatMap((qz) =>
        Array.isArray(qz.questions) ? qz.questions : []
      );
    } else {
      throw new Error(
        "صيغة JSON غير مدعومة: يجب أن يكون الملف مصفوفة أسئلة أو كائناً يحتوي على مصفوفة questions."
      );
    }

    return items.map((item, idx) => {
      if (!item || typeof item !== "object") {
        return { _rawIndex: idx + 1, prompt: "", options: [], explanation: "" };
      }
      let options = [];
      if (Array.isArray(item.options)) {
        options = item.options.map((o) => String(o ?? "").trim()).filter(Boolean);
      } else if (typeof item.options === "string") {
        options = item.options
          .split(/\s*\|\s*|\s*;\s*/)
          .map((o) => o.trim())
          .filter(Boolean);
      } else {
        options = [
          item.optionA ?? item.option_a ?? item.a,
          item.optionB ?? item.option_b ?? item.b,
          item.optionC ?? item.option_c ?? item.c,
          item.optionD ?? item.option_d ?? item.d,
          item.optionE ?? item.option_e ?? item.e
        ]
          .map((o) => (o == null ? "" : String(o).trim()))
          .filter(Boolean);
      }

      return {
        _rawIndex: idx + 1,
        type: item.type,
        prompt: item.prompt ?? item.question ?? item.text ?? item.q ?? "",
        code: item.code ?? "",
        options,
        correctIndex: item.correctIndex,
        correctAnswer:
          item.correctAnswer ?? item.answer ?? item.correct ?? undefined,
        explanation: item.explanation ?? item.explain ?? item.reason ?? "",
        hints: item.hints,
        hint: item.hint,
        takeaway: item.takeaway
      };
    });
  }

  function parseCSVBank(content) {
    const table = parseCsvRows(content);
    if (table.length < 2) {
      throw new Error("ملف CSV فارغ أو لا يحتوي على صفوف بيانات بعد الترويسة.");
    }

    const headers = table[0].map((h) =>
      String(h || "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_")
    );

    const getCol = (row, aliases) => {
      for (const alias of aliases) {
        const idx = headers.indexOf(alias);
        if (idx !== -1 && idx < row.length) {
          return String(row[idx] ?? "").trim();
        }
      }
      return "";
    };

    return table.slice(1).map((row, idx) => {
      const optionsCol = getCol(row, ["options", "choices"]);
      let options = [];
      if (optionsCol) {
        options = optionsCol
          .split(/\s*\|\s*|\s*;\s*/)
          .map((o) => o.trim())
          .filter(Boolean);
      } else {
        options = [
          getCol(row, ["option_a", "optiona", "option_1", "option1", "a"]),
          getCol(row, ["option_b", "optionb", "option_2", "option2", "b"]),
          getCol(row, ["option_c", "optionc", "option_3", "option3", "c"]),
          getCol(row, ["option_d", "optiond", "option_4", "option4", "d"]),
          getCol(row, ["option_e", "optione", "option_5", "option5", "e"])
        ].filter(Boolean);
      }

      const rawCorrectIdx = getCol(row, ["correct_index", "correctindex"]);
      const rawCorrectAns = getCol(row, [
        "correct_answer",
        "correctanswer",
        "answer",
        "correct"
      ]);

      return {
        _rawIndex: idx + 1,
        type: getCol(row, ["type", "question_type"]),
        prompt: getCol(row, ["prompt", "question", "text", "q"]),
        code: getCol(row, ["code", "snippet"]),
        options,
        correctIndex: rawCorrectIdx !== "" ? rawCorrectIdx : undefined,
        correctAnswer: rawCorrectAns,
        explanation: getCol(row, ["explanation", "explain", "reason"]),
        hints: getCol(row, ["hints", "hint"]),
        takeaway: getCol(row, ["takeaway", "key"])
      };
    });
  }

  function parseTXTBank(content) {
    const clean = stripBom(content).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const rawBlocks = clean
      .split(/\n\s*(?:---|===)\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean);

    if (rawBlocks.length === 0) {
      throw new Error("ملف TXT فارغ أو لا يحتوي على أسئلة بصيغة صالحة.");
    }

    return rawBlocks.map((block, idx) => {
      const lines = block.split("\n");
      const item = {
        _rawIndex: idx + 1,
        type: "",
        prompt: "",
        code: "",
        options: [],
        correctAnswer: "",
        explanation: "",
        hints: [],
        takeaway: ""
      };

      let inCodeBlock = false;
      const codeLines = [];
      let lastField = "";

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        if (inCodeBlock) {
          if (/^END_CODE\s*$/i.test(trimmed)) {
            inCodeBlock = false;
          } else if (
            /^(?:[A-Ea-e][).]\s+|OPTIONS:|ANSWER:|CORRECT:|EXPLANATION:|EXPLAIN:|HINT:|HINTS:|TAKEAWAY:)/i.test(
              trimmed
            )
          ) {
            inCodeBlock = false;
            i--; // re-process this line as a field
          } else {
            codeLines.push(line);
          }
          continue;
        }

        if (!trimmed) continue;

        let match;
        if ((match = trimmed.match(/^TYPE\s*:\s*(.+)$/i))) {
          item.type = match[1].trim();
          lastField = "type";
        } else if ((match = trimmed.match(/^(?:Q|QUESTION)\s*:\s*(.*)$/i))) {
          item.prompt = match[1].trim();
          lastField = "prompt";
        } else if ((match = trimmed.match(/^CODE\s*:\s*(.*)$/i))) {
          const inline = match[1].trim();
          if (inline) codeLines.push(inline);
          inCodeBlock = true;
          lastField = "code";
        } else if ((match = trimmed.match(/^OPTIONS\s*:\s*(.+)$/i))) {
          match[1]
            .split(/\s*\|\s*|\s*;\s*/)
            .map((o) => o.trim())
            .filter(Boolean)
            .forEach((o) => item.options.push(o));
          lastField = "options";
        } else if ((match = trimmed.match(/^[A-Ea-e][).]\s*(.+)$/))) {
          item.options.push(match[1].trim());
          lastField = "options";
        } else if ((match = trimmed.match(/^(?:ANSWER|CORRECT)\s*:\s*(.+)$/i))) {
          item.correctAnswer = match[1].trim();
          lastField = "answer";
        } else if (
          (match = trimmed.match(/^(?:EXPLANATION|EXPLAIN)\s*:\s*(.*)$/i))
        ) {
          item.explanation = match[1].trim();
          lastField = "explanation";
        } else if ((match = trimmed.match(/^(?:HINTS|HINT)\s*:\s*(.*)$/i))) {
          match[1]
            .split(/\s*\|\s*/)
            .map((h) => h.trim())
            .filter(Boolean)
            .forEach((h) => item.hints.push(h));
          lastField = "hints";
        } else if ((match = trimmed.match(/^TAKEAWAY\s*:\s*(.*)$/i))) {
          item.takeaway = match[1].trim();
          lastField = "takeaway";
        } else if (lastField === "prompt") {
          item.prompt = `${item.prompt}\n${trimmed}`.trim();
        } else if (lastField === "explanation") {
          item.explanation = `${item.explanation} ${trimmed}`.trim();
        }
      }

      if (codeLines.length > 0) {
        item.code = codeLines.join("\n").trim();
      }
      return item;
    });
  }

  function normalizeAndValidate(rawRows) {
    const baseTs = Date.now().toString(36);
    const rows = [];
    const validQuestions = [];

    (rawRows || []).forEach((raw, idx) => {
      const rowNumber = raw._rawIndex || idx + 1;
      const errors = [];

      const prompt = String(raw.prompt || "").trim();
      const code = String(raw.code || "").trim();
      const options = Array.isArray(raw.options)
        ? raw.options.map((o) => String(o || "").trim()).filter(Boolean)
        : [];
      const type = normalizeType(raw.type, code, options);
      const explanation = String(raw.explanation || "").trim();
      const hints = parseHintsList(raw.hints, raw.hint, raw.takeaway);
      const takeaway = String(raw.takeaway || "").trim();
      const correctIndex = resolveCorrectIndex(
        raw.correctAnswer,
        raw.correctIndex,
        options
      );

      if (!prompt) {
        errors.push("نص السؤال مفقود");
      }
      if (options.length < 2) {
        errors.push("يجب توفير خيارين على الأقل");
      }
      if (options.length >= 2 && (correctIndex < 0 || correctIndex >= options.length)) {
        errors.push("الإجابة الصحيحة مفقودة أو غير مطابقة للخيارات");
      }
      if (!explanation) {
        errors.push("شرح الإجابة مفقود");
      }
      if (raw.type && !VALID_TYPES.includes(String(raw.type).trim().toLowerCase())) {
        errors.push(`نوع السؤال "${raw.type}" غير مدعوم (المتاح: mcq, tf, code)`);
      }

      const question = {
        id: `q_imp_${baseTs}_${rowNumber}`,
        type,
        prompt,
        ...(code ? { code } : {}),
        options,
        correctIndex: correctIndex >= 0 ? correctIndex : 0,
        explanation,
        ...(hints.length > 0 ? { hints, hint: hints[0] } : {}),
        ...(takeaway ? { takeaway } : {})
      };

      const valid = errors.length === 0;
      if (valid) {
        validQuestions.push(question);
      }

      rows.push({
        rowNumber,
        valid,
        errors,
        question,
        rawCorrectDisplay:
          correctIndex >= 0 && options[correctIndex]
            ? options[correctIndex]
            : String(raw.correctAnswer ?? raw.correctIndex ?? "—")
      });
    });

    return {
      total: rows.length,
      validCount: validQuestions.length,
      invalidCount: rows.length - validQuestions.length,
      rows,
      validQuestions
    };
  }

  const QuizBankImporter = {
    detectFormat(fileName) {
      const lower = String(fileName || "").toLowerCase().trim();
      if (lower.endsWith(".json")) return "json";
      if (lower.endsWith(".csv")) return "csv";
      if (lower.endsWith(".txt")) return "txt";
      return null;
    },

    parseContent(format, content) {
      const fmt = String(format || "").toLowerCase().trim();
      let rawRows;
      if (fmt === "json") rawRows = parseJSONBank(content);
      else if (fmt === "csv") rawRows = parseCSVBank(content);
      else if (fmt === "txt") rawRows = parseTXTBank(content);
      else throw new Error("صيغة الملف غير مدعومة. استخدم .json أو .csv أو .txt");

      return normalizeAndValidate(rawRows);
    },

    parseFile(fileName, content) {
      const fmt = this.detectFormat(fileName);
      if (!fmt) {
        throw new Error("امتداد الملف غير مدعوم. الصيغ المتاحة: .json, .csv, .txt");
      }
      return this.parseContent(fmt, content);
    },

    getSampleTemplate(format) {
      const fmt = String(format || "json").toLowerCase().trim();
      if (fmt === "json") {
        return {
          filename: "quiz-bank-template.json",
          mime: "application/json;charset=utf-8",
          content: JSON.stringify(
            {
              questions: [
                {
                  type: "mcq",
                  prompt: "ما هي قيمة التعقيد الزمني للبحث الثنائي (Binary Search) في مصفوفة مرتبة؟",
                  options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
                  correctAnswer: "B",
                  explanation: "البحث الثنائي يقسم مجال البحث إلى النصف في كل خطوة، لذا تعقيده الزمني O(log n).",
                  hints: [
                    "تذكّر أن المصفوفة يجب أن تكون مرتبة مسبقاً.",
                    "كل مقارنة تستبعد نصف العناصر المتبقية."
                  ],
                  takeaway: "Binary Search = O(log n)"
                },
                {
                  type: "code",
                  prompt: "ما هي المخرجات التي سيطبعها الكود التالي؟",
                  code: "int x = 5;\nint y = ++x;\ncout << x << \" \" << y;",
                  options: ["5 5", "5 6", "6 6", "6 5"],
                  correctIndex: 2,
                  explanation: "معامل الزيادة القبلي ++x يزيد قيمة x أولاً لتصبح 6 ثم يسندها إلى y.",
                  hints: ["فرّق بين Pre-increment (++x) و Post-increment (x++)."]
                }
              ]
            },
            null,
            2
          )
        };
      }

      if (fmt === "csv") {
        const csvLines = [
          "type,prompt,code,option_a,option_b,option_c,option_d,correct_answer,explanation,hints",
          'mcq,"ما هي بنية البيانات التي تعمل بمبدأ LIFO؟","","Queue","Stack","Linked List","Tree","B","الـ Stack يعتمد على Last-In First-Out حيث آخر عنصر يدخل هو أول عنصر يخرج.","فكّر في كومة الأطباق | آخر عنصر يُضاف هو أول عنصر يُزال"',
          'tf,"في لغة C++، المصفوفة تبدأ الفهرسة (Indexing) من الرقم 1.","","صح","خطأ","","","B","العبارة خاطئة؛ فهرسة المصفوفات في C++ تبدأ من 0.","أول عنصر هو arr[0]"',
          'code,"ما ناتج تنفيذ الكود التالي؟","int a = 10, b = 3;\ncout << a % b;","3","1","0","خطأ برمجي","B","معامل باقي القسمة % يرجع باقي قسمة 10 على 3 وهو 1.","المعامل % يحسب Remainder وليس ناتج القسمة"'
        ];
        return {
          filename: "quiz-bank-template.csv",
          mime: "text/csv;charset=utf-8",
          content: "\uFEFF" + csvLines.join("\r\n")
        };
      }

      const txtLines = [
        "TYPE: mcq",
        "Q: أي مما يلي يُستخدم لتحرير الذاكرة المحجوزة بـ new في C++؟",
        "A) free()",
        "B) delete",
        "C) remove()",
        "D) clear()",
        "ANSWER: B",
        "EXPLANATION: في C++ نستخدم delete لتحرير ذاكرة حُجزت عبر new، وdelete[] للمصفوفات الديناميكية.",
        "HINT: الدالة free() تنتمي للغة C مع malloc() | ابحث عن الكلمة المفتاحية المقابلة لـ new",
        "---",
        "TYPE: code",
        "Q: ما هي مخرجات الكود التالي؟",
        "CODE:",
        "for (int i = 0; i < 3; i++) {",
        '    cout << i << " ";',
        "}",
        "END_CODE",
        "A) 1 2 3",
        "B) 0 1 2",
        "C) 0 1 2 3",
        "D) حلقة لا نهائية",
        "ANSWER: B",
        "EXPLANATION: الحلقة تبدأ من i = 0 وتتوقف عند i = 3 لأن الشرط i < 3، فتطبع 0 1 2.",
        "HINT: الشرط < وليس <=",
        "---",
        "TYPE: tf",
        "Q: الدالة الافتراضية (virtual function) تدعم تعدد الأشكال (Polymorphism) وقت التشغيل.",
        "A) صح",
        "B) خطأ",
        "ANSWER: صح",
        "EXPLANATION: نعم، الكلمة المفتاحية virtual تفعّل Dynamic Dispatch لاختيار الدالة المناسبة وقت التشغيل.",
        "HINT: تذكّر الفرق بين Compile-time و Runtime binding"
      ];
      return {
        filename: "quiz-bank-template.txt",
        mime: "text/plain;charset=utf-8",
        content: txtLines.join("\r\n")
      };
    }
  };

  global.QuizEngine = QuizEngine;
  global.QuizBankImporter = QuizBankImporter;
})(window);
