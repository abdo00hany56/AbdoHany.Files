/**
 * ============================================================================
 * AbdoHany.Files — Modular Study To-Do List Engine (js/todo.js)
 * ============================================================================
 * مصمم بنمط Plugin / Adapter نظيف:
 * - يعمل بشكل متكامل فورياً داخل `#todo-widget-container` ودرج المهام السريع `#todo-drawer-container`.
 * - إذا أردت لاحقاً استبدال هذا السكربت بسكربت To-Do خارجي خاص بك، يكفي الحفاظ على
 *   الواجهة البرمجية العامة `window.StudyTodo` (Methods: init, mount, setAvailableSubjects,
 *   addTaskFromFile, getStats, subscribe).
 * ============================================================================
 */

(function (global) {
  "use strict";

  const STORAGE_KEY = "abdohany_files_study_todo_v1";

  const PRIORITY_META = {
    high: { label: "عالية", key: "high", className: "priority-high" },
    medium: { label: "متوسطة", key: "medium", className: "priority-medium" },
    low: { label: "عادية", key: "low", className: "priority-low" }
  };

  function generateId() {
    return (
      "task_" +
      Date.now().toString(36) +
      "_" +
      Math.random().toString(36).slice(2, 7)
    );
  }

  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function loadTasks() {
    try {
      if (StudyTodo.syncAdapter && typeof StudyTodo.syncAdapter.pull === "function") {
        try {
          const remoteTasks = await StudyTodo.syncAdapter.pull();
          if (Array.isArray(remoteTasks)) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteTasks));
            return remoteTasks;
          }
        } catch (e) {
          // Fallback to local
        }
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getStarterTasks();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : getStarterTasks();
    } catch (e) {
      return getStarterTasks();
    }
  }

  function getStarterTasks() {
    return [
      {
        id: "starter_1",
        title: "مذاكرة الفصل الأول والثاني من Programming - Study Guide (61 pages)",
        subject: "البرمجة المتقدمة (Programming)",
        priority: "high",
        dueDate: "",
        tag: "61 صفحة",
        completed: false,
        fileId: "prog-study-guide-61",
        createdAt: new Date().toISOString()
      },
      {
        id: "starter_2",
        title: "حل 20 سؤال Trace the Output على الـ Pointers",
        subject: "البرمجة المتقدمة (Programming)",
        priority: "medium",
        dueDate: "",
        tag: "تطبيق عملي",
        completed: false,
        fileId: null,
        createdAt: new Date().toISOString()
      }
    ];
  }

  const StudyTodo = {
    tasks: [],
    filter: "all", // 'all' | 'active' | 'completed'
    editingId: null,
    availableSubjects: [],
    mounts: [], // [{ element, mode: 'full' | 'drawer' }]
    listeners: [],
    onNotify: null,
    syncAdapter: null, // Phase 3 Cloud Sync hook: { pull: async () => Task[], push: async (tasks) => void }

    /**
     * تهيئة الوحدة وتحديد حاوية العرض الأساسية أو الإضافية
     */
    init(options = {}) {
      loadTasks().then(tasks => {
        this.tasks = tasks;
        this.renderAll();
        this.emitStats();
      });
      this.availableSubjects = Array.isArray(options.subjects)
        ? options.subjects
        : [];
      this.onNotify =
        typeof options.onNotify === "function" ? options.onNotify : null;

      this.mounts = [];
      if (options.mainContainer) {
        this.mounts.push({ element: options.mainContainer, mode: "full" });
      }
      if (options.drawerContainer) {
        this.mounts.push({ element: options.drawerContainer, mode: "drawer" });
      }

      // Fallback auto-mount to #todo-widget-container if no mounts specified
      if (this.mounts.length === 0) {
        const defaultEl = document.getElementById("todo-widget-container");
        if (defaultEl) {
          this.mounts.push({ element: defaultEl, mode: "full" });
        }
      }

      // renderAll will be called in the loadTasks().then block
      // this.renderAll();
      // this.emitStats();
      return this;
    },

    /**
     * ربط مستمع لتحديث العدادات الحية في الهيدر/الهيرو
     */
    subscribe(callback) {
      if (typeof callback === "function") {
        this.listeners.push(callback);
        callback(this.getStats());
      }
    },

    /**
     * تحديث قائمة المواد المتاحة تلقائياً حسب الفرقة والترم النشطين
     */
    setAvailableSubjects(subjectNames = []) {
      this.availableSubjects = Array.from(
        new Set(subjectNames.filter(Boolean))
      );
      this.renderAll();
    },

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.tasks));
      } catch (e) {
        // Ignore storage quota errors gracefully
      }
      if (this.syncAdapter && typeof this.syncAdapter.push === "function") {
        Promise.resolve(this.syncAdapter.push(this.tasks)).catch(() => {});
      }
      this.emitStats();
    },

    /**
     * Phase 3 Cloud Sync Hook: ربط محول مزامنة سحابي لاحقاً دون تعديل واجهة المستخدم
     */
    async setSyncAdapter(adapter) {
      this.syncAdapter = adapter || null;
      if (this.syncAdapter && typeof this.syncAdapter.pull === "function") {
        try {
          const remoteTasks = await this.syncAdapter.pull();
          if (Array.isArray(remoteTasks)) {
            this.tasks = remoteTasks;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.tasks));
            this.renderAll();
            this.emitStats();
          }
        } catch (e) {
          // Keep local tasks on sync error
        }
      }
    },

    getStats() {
      const total = this.tasks.length;
      const completed = this.tasks.filter((t) => t.completed).length;
      const active = total - completed;
      const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
      return { total, active, completed, percentage };
    },

    emitStats() {
      const stats = this.getStats();
      this.listeners.forEach((fn) => {
        try {
          fn(stats);
        } catch (e) {
          // ignore
        }
      });
    },

    notify(message, type = "success") {
      if (this.onNotify) {
        this.onNotify(message, type);
      }
    },

    addTask({ title, subject = "", priority = "medium", dueDate = "", tag = "", fileId = null }) {
      const cleanTitle = (title || "").trim();
      if (!cleanTitle) return null;

      const task = {
        id: generateId(),
        title: cleanTitle,
        subject: (subject || "").trim(),
        priority: PRIORITY_META[priority] ? priority : "medium",
        dueDate: (dueDate || "").trim(),
        tag: (tag || "").trim(),
        completed: false,
        fileId: fileId || null,
        createdAt: new Date().toISOString()
      };

      this.tasks.unshift(task);
      this.save();
      this.renderAll();
      return task;
    },

    /**
     * إضافة مهمة مباشرة من بطاقة أي ملف / PDF بنقرة واحدة
     */
    addTaskFromFile(fileMeta) {
      if (!fileMeta || !fileMeta.title) return false;
      const exists = this.tasks.some(
        (t) => t.fileId && t.fileId === fileMeta.id && !t.completed
      );

      if (exists) {
        this.notify("الملف ده موجود عندك في المهام أصلاً ✨", "info");
        return false;
      }

      const pagesTag = fileMeta.pages ? `${fileMeta.pages} صفحة` : fileMeta.sectionTitle || "";
      this.addTask({
        title: `مذاكرة: ${fileMeta.title}`,
        subject: fileMeta.subjectName || "",
        priority: "high",
        dueDate: "",
        tag: pagesTag,
        fileId: fileMeta.id
      });
      this.notify(`ضافنا "${fileMeta.title}" لقائمتك`, "success");
      return true;
    },

    /**
     * تبديل حالة الملف في المهام: لو موجود يتشال، ولو مش موجود يتضاف
     */
    toggleTaskFromFile(fileMeta) {
      if (!fileMeta || !fileMeta.title) return false;
      const index = this.tasks.findIndex(
        (t) => t.fileId && t.fileId === fileMeta.id && !t.completed
      );

      if (index !== -1) {
        const removed = this.tasks[index];
        this.tasks.splice(index, 1);
        if (this.editingId === removed.id) this.editingId = null;
        this.save();
        this.renderAll();
        this.notify(`شِلنا "${fileMeta.title}" من مهامك`, "info");
        return false;
      }

      const pagesTag = fileMeta.pages ? `${fileMeta.pages} صفحة` : fileMeta.sectionTitle || "";
      this.addTask({
        title: `مذاكرة: ${fileMeta.title}`,
        subject: fileMeta.subjectName || "",
        priority: "high",
        dueDate: "",
        tag: pagesTag,
        fileId: fileMeta.id
      });
      this.notify(`ضافنا "${fileMeta.title}" لقائمتك`, "success");
      return true;
    },

    hasActiveTaskForFile(fileId) {
      if (!fileId) return false;
      return this.tasks.some((t) => t.fileId === fileId && !t.completed);
    },

    toggleTask(id) {
      const target = this.tasks.find((t) => t.id === id);
      if (!target) return;
      target.completed = !target.completed;

      if (target.completed && window.SoundFX) {
        window.SoundFX.playTaskComplete();
      }

      this.save();
      // Sync metrics to user profile so Leaderboard reflects completed tasks
      const total = this.tasks.length;
      const completed = this.tasks.filter((t) => t.completed).length;
      if (window.StudentAuth) {
        window.StudentAuth.syncStudentMetricsFromTodo({ total, completed });
      }
      this.renderAll();
    },

    deleteTask(id) {
      this.tasks = this.tasks.filter((t) => t.id !== id);
      if (this.editingId === id) this.editingId = null;
      this.save();
      // Sync metrics to user profile after deleting a task
      const total = this.tasks.length;
      const completed = this.tasks.filter((t) => t.completed).length;
      if (window.StudentAuth) {
        window.StudentAuth.syncStudentMetricsFromTodo({ total, completed });
      }
      this.renderAll();
      this.notify("المهمة اتمسحت", "info");
    },

    updateTask(id, updates) {
      const target = this.tasks.find((t) => t.id === id);
      if (!target) return;
      if (typeof updates.title === "string" && updates.title.trim()) {
        target.title = updates.title.trim();
      }
      if (typeof updates.subject === "string") {
        target.subject = updates.subject.trim();
      }
      if (updates.priority && PRIORITY_META[updates.priority]) {
        target.priority = updates.priority;
      }
      if (typeof updates.dueDate === "string") {
        target.dueDate = updates.dueDate.trim();
      }
      if (typeof updates.tag === "string") {
        target.tag = updates.tag.trim();
      }
      this.editingId = null;
      this.save();
      // Sync metrics to user profile after updating a task
      const total = this.tasks.length;
      const completed = this.tasks.filter((t) => t.completed).length;
      if (window.StudentAuth) {
        window.StudentAuth.syncStudentMetricsFromTodo({ total, completed });
      }
      this.renderAll();
      this.notify("المهمة اتعدلت تمام", "success");
    },

    clearCompleted() {
      const completedCount = this.tasks.filter((t) => t.completed).length;
      if (completedCount === 0) return;
      this.tasks = this.tasks.filter((t) => !t.completed);
      this.save();
      // Sync metrics to user profile after clearing completed tasks
      const total = this.tasks.length;
      const completed = this.tasks.filter((t) => t.completed).length;
      if (window.StudentAuth) {
        window.StudentAuth.syncStudentMetricsFromTodo({ total, completed });
      }
      this.renderAll();
      this.notify(`شِلنا ${completedCount} مهمة خالصة`, "info");
    },

    setFilter(filterKey) {
      this.filter = filterKey;
      this.renderAll();
    },

    getFilteredTasks() {
      if (this.filter === "active") {
        return this.tasks.filter((t) => !t.completed);
      }
      if (this.filter === "completed") {
        return this.tasks.filter((t) => t.completed);
      }
      return this.tasks;
    },

    renderAll() {
      this.mounts.forEach((mount) => {
        if (mount.element) {
          this.renderInto(mount.element, mount.mode);
        }
      });
    },

    buildSubjectOptions(selectedValue = "") {
      const options = ['<option value="">بدون مادة محددة (مهمة عامة)</option>'];
      const list = [...this.availableSubjects];
      if (selectedValue && !list.includes(selectedValue)) {
        list.unshift(selectedValue);
      }
      list.forEach((subj) => {
        const isSelected = subj === selectedValue ? "selected" : "";
        options.push(
          `<option value="${escapeHtml(subj)}" ${isSelected}>${escapeHtml(subj)}</option>`
        );
      });
      return options.join("");
    },

    renderInto(container, mode) {
      const stats = this.getStats();
      const filtered = this.getFilteredTasks();
      const isDrawer = mode === "drawer";
      const isCloudSynced = Boolean(this.syncAdapter);

      container.innerHTML = `
        <div class="todo-shell ${isDrawer ? "todo-shell--drawer" : "todo-shell--full"}">
          <!-- Progress Header -->
          <div class="todo-progress-card">
            <div class="todo-progress-top">
              <div>
                <span class="mono-tag todo-eyebrow">:: STUDY_QUEUE</span>
                <h3 class="todo-heading">قائمة مهام المذاكرة</h3>
              </div>
              <div class="todo-percent-badge mono-num" title="نسبة الإنجاز">
                ${stats.percentage}%
              </div>
            </div>
            <div class="todo-progress-track" role="progressbar" aria-valuenow="${stats.percentage}" aria-valuemin="0" aria-valuemax="100">
              <div class="todo-progress-fill" style="width: ${stats.percentage}%"></div>
            </div>
            <div class="todo-progress-meta">
              <span>المكتمل: <strong class="mono-num">${stats.completed}</strong> من <strong class="mono-num">${stats.total}</strong></span>
              <span class="mono-tag" style="font-size:0.74rem;color:${isCloudSynced ? "var(--accent)" : "var(--text-subtle)"};">
                ${isCloudSynced ? "☁️ مزامنة سحابية نشطة" : "💾 حفظ محلي (ضيف)"}
              </span>
              <span>المتبقي: <strong class="mono-num">${stats.active}</strong></span>
            </div>
          </div>

          <!-- Add Task Form -->
          <form class="todo-add-form" data-todo-form>
            <div class="todo-form-row">
              <input
                type="text"
                name="title"
                class="todo-input"
                placeholder="عايز تذاكر إيه؟ (مثلاً: مراجعة شابتر Pointers)..."
                required
                autocomplete="off"
              />
            </div>
            <div class="todo-form-grid ${isDrawer ? "todo-form-grid--compact" : ""}">
              <select name="subject" class="todo-select" aria-label="المادة المرتبطة">
                ${this.buildSubjectOptions()}
              </select>
              <select name="priority" class="todo-select" aria-label="الأولوية">
                <option value="high">أولوية عالية</option>
                <option value="medium" selected>أولوية متوسطة</option>
                <option value="low">أولوية عادية</option>
              </select>
              <input
                type="date"
                name="dueDate"
                class="todo-input todo-date-input"
                aria-label="تاريخ الاستحقاق"
                title="تاريخ التسليم أو المراجعة (اختياري)"
              />
              <input
                type="text"
                name="tag"
                class="todo-input"
                placeholder="وسم (اختياري: شابتر 3)"
                aria-label="وسم المهمة"
              />
            </div>
            <div class="todo-form-actions">
              <button type="submit" class="btn btn-primary todo-submit-btn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                <span>إضافة للقائمة</span>
              </button>
            </div>
          </form>

          <!-- Filter Bar -->
          <div class="todo-toolbar">
            <div class="todo-filters" role="tablist" aria-label="تصفية المهام">
              <button type="button" class="todo-filter-btn ${this.filter === "all" ? "is-active" : ""}" data-todo-filter="all">
                الكل <span class="mono-num">(${stats.total})</span>
              </button>
              <button type="button" class="todo-filter-btn ${this.filter === "active" ? "is-active" : ""}" data-todo-filter="active">
                قيد التنفيذ <span class="mono-num">(${stats.active})</span>
              </button>
              <button type="button" class="todo-filter-btn ${this.filter === "completed" ? "is-active" : ""}" data-todo-filter="completed">
                المكتملة <span class="mono-num">(${stats.completed})</span>
              </button>
            </div>
            ${
              stats.completed > 0
                ? `<button type="button" class="todo-clear-btn" data-todo-clear>مسح المكتملة</button>`
                : ""
            }
          </div>

          <!-- Task List -->
          <div class="todo-list" role="list">
            ${
              filtered.length === 0
                ? this.renderEmptyState()
                : filtered.map((task) => this.renderTaskItem(task)).join("")
            }
          </div>
        </div>
      `;

      this.bindEvents(container);
    },

    renderEmptyState() {
      const msgMap = {
        all: "قائمتك فاضية — أضف مهمة فوق أو دوس «+ أضف لمهامي» على أي ملف!",
        active: "عاش! مفيش مهام متبقية عليك دلوقتي.",
        completed: "لسه ما خلصتش حاجة — ابدأ بأول مهمة!"
      };
      return `
        <div class="todo-empty">
          <div class="todo-empty-code mono-tag">{ tasks: [] }</div>
          <p>${msgMap[this.filter] || msgMap.all}</p>
        </div>
      `;
    },

    renderTaskItem(task) {
      const pMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
      const isEditing = this.editingId === task.id;

      if (isEditing) {
        return `
          <div class="todo-item todo-item--editing" role="listitem" data-task-id="${escapeHtml(task.id)}">
            <form class="todo-edit-form" data-todo-edit-form="${escapeHtml(task.id)}">
              <input type="text" name="title" class="todo-input" value="${escapeHtml(task.title)}" required />
              <div class="todo-form-grid todo-form-grid--compact">
                <select name="subject" class="todo-select">
                  ${this.buildSubjectOptions(task.subject)}
                </select>
                <select name="priority" class="todo-select">
                  <option value="high" ${task.priority === "high" ? "selected" : ""}>عالية</option>
                  <option value="medium" ${task.priority === "medium" ? "selected" : ""}>متوسطة</option>
                  <option value="low" ${task.priority === "low" ? "selected" : ""}>عادية</option>
                </select>
                <input type="date" name="dueDate" class="todo-input" value="${escapeHtml(task.dueDate)}" />
                <input type="text" name="tag" class="todo-input" value="${escapeHtml(task.tag)}" placeholder="وسم" />
              </div>
              <div class="todo-edit-actions">
                <button type="submit" class="btn btn-primary btn-sm">حفظ التعديل</button>
                <button type="button" class="btn btn-ghost btn-sm" data-todo-cancel-edit>إلغاء</button>
              </div>
            </form>
          </div>
        `;
      }

      return `
        <div class="todo-item ${task.completed ? "is-completed" : ""}" role="listitem" data-task-id="${escapeHtml(task.id)}">
          <label class="todo-checkbox-wrap">
            <input type="checkbox" class="todo-checkbox" data-todo-toggle="${escapeHtml(task.id)}" ${task.completed ? "checked" : ""} />
            <span class="todo-checkmark" aria-hidden="true"></span>
          </label>
          <div class="todo-item-body">
            <div class="todo-item-title">${escapeHtml(task.title)}</div>
            <div class="todo-item-meta">
              <span class="todo-priority-badge ${pMeta.className}">${pMeta.label}</span>
              ${
                task.subject
                  ? `<span class="todo-subject-chip">${escapeHtml(task.subject)}</span>`
                  : ""
              }
              ${
                task.tag
                  ? `<span class="todo-tag-chip mono-tag">#${escapeHtml(task.tag)}</span>`
                  : ""
              }
              ${
                task.dueDate
                  ? `<span class="todo-date-chip mono-num">📅 ${escapeHtml(task.dueDate)}</span>`
                  : ""
              }
            </div>
          </div>
          <div class="todo-item-actions">
            <button type="button" class="icon-btn" data-todo-edit="${escapeHtml(task.id)}" title="تعديل المهمة" aria-label="تعديل المهمة">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            </button>
            <button type="button" class="icon-btn icon-btn--danger" data-todo-delete="${escapeHtml(task.id)}" title="حذف المهمة" aria-label="حذف المهمة">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </div>
      `;
    },

    bindEvents(container) {
      const form = container.querySelector("[data-todo-form]");
      if (form) {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const created = this.addTask({
            title: fd.get("title"),
            subject: fd.get("subject"),
            priority: fd.get("priority"),
            dueDate: fd.get("dueDate"),
            tag: fd.get("tag")
          });
          if (created) {
            this.notify("تمام، المهمة اتضافت لقائمتك", "success");
          }
        });
      }

      container.querySelectorAll("[data-todo-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.setFilter(btn.getAttribute("data-todo-filter"));
        });
      });

      const clearBtn = container.querySelector("[data-todo-clear]");
      if (clearBtn) {
        clearBtn.addEventListener("click", () => this.clearCompleted());
      }

      container.querySelectorAll("[data-todo-toggle]").forEach((cb) => {
        cb.addEventListener("change", () => {
          this.toggleTask(cb.getAttribute("data-todo-toggle"));
        });
      });

      container.querySelectorAll("[data-todo-delete]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.deleteTask(btn.getAttribute("data-todo-delete"));
        });
      });

      container.querySelectorAll("[data-todo-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.editingId = btn.getAttribute("data-todo-edit");
          this.renderAll();
        });
      });

      container.querySelectorAll("[data-todo-cancel-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.editingId = null;
          this.renderAll();
        });
      });

      container.querySelectorAll("[data-todo-edit-form]").forEach((editForm) => {
        editForm.addEventListener("submit", (e) => {
          e.preventDefault();
          const id = editForm.getAttribute("data-todo-edit-form");
          const fd = new FormData(editForm);
          this.updateTask(id, {
            title: fd.get("title"),
            subject: fd.get("subject"),
            priority: fd.get("priority"),
            dueDate: fd.get("dueDate"),
            tag: fd.get("tag")
          });
        });
      });
    }
  };

  global.StudyTodo = StudyTodo;
})(window);
