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

  function loadScores() {
    try {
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
      this.quizzesData = loadQuizzesData();
      this.scores = loadScores();
      this.onNotify =
        typeof options.onNotify === "function" ? options.onNotify : null;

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
          this.onNotify("لا توجد أسئلة في هذا الاختبار حالياً", "info");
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
                      ? "إجابة صحيحة! أحسنت 👏"
                      : "إجابة غير صحيحة — راجع الشرح التالي:"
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
    },

    // ========================================================================
    // View C: End Summary & Retry Wrong Questions
    // ========================================================================
    renderSummary() {
      const s = this.session;
      const total = s.questions.length;
      const percent = Math.round((s.score / total) * 100);
      const wrongCount = s.wrongQuestions.length;

      let mastery = { title: "تحتاج مراجعة إضافية", badge: "📚", cls: "mastery-low" };
      if (percent >= 90) mastery = { title: "إتقان ممتاز!", badge: "🏆", cls: "mastery-high" };
      else if (percent >= 75) mastery = { title: "أداء رائع جداً!", badge: "⭐", cls: "mastery-good" };
      else if (percent >= 50) mastery = { title: "مستوى جيد — واصل التدريب", badge: "👍", cls: "mastery-mid" };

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
              <strong>علامة كاملة! أجبت عن جميع الأسئلة بشكل صحيح 🎉</strong>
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

  global.QuizEngine = QuizEngine;
})(window);
