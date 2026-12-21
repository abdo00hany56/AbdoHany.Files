/**
 * ============================================================================
 * AbdoHany.Files — Core Student Application Controller (js/app.js)
 * ============================================================================
 * Clean 5-Tab Read-Only Student Experience:
 * 1. home        (🏠 الرئيسية)
 * 2. levels      (🎓 المراحل الدراسية: 4 Levels × 2 Terms × 3+ Category Pages)
 * 3. todo        (✅ مهامي)
 * 4. leaderboard (🏆 المتصدرين)
 * 5. more        (🧰 المزيد: جدول المواعيد، المحفوظات، الأسئلة والتبليغات، عن الشغل ده)
 *
 * Admin management is separated into `admin.html`.
 * ============================================================================
 */

(function () {
  "use strict";

  const THEME_STORAGE_KEY = "abdohany_files_theme_v1";
  const CUSTOM_DATA_STORAGE_KEY = "abdohany_files_custom_data_v1";
  const BOOKMARKS_STORAGE_KEY = "abdohany_files_bookmarks_v1";

  // Video storage key for lecture videos (abdo_videos_v1)
  const VIDEOS_STORAGE_KEY = "abdo_videos_v1";
  const CUSTOM_QUIZZES_KEY = "abdohany_files_custom_quizzes_v1";
  const REVIEWS_KEY = "abdo_reviews_v1";

  const TOTAL_VISITS_KEY = "abdohany_files_total_visits_v1";
  const NOTIFICATIONS_READ_KEY = "abdohany_files_notifications_read_v1";

  const ALLOWED_LEVEL_IDS = ["level-1", "level-2", "level-3", "level-4"];
  const ALLOWED_TERM_IDS = ["term-1", "term-2"];

  // Role-based access control with server-side profile check + localStorage fallback
  function getUserRole() {
    // Try server-side profile first (via StudentAuth)
    const user = window.StudentAuth?.currentUser;
    if (user && user.role) {
      return user.role;
    }
    // Fallback to localStorage
    try {
      const stored = localStorage.getItem("abdohany_files_user_role");
      if (stored) return stored;
    } catch (e) {
      // ignore
    }
    return "student"; // default
  }

  function setUserRole(role) {
    try {
      localStorage.setItem("abdohany_files_user_role", role);
    } catch (e) {
      // ignore
    }
  }

  function isAdmin() {
    return getUserRole() === "admin";
  }

  const ORIGINAL_DATA = JSON.parse(JSON.stringify(window.ACADEMIC_DATA || {}));

  async function fetchFromSupabaseOrFallback(key, fallbackFn) {
    if (typeof window.fetchSiteContent === 'function') {
      try {
        const data = await window.fetchSiteContent(key);
        // If Supabase returned an object (even with empty arrays), use it as valid data
        // Only fall back if data is null, undefined, or not an object
        if (data !== null && data !== undefined && typeof data === 'object') {
          return data;
        }
      } catch (e) {
        console.warn(`Supabase fetch failed for [${key}], using fallback:`, e);
      }
    }
    return fallbackFn();
  }

  async function loadActiveData() {
    return fetchFromSupabaseOrFallback('academic_data', () => {
      try {
        const saved = localStorage.getItem(CUSTOM_DATA_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && Array.isArray(parsed.subjects) && Array.isArray(parsed.levels)) {
            return parsed;
          }
        }
      } catch (e) {
        // fallback to original
      }
      return JSON.parse(JSON.stringify(ORIGINAL_DATA));
    });
  }

  async function loadVideosData() {
    const data = await fetchFromSupabaseOrFallback('videos_data', () => {
      try {
        const raw = localStorage.getItem(VIDEOS_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        // Support both formats: { videos: [...] } or raw array [...]
        if (parsed && Array.isArray(parsed.videos)) return parsed;
        if (Array.isArray(parsed)) return { videos: parsed };
        return null;
      } catch (e) {
        return null;
      }
    });
    // Extract videos array from Supabase/object format
    if (data && Array.isArray(data.videos)) {
      return data.videos;
    }
    if (Array.isArray(data)) {
      return data;
    }
    return [];
  }

  async function loadQuizzesData() {
    return fetchFromSupabaseOrFallback('quizzes_data', () => {
      const quizzesData = window.QUIZZES_DATA?.quizzes || [];
      return { quizzes: Array.isArray(quizzesData) ? quizzesData : [] };
    });
  }

  async function loadReviewsData() {
    return fetchFromSupabaseOrFallback('reviews_data', () => {
      const reviews = (window.ACADEMIC_DATA?.reviews) || [];
      return Array.isArray(reviews) ? reviews : [];
    });
  }

  function loadBookmarks() {
    try {
      const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  let appData = null;
  let appDataPromise = null;
  let bookmarks = null;
  let state = null;

  let videosData = null;
  let quizzesData = null;
  let reviewsData = null;

  function initializeState() {
    return {
      activeView: "home", // 'home' | 'levels' | 'todo' | 'leaderboard' | 'more'
      levelId: ALLOWED_LEVEL_IDS.includes(appData?.meta?.defaultLevelId)
        ? appData.meta.defaultLevelId
        : "level-2",
      termId: ALLOWED_TERM_IDS.includes(appData?.meta?.defaultTermId)
        ? appData.meta.defaultTermId
        : "term-1",
      activeCategoryPage: "files", // 'files' | 'quizzes' | 'doctors' | customPage.id
      activeMoreTab: "schedule", // 'schedule' | 'bookmarks' | 'faq' | 'about'
      subjectFilter: "all",
      sectionFilter: "all", // 'all' | 'explain' | 'solution'
      searchQuery: "",
      searchAllLevels: false,
      leaderboardLevelFilter: "all",
      tipIndex: 0,
      currentPreviewItem: null
    };
  }

  // ==========================================================================
  // Utility Helpers
  // ==========================================================================
  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "success") {
    const region = document.getElementById("toast-region");
    if (!region) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type === "info" ? "toast--info" : ""}`;
    toast.textContent = message;
    region.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(6px)";
      toast.style.transition = "all 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3000);
  }

  function toggleNotificationsDropdown() {
    const dropdown = document.getElementById("notifications-dropdown");
    if (dropdown) {
      dropdown.classList.toggle("open");
      if (dropdown.classList.contains("open")) {
        dropdown.removeAttribute("hidden");
      } else {
        dropdown.setAttribute("hidden", "");
      }
    }
  }

  function getReadNotifications() {
    try {
      const raw = localStorage.getItem(NOTIFICATIONS_READ_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function markNotificationAsRead(id) {
    const read = getReadNotifications();
    if (!read.includes(id)) {
      read.push(id);
      localStorage.setItem(NOTIFICATIONS_READ_KEY, JSON.stringify(read));
      renderNotifications();
    }
  }

  function markAllNotificationsAsRead() {
    const allIds = (appData.updates || []).map(u => u.id);
    localStorage.setItem(NOTIFICATIONS_READ_KEY, JSON.stringify(allIds));
    renderNotifications();
    showToast("تم تحديد الكل كمقروء");
  }

  function clearAllNotifications() {
    // Clear all notifications by marking all as read and displaying empty state
    const allIds = (appData.updates || []).map(u => u.id);
    localStorage.setItem(NOTIFICATIONS_READ_KEY, JSON.stringify(allIds));
    const list = document.getElementById("notifications-list");
    const badge = document.getElementById("notification-badge");
    if (list) {
      list.innerHTML = `
        <div class="notifications-empty">
          <p>لا توجد إشعارات حالياً</p>
        </div>
      `;
    }
    if (badge) {
      badge.textContent = "0";
      badge.hidden = true;
    }
    showToast("تم حذف جميع الإشعارات");
  }

  function renderNotifications() {
    const list = document.getElementById("notifications-list");
    const badge = document.getElementById("notification-badge");
    if (!list) return;

    const updates = appData.updates || [];
    const readIds = getReadNotifications();
    const unreadCount = updates.filter(u => !readIds.includes(u.id)).length;

    // Update Badge
    if (badge) {
      badge.textContent = unreadCount;
      badge.hidden = unreadCount === 0;
    }

    if (updates.length === 0) {
      list.innerHTML = `
        <div class="notifications-empty">
          <p>لا توجد إشعارات حالياً</p>
        </div>
      `;
      return;
    }

    list.innerHTML = updates.map(u => {
      const isRead = readIds.includes(u.id);
      return `
        <div class="notification-item ${isRead ? "" : "unread"}" data-id="${u.id}" role="listitem">
          <div class="notification-content">
            <div class="notification-header">
              <span class="notification-badge-tag">${escapeHtml(u.badge || "تحديث")}</span>
              <span class="notification-time">${escapeHtml(u.createdAt || "")}</span>
            </div>
            <h4 class="notification-title">${escapeHtml(u.title)}</h4>
            <p class="notification-body">${escapeHtml(u.body)}</p>
          </div>
          ${isRead ? "" : '<span class="unread-dot" aria-label="غير مقروء"></span>'}
        </div>
      `;
    }).join("");

    // Add click events to mark as read
    list.querySelectorAll(".notification-item").forEach(item => {
      item.addEventListener("click", () => {
        markNotificationAsRead(item.getAttribute("data-id"));
      });
    });
  }

  function getStudentLevels() {
    const all = appData.levels || [];
    const filtered = all.filter((l) => ALLOWED_LEVEL_IDS.includes(l.id));
    return filtered.length > 0 ? filtered : all.slice(0, 4);
  }

  function getStudentTerms() {
    const all = appData.terms || [];
    const filtered = all.filter((t) => ALLOWED_TERM_IDS.includes(t.id));
    return filtered.length > 0 ? filtered : all.slice(0, 2);
  }

  function getLevelName(levelId) {
    const found = (appData.levels || []).find((l) => l.id === levelId);
    return found ? found.name : levelId;
  }

  function getLevelShortName(levelId) {
    const found = (appData.levels || []).find((l) => l.id === levelId);
    return found ? found.code || found.shortName || found.name : levelId;
  }

  function getTermName(termId) {
    const found = (appData.terms || []).find((t) => t.id === termId);
    return found ? found.name : termId;
  }

  function getTotalFilesCount(subjectsList) {
    return (subjectsList || []).reduce((acc, subj) => {
      const secTotal = (subj.sections || []).reduce(
        (sAcc, sec) => sAcc + (sec.items ? sec.items.length : 0),
        0
      );
      return acc + secTotal;
    }, 0);
  }

  function getItemTypeMeta(itemType) {
    const map = {
      pdf: { label: "PDF", className: "type-pdf" },
      repo: { label: "REPO", className: "type-repo" },
      video: { label: "VIDEO", className: "type-video" },
      link: { label: "LINK", className: "type-link" }
    };
    return map[itemType] || { label: "FILE", className: "type-pdf" };
  }

  function isUpdatedWithinDays(dateStr, days = 7) {
    if (!dateStr) return false;
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return false;
    const diffMs = Date.now() - parsed.getTime();
    return diffMs >= -86400000 && diffMs <= days * 86400000;
  }

  function isDoctorSection(sec) {
    const t = (sec?.type || sec?.title || "").toLowerCase();
    return (
      t.includes("داتا الدكاترة") ||
      t.includes("دكاترة") ||
      t.includes("slides") ||
      t.includes("lectures") ||
      t.includes("references")
    );
  }

  function isExplainSection(sec) {
    const t = (sec?.type || sec?.title || "").toLowerCase();
    return t.includes("شرح") || t.includes("مذكرات") || t.includes("ملخص");
  }

  // ==========================================================================
  // Lecture Videos Management (abdo_videos_v1)
  // ==========================================================================
  function loadVideos() {
    return videosData || [];
  }

  function saveVideos(videos) {
    try {
      localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(videos));
      return true;
    } catch (e) {
      return false;
    }
  }

  function addVideo(id, course, title, description, url, duration, order) {
    const videos = loadVideos();
    const video = {
      id: id ?? `vid_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      course: course || "",
      title: title || "",
      description: description || "",
      url: url || "",
      duration: duration || 0,
      order: order ?? videos.length
    };
    videos.push(video);
    saveVideos(videos);
    return video;
  }

  function updateVideo(id, updates) {
    const videos = loadVideos();
    const idx = videos.findIndex(v => v.id === id);
    if (idx === -1) return null;
    const updated = { ...videos[idx], ...updates, id: videos[idx].id };
    videos[idx] = updated;
    saveVideos(videos);
    return updated;
  }

  function deleteVideo(id) {
    const videos = loadVideos();
    const idx = videos.findIndex(v => v.id === id);
    if (idx === -1) return false;
    videos.splice(idx, 1);
    saveVideos(videos);
    return true;
  }

  function reorderVideos(videoOrder) {
    const videos = loadVideos();
    const reordered = videoOrder.map((id, index) => {
      const v = videos.find(vid => vid.id === id);
      return v ? { ...v, order: index } : null;
    }).filter(Boolean);
    saveVideos(reordered);
    return reordered;
  }

  function parseEmbedUrl(url) {
    if (!url) return "";
    try {
      const ytMatch = url.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
      if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;

      const gdMatch = url.match(/(?:https?:\/\/)?(?:drive\.google\.com\/file\/d\/|drive\.google\.com\/open\?id=|docs\.google\.com\/spreadsheets\/d\/)([a-zA-Z0-9_-]{25,})(?:\/|$)/);
      if (gdMatch) return `https://drive.google.com/file/d/${gdMatch[1]}/preview`;

      return url;
    } catch (e) {
      return url;
    }
  }

  function renderVideosSection(container, filterCourse = "all") {
    const videos = loadVideos();
    if (!container) return;
    const filteredVideos = filterCourse === "all"
      ? videos
      : videos.filter(v => v.course === filterCourse);

    container.innerHTML = filteredVideos.length === 0
      ? "<p class='text-muted'>لا توجد فيديوهات محدثة حالياً.</p>"
      : filteredVideos.map(v => `
        <div class="video-item" data-video-id="${v.id}" style="margin-bottom: 1rem; padding: 1rem; border: 1px solid #ddd; border-radius: 8px;">
          <h4 class="video-title" style="margin: 0 0 0.5rem 0;">${escapeHtml(v.title)}</h4>
          <p class="video-course text-muted" style="font-size: 0.85rem; margin: 0 0 0.5rem 0;">${escapeHtml(v.course)}</p>
          <div class="video-embed" style="margin-bottom: 0.5rem;">
            <iframe width="100%" height="200" src="${escapeHtml(parseEmbedUrl(v.url))}" frameborder="0" allowfullscreen></iframe>
          </div>
          ${v.description ? `<p class="video-desc" style="font-size: 0.9rem; margin: 0 0 0.5rem 0;">${escapeHtml(v.description)}</p>` : ""}
          <span class="video-duration text-muted" style="font-size: 0.8rem;">المدة: ${v.duration || 0} دقيقة</span>
        </div>
      `).join("");
    return filteredVideos;
  }

  function populateVideosCourseFilter() {
    const videos = loadVideos();
    const filterEl = document.getElementById("videos-course-filter");
    if (!filterEl) return;

    const courses = [...new Set(videos.map(v => v.course).filter(Boolean))];
    filterEl.innerHTML = '<option value="all">كل المواد</option>' +
      courses.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  }

  // ==========================================================================
  // Window Exposure for Video Helpers
  // ==========================================================================
  window.abdoVideos = {
    load: loadVideos,
    save: saveVideos,
    add: addVideo,
    update: updateVideo,
    delete: deleteVideo,
    reorder: reorderVideos,
    parseEmbedUrl: parseEmbedUrl,
    render: renderVideosSection,
    populateCourseFilter: populateVideosCourseFilter
  };

// Expose role utilities for admin.html
// Preserve async isAdmin from auth-cloud.js if available (admin page needs async Supabase check)
const existingIsAdmin = window.abdoAuth?.isAdmin;
window.abdoAuth = {
  getUserRole: getUserRole,
  setUserRole: setUserRole,
  isAdmin: typeof existingIsAdmin === 'function' ? existingIsAdmin : isAdmin,
  getTotalVisits: () => parseInt(localStorage.getItem(TOTAL_VISITS_KEY) || "0", 10)
};

// ==========================================================================
// Bookmarks Management (🔖 المحفوظات)
// ==========================================================================
  function saveBookmarks() {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    } catch (e) {
      // ignore
    }
    updateBookmarkBadges();
  }

  function isBookmarked(itemId) {
    return bookmarks.some((b) => b.id === itemId);
  }

  function toggleBookmark(subject, section, item) {
    const idx = bookmarks.findIndex((b) => b.id === item.id);
    if (idx !== -1) {
      bookmarks.splice(idx, 1);
      saveBookmarks();
      showToast("اتشال من المحفوظات", "info");
      return false;
    }
    bookmarks.unshift({
      id: item.id,
      title: item.title,
      description: item.description || "",
      itemType: item.itemType || "pdf",
      pages: item.pages || null,
      fileSize: item.fileSize || "",
      previewUrl: item.previewUrl || "",
      downloadUrl: item.downloadUrl || "",
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.code || "CS",
      sectionId: section.id,
      sectionTitle: section.title,
      savedAt: new Date().toISOString()
    });
    saveBookmarks();

    if (window.SoundFX) {
      window.SoundFX.playBookmark();
    }

    showToast("اتحفظ في المحفوظات 🔖", "success");
    return true;
  }

  function updateBookmarkBadges() {
    const el = document.getElementById("more-bookmarks-count");
    if (el) el.textContent = bookmarks.length;
  }

  // ==========================================================================
  // Theme Management
  // ==========================================================================
  function initTheme() {
    const applyTheme = (theme) => {
      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    };

    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    const initial = saved === "dark" ? "dark" : "light";
    applyTheme(initial);

    const toggleBtn = document.getElementById("theme-toggle-btn");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme");
        const next = current === "dark" ? "light" : "dark";
        applyTheme(next);
      });
    }
  }

  // ==========================================================================
  // Top 5-Tab Navigation & Drawer
  // ==========================================================================
  function switchView(viewName) {
    state.activeView = viewName;

    document.querySelectorAll("[data-view-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-view-tab") === viewName);
    });

    const views = ["home", "levels", "todo", "leaderboard", "more", "videos"];
    views.forEach((v) => {
      const el = document.getElementById(`${v}-view`);
      if (el) el.hidden = v !== viewName;
    });

    if (viewName === "home") {
      renderHomeShortcuts();
    } else if (viewName === "levels") {
      renderLevelsWorkspace();
    } else if (viewName === "leaderboard") {
      renderLeaderboardView();
    } else if (viewName === "more") {
      renderMoreView();
    } else if (viewName === "videos") {
      populateVideosCourseFilter();
      const container = document.getElementById("videos-list");
      const filterEl = document.getElementById("videos-course-filter");
      const currentFilter = filterEl ? filterEl.value : "all";
      renderVideosSection(container, currentFilter);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDrawer() {
    const drawer = document.getElementById("todo-drawer");
    const backdrop = document.getElementById("todo-drawer-backdrop");
    if (!drawer || !backdrop) return;
    backdrop.hidden = false;
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    const drawer = document.getElementById("todo-drawer");
    const backdrop = document.getElementById("todo-drawer-backdrop");
    if (!drawer || !backdrop) return;
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    backdrop.hidden = true;
  }

  // ==========================================================================
  // TAB 1: 🏠 الرئيسية (Home)
  // ==========================================================================
  function renderStudyTips() {
    const tips = appData.meta?.studyTips || [];
    if (tips.length === 0) return;

    const heroTip = document.getElementById("hero-tip-text");
    const footerTip = document.getElementById("footer-tip-quote");
    const currentTip = tips[state.tipIndex % tips.length];
    const nextTip = tips[(state.tipIndex + 1) % tips.length];

    if (heroTip) heroTip.textContent = currentTip;
    if (footerTip) footerTip.textContent = nextTip;

    const waUrl = appData.meta?.whatsappGroupUrl || "https://chat.whatsapp.com/";
    const heroWa = document.getElementById("whatsapp-cta-hero");
    const footerWa = document.getElementById("whatsapp-cta-footer");
    if (heroWa) heroWa.href = waUrl;
    if (footerWa) footerWa.href = waUrl;
  }

  function updateGlobalMetrics() {
    const allSubjects = appData.subjects || [];
    const totalSubjectsEl = document.getElementById("stat-subjects");
    const totalFilesEl = document.getElementById("stat-files");
    const subjectsHintEl = document.getElementById("stat-subjects-hint");

    const contextCount = allSubjects.filter(
      (s) => s.levelId === state.levelId && s.termId === state.termId
    ).length;

    if (totalSubjectsEl) totalSubjectsEl.textContent = allSubjects.length;
    if (subjectsHintEl) {
      subjectsHintEl.textContent = `${contextCount} في الاختيار النشط`;
    }
    if (totalFilesEl) {
      totalFilesEl.textContent = getTotalFilesCount(allSubjects);
    }
  }

  function renderHomeShortcuts() {
    updateGlobalMetrics();
    const grid = document.getElementById("home-shortcuts-grid");
    if (!grid) return;

    // Get subjects from appData; if empty, show empty state
    const subjects = (appData.subjects && appData.subjects.length > 0)
      ? appData.subjects
      : [];

    const activeSubjects = subjects.filter(
      (s) => s.levelId === state.levelId && s.termId === state.termId
    );
    const featured =
      activeSubjects.length > 0
        ? activeSubjects.slice(0, 6)
        : subjects.slice(0, 6);

    if (featured.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-code">{ shortcuts: [] }</div>
          <h3>لا توجد مواد مضافة بعد</h3>
        </div>
      `;
      return;
    }

    grid.innerHTML = featured
      .map((subj) => {
        const fileCount = (subj.sections || []).reduce(
          (acc, sec) => acc + (sec.items ? sec.items.length : 0),
          0
        );
        return `
          <button
            type="button"
            class="shortcut-card"
            data-shortcut-subject="${escapeHtml(subj.id)}"
            data-shortcut-level="${escapeHtml(subj.levelId)}"
            data-shortcut-term="${escapeHtml(subj.termId)}"
          >
            <div>
              <div class="shortcut-card-top">
                <span class="subject-code-badge">${escapeHtml(subj.code || "CS")}</span>
                <span class="subject-context-pill">${escapeHtml(getLevelName(subj.levelId))} • ${escapeHtml(getTermName(subj.termId))}</span>
              </div>
              <h3>${escapeHtml(subj.name)}</h3>
              <p>${escapeHtml(subj.description || "تصفح ملفات الشرح والحل وداتا الدكاترة")}</p>
            </div>
            <div class="shortcut-card-top" style="margin-top:0.35rem;">
              <span class="mono-num" style="font-size:0.8rem;color:var(--accent);font-weight:700;">${fileCount} ملفات</span>
              <span style="font-size:0.82rem;color:var(--primary);font-weight:700;">افتح المادة ←</span>
            </div>
          </button>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-shortcut-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lvl = btn.getAttribute("data-shortcut-level");
        const term = btn.getAttribute("data-shortcut-term");
        const subjId = btn.getAttribute("data-shortcut-subject");
        if (ALLOWED_LEVEL_IDS.includes(lvl)) state.levelId = lvl;
        if (ALLOWED_TERM_IDS.includes(term)) state.termId = term;
        state.subjectFilter = subjId;
        state.activeCategoryPage = "files";
        switchView("levels");
      });
    });
  }

  // ==========================================================================
  // TAB 2: 🎓 المراحل الدراسية (4 Levels × 2 Terms × 3+ Category Pages)
  // ==========================================================================
  function getCustomPagesForContext() {
    return (appData.customPages || []).filter((p) => {
      const levelOk = !p.levelId || p.levelId === "all" || p.levelId === state.levelId;
      const termOk = !p.termId || p.termId === "all" || p.termId === state.termId;
      return levelOk && termOk;
    });
  }

  function renderLevelAndTermPills() {
    const levelContainer = document.getElementById("level-pills");
    const termContainer = document.getElementById("term-pills");
    const levels = getStudentLevels();
    const terms = getStudentTerms();

    if (levelContainer) {
      levelContainer.innerHTML = levels
        .map(
          (lvl) => `
          <button
            type="button"
            class="filter-pill ${lvl.id === state.levelId ? "is-active" : ""}"
            data-select-level="${escapeHtml(lvl.id)}"
            title="${escapeHtml(lvl.description || lvl.name)}"
          >
            <span>${escapeHtml(lvl.name)}</span>
            <span class="pill-code">${escapeHtml(lvl.code || "")}</span>
          </button>
        `
        )
        .join("");

      levelContainer.querySelectorAll("[data-select-level]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.levelId = btn.getAttribute("data-select-level");
          state.subjectFilter = "all";
          renderLevelsWorkspace();
        });
      });
    }

    if (termContainer) {
      termContainer.innerHTML = terms
        .map(
          (term) => `
          <button
            type="button"
            class="filter-pill ${term.id === state.termId ? "is-active" : ""}"
            data-select-term="${escapeHtml(term.id)}"
          >
            <span>${escapeHtml(term.name)}</span>
            <span class="pill-code">${escapeHtml(term.code || "")}</span>
          </button>
        `
        )
        .join("");

      termContainer.querySelectorAll("[data-select-term]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.termId = btn.getAttribute("data-select-term");
          state.subjectFilter = "all";
          renderLevelsWorkspace();
        });
      });
    }

    const activeLabel = document.getElementById("active-context-label");
    if (activeLabel) {
      activeLabel.textContent = `${getLevelName(state.levelId)} • ${getTermName(state.termId)}`;
    }
  }

  function renderCategoryPagesNav() {
    const nav = document.getElementById("category-pages-nav");
    if (!nav) return;

    const customPages = getCustomPagesForContext();
    const pages = [
      { id: "files", icon: "📚", title: "الملفات" },
      { id: "quizzes", icon: "🧠", title: "الاختبارات التفاعلية" },
      { id: "doctors", icon: "👨‍🏫", title: "داتا الدكاترة" },
      ...customPages.map((cp) => ({
        id: cp.id,
        icon: cp.icon || "📂",
        title: cp.title
      }))
    ];

    if (!pages.some((p) => p.id === state.activeCategoryPage)) {
      state.activeCategoryPage = "files";
    }

    nav.innerHTML = pages
      .map(
        (p) => `
        <button
          type="button"
          class="category-page-btn ${state.activeCategoryPage === p.id ? "is-active" : ""}"
          data-category-page="${escapeHtml(p.id)}"
        >
          <span>${escapeHtml(p.icon)}</span>
          <span>${escapeHtml(p.title)}</span>
        </button>
      `
      )
      .join("");

    nav.querySelectorAll("[data-category-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategoryPage = btn.getAttribute("data-category-page");
        renderCategoryPagesNav();
        renderActiveCategoryPanel();
      });
    });
  }

  function renderLevelsWorkspace() {
    renderLevelAndTermPills();
    renderCategoryPagesNav();
    populateSubjectFilter();
    syncTodoSubjects();
    renderActiveCategoryPanel();
  }

  function renderActiveCategoryPanel() {
    const filesPanel = document.getElementById("cat-panel-files");
    const quizzesPanel = document.getElementById("cat-panel-quizzes");
    const doctorsPanel = document.getElementById("cat-panel-doctors");
    const customPanel = document.getElementById("cat-panel-custom");

    const cat = state.activeCategoryPage;
    if (filesPanel) filesPanel.hidden = cat !== "files";
    if (quizzesPanel) quizzesPanel.hidden = cat !== "quizzes";
    if (doctorsPanel) doctorsPanel.hidden = cat !== "doctors";
    if (customPanel) {
      customPanel.hidden = cat === "files" || cat === "quizzes" || cat === "doctors";
    }

    if (cat === "files") {
      renderFilesCategory();
    } else if (cat === "quizzes") {
      if (window.QuizEngine) {
        window.QuizEngine.setContext(state.levelId, state.termId);
      }
    } else if (cat === "doctors") {
      renderDoctorsCategory();
    } else {
      renderCustomCategoryPage(cat);
    }
  }

  function getContextSubjects() {
    if (state.searchAllLevels) {
      return appData.subjects || [];
    }
    return (appData.subjects || []).filter(
      (s) => s.levelId === state.levelId && s.termId === state.termId
    );
  }

  function populateSubjectFilter() {
    const subjectSelect = document.getElementById("subject-filter-select");
    if (!subjectSelect) return;
    const contextSubjects = getContextSubjects();
    const prev = state.subjectFilter;
    const options = ['<option value="all">كل المواد في هذا الاختيار</option>'];
    contextSubjects.forEach((subj) => {
      options.push(
        `<option value="${escapeHtml(subj.id)}">${escapeHtml(subj.name)}</option>`
      );
    });
    subjectSelect.innerHTML = options.join("");
    const stillExists = contextSubjects.some((s) => s.id === prev);
    subjectSelect.value = stillExists ? prev : "all";
    state.subjectFilter = subjectSelect.value;
  }

  function syncTodoSubjects() {
    if (!window.StudyTodo) return;
    const names = (appData.subjects || [])
      .filter((s) => s.levelId === state.levelId && s.termId === state.termId)
      .map((s) => s.name);
    window.StudyTodo.setAvailableSubjects(names);
  }

  function itemMatchesQuery(item, query) {
    if (!query) return true;
    const q = query.toLowerCase();
    const haystack = [item.title, item.description, item.badge, ...(item.tags || [])]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  }

  // Category Page 1: 📚 الملفات (ملفات الشرح + ملفات الحل)
  function renderFilesCategory() {
    updateGlobalMetrics();

    const container = document.getElementById("subjects-container");
    const summaryEl = document.getElementById("results-summary");
    const resetBtn = document.getElementById("reset-filters-btn");
    if (!container) return;

    const query = state.searchQuery.trim().toLowerCase();
    const hasActiveFilter =
      Boolean(query) ||
      state.subjectFilter !== "all" ||
      state.sectionFilter !== "all" ||
      state.searchAllLevels;

    if (resetBtn) {
      resetBtn.classList.toggle("is-hidden", !hasActiveFilter);
    }

    let subjects = getContextSubjects();
    if (state.subjectFilter !== "all") {
      subjects = subjects.filter((s) => s.id === state.subjectFilter);
    }

    const renderedEntries = [];
    let matchedItemsCount = 0;

    subjects.forEach((subj) => {
      const subjTextMatch =
        !query ||
        [subj.name, subj.code, subj.description]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query);

      // Exclude doctor sections here since they have their own dedicated tab 👨‍🏫 داتا الدكاترة
      const nonDoctorSections = (subj.sections || []).filter((sec) => !isDoctorSection(sec));

      const explainItems = [];
      const solutionItems = [];

      nonDoctorSections.forEach((sec) => {
        const secMatch =
          !query ||
          [sec.title, sec.type].filter(Boolean).join(" ").toLowerCase().includes(query);

        const isExp = isExplainSection(sec);
        if (state.sectionFilter === "explain" && !isExp) return;
        if (state.sectionFilter === "solution" && isExp) return;

        (sec.items || []).forEach((item) => {
          if (!query || subjTextMatch || secMatch || itemMatchesQuery(item, query)) {
            const entry = { section: sec, item };
            if (isExp) explainItems.push(entry);
            else solutionItems.push(entry);
          }
        });
      });

      const total = explainItems.length + solutionItems.length;
      if (!query || subjTextMatch || total > 0) {
        matchedItemsCount += total;
        renderedEntries.push({
          subject: subj,
          explainItems,
          solutionItems,
          totalItems: total
        });
      }
    });

    if (summaryEl) {
      const scopeLabel = state.searchAllLevels
        ? "جميع المستويات والترمات"
        : `${getLevelName(state.levelId)} — ${getTermName(state.termId)}`;
      summaryEl.innerHTML = `عرض <strong class="mono-num">${renderedEntries.length}</strong> مادة و <strong class="mono-num">${matchedItemsCount}</strong> ملف في <strong>${escapeHtml(scopeLabel)}</strong>`;
    }

    if (renderedEntries.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-code">{ files: [] }</div>
          <h3>مفيش حاجة بالاسم ده</h3>
          <p>جرّب كلمة تانية أو غيّر الفرقة / الترم.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = renderedEntries
      .map(({ subject, explainItems, solutionItems, totalItems }) =>
        renderFilesSubjectCard(subject, explainItems, solutionItems, totalItems)
      )
      .join("");

    bindFileCardEvents(container);
  }

  function renderFilesSubjectCard(subject, explainItems, solutionItems, totalItems) {
    const showExplain = state.sectionFilter !== "solution";
    const showSolution = state.sectionFilter !== "explain";

    return `
      <article class="subject-card" data-subject-id="${escapeHtml(subject.id)}">
        <header class="subject-header">
          <div>
            <div class="subject-title-row">
              <span class="subject-code-badge">${escapeHtml(subject.code || "CS")}</span>
              <span class="subject-context-pill">${escapeHtml(getLevelName(subject.levelId))} • ${escapeHtml(getTermName(subject.termId))}</span>
            </div>
            <h2 class="subject-name">${escapeHtml(subject.name)}</h2>
            ${
              subject.description
                ? `<p class="subject-desc">${escapeHtml(subject.description)}</p>`
                : ""
            }
          </div>
          <div class="subject-meta-right">
            <span class="subject-count-chip mono-num">${totalItems} ملف</span>
          </div>
        </header>

        <div class="section-body">
          ${
            showExplain
              ? renderSplitGroup(subject, "ملفات الشرح", "📖", explainItems)
              : ""
          }
          ${
            showSolution
              ? renderSplitGroup(subject, "ملفات الحل وبنوك الأسئلة", "✍️", solutionItems)
              : ""
          }
        </div>
      </article>
    `;
  }

  function renderSplitGroup(subject, title, icon, entries) {
    return `
      <div class="subject-split-group">
        <div class="subject-split-header">
          <h3 class="subject-split-title">
            <span>${icon}</span>
            <span>${escapeHtml(title)}</span>
          </h3>
          <span class="mono-num" style="font-size:0.78rem;color:var(--text-subtle);">${entries.length} ملف</span>
        </div>
        ${
          entries.length === 0
            ? `<p class="muted-text" style="margin:0;font-size:0.86rem;">لا توجد ملفات مضافة في هذا القسم حالياً.</p>`
            : `<div class="files-grid">${entries
                .map(({ section, item }) => renderFileCard(subject, section, item))
                .join("")}</div>`
        }
      </div>
    `;
  }

  // Category Page 3: 👨‍🏫 داتا الدكاترة
  function renderDoctorsCategory() {
    const container = document.getElementById("doctors-container");
    if (!container) return;

    const subjects = (appData.subjects || []).filter(
      (s) => s.levelId === state.levelId && s.termId === state.termId
    );

    if (subjects.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-code">{ doctors_data: [] }</div>
          <h3>لا توجد مواد مضافة في هذا الترم بعد</h3>
        </div>
      `;
      return;
    }

    container.innerHTML = subjects
      .map((subj) => {
        const docSections = (subj.sections || []).filter((sec) => isDoctorSection(sec));
        const items = [];
        docSections.forEach((sec) => {
          (sec.items || []).forEach((item) => items.push({ section: sec, item }));
        });

        return `
          <article class="subject-card">
            <header class="subject-header">
              <div>
                <div class="subject-title-row">
                  <span class="subject-code-badge">${escapeHtml(subj.code || "CS")}</span>
                  <span class="subject-context-pill">داتا الدكاترة الرسمية</span>
                </div>
                <h2 class="subject-name">${escapeHtml(subj.name)}</h2>
              </div>
              <div class="subject-meta-right">
                <span class="subject-count-chip mono-num">${items.length} ملف</span>
              </div>
            </header>
            <div class="section-body">
              ${
                items.length === 0
                  ? `<div class="empty-state" style="padding:1.2rem;">
                      <div class="empty-state-code">{ slides: [] }</div>
                      <h3>لا توجد سلايدات أو مراجع مرفوعة لهذه المادة بعد</h3>
                      <p>سيتم إضافة داتا الدكاترة والمحاضرات الرسمية قريباً.</p>
                    </div>`
                  : `<div class="files-grid">${items
                      .map(({ section, item }) => renderFileCard(subj, section, item))
                      .join("")}</div>`
              }
            </div>
          </article>
        `;
      })
      .join("");

    bindFileCardEvents(container);
  }

  // Dynamic Custom Category Pages added by Admin
  function renderCustomCategoryPage(pageId) {
    const container = document.getElementById("custom-page-container");
    if (!container) return;

    const page = (appData.customPages || []).find((p) => p.id === pageId);
    if (!page) {
      container.innerHTML = "";
      return;
    }

    const items = page.items || [];
    const pseudoSubject = {
      id: `custom_${page.id}`,
      code: page.code || "CUSTOM",
      name: page.title
    };
    const pseudoSection = {
      id: page.id,
      title: page.title
    };

    container.innerHTML = `
      <article class="subject-card">
        <header class="subject-header">
          <div>
            <div class="subject-title-row">
              <span class="subject-code-badge">${escapeHtml(page.icon || "📂")}</span>
              <span class="subject-context-pill">قسم مخصص</span>
            </div>
            <h2 class="subject-name">${escapeHtml(page.title)}</h2>
            ${
              page.description
                ? `<p class="subject-desc">${escapeHtml(page.description)}</p>`
                : ""
            }
          </div>
          <div class="subject-meta-right">
            <span class="subject-count-chip mono-num">${items.length} عنصر</span>
          </div>
        </header>
        <div class="section-body">
          ${
            items.length === 0
              ? `<div class="empty-state">
                  <div class="empty-state-code">{ items: [] }</div>
                  <h3>لا توجد ملفات مضافة في هذا القسم حالياً</h3>
                </div>`
              : `<div class="files-grid">${items
                  .map((item) => renderFileCard(pseudoSubject, pseudoSection, item))
                  .join("")}</div>`
          }
        </div>
      </article>
    `;

    bindFileCardEvents(container, pseudoSubject, pseudoSection);
  }

  function renderFileCard(subject, section, item) {
    const typeMeta = getItemTypeMeta(item.itemType);
    const isAdded =
      window.StudyTodo && window.StudyTodo.hasActiveTaskForFile(item.id);
    const isRecent = isUpdatedWithinDays(item.updatedAt, 7);
    const bookmarked = isBookmarked(item.id);

    return `
      <article class="file-card" data-file-id="${escapeHtml(item.id)}">
        <div>
          <div class="file-card-top">
            <span class="file-type-chip ${typeMeta.className}">${typeMeta.label}</span>
            <div class="file-badges-group">
              ${isRecent ? `<span class="file-new-badge">جديد / محدّث</span>` : ""}
              ${
                item.badge
                  ? `<span class="file-custom-badge">${escapeHtml(item.badge)}</span>`
                  : ""
              }
              <button
                type="button"
                class="btn btn-outline btn-sm bookmark-btn ${bookmarked ? "is-bookmarked" : ""}"
                data-bookmark-item="${escapeHtml(item.id)}"
                data-subject-id="${escapeHtml(subject.id)}"
                data-section-id="${escapeHtml(section.id)}"
                title="${bookmarked ? "إزالة من المحفوظات" : "حفظ في المحفوظات"}"
                aria-label="حفظ في المحفوظات"
              >
                ${bookmarked ? "🔖" : "🏷️"}
              </button>
            </div>
          </div>
          <h4 class="file-title">${escapeHtml(item.title)}</h4>
          ${
            item.description
              ? `<p class="file-desc">${escapeHtml(item.description)}</p>`
              : ""
          }
          <div class="file-meta-row">
            ${
              item.pages
                ? `<span class="file-meta-pill mono-num">📄 ${escapeHtml(item.pages)} صفحة</span>`
                : ""
            }
            ${
              item.fileSize
                ? `<span class="file-meta-pill mono-num">💾 ${escapeHtml(item.fileSize)}</span>`
                : ""
            }
            ${
              item.updatedAt
                ? `<span class="file-meta-pill mono-num">🕒 ${escapeHtml(item.updatedAt)}</span>`
                : ""
            }
          </div>
          ${
            item.tags && item.tags.length > 0
              ? `
            <div class="file-tags">
              ${item.tags
                .map((tag) => `<span class="file-tag">#${escapeHtml(tag)}</span>`)
                .join("")}
            </div>
          `
              : ""
          }
        </div>

        <div class="file-actions">
          <button
            type="button"
            class="btn btn-primary"
            data-preview-item="${escapeHtml(item.id)}"
            data-subject-id="${escapeHtml(subject.id)}"
            data-section-id="${escapeHtml(section.id)}"
          >
            معاينة
          </button>
          <a
            href="${escapeHtml(item.downloadUrl || item.previewUrl || "#")}"
            target="_blank"
            rel="noopener noreferrer"
            download
            class="btn btn-outline"
          >
            ${item.itemType === "pdf" ? "تحميل" : "فتح"}
          </a>
          <button
            type="button"
            class="btn btn-outline btn-add-todo ${isAdded ? "is-added" : ""}"
            data-add-todo-item="${escapeHtml(item.id)}"
            data-subject-id="${escapeHtml(subject.id)}"
            data-section-id="${escapeHtml(section.id)}"
          >
            ${isAdded ? "✓ في مهامي" : "+ أضف لمهامي"}
          </button>
        </div>
      </article>
    `;
  }

  function findItemContext(subjectId, sectionId, itemId, customSubj, customSec) {
    if (customSubj && customSec && subjectId === customSubj.id) {
      const page = (appData.customPages || []).find((p) => p.id === customSec.id);
      const item = (page?.items || []).find((it) => it.id === itemId);
      return item ? { subject: customSubj, section: customSec, item } : null;
    }
    const subject = (appData.subjects || []).find((s) => s.id === subjectId);
    if (!subject) return null;
    const section = (subject.sections || []).find((sec) => sec.id === sectionId);
    if (!section) return null;
    const item = (section.items || []).find((it) => it.id === itemId);
    if (!item) return null;
    return { subject, section, item };
  }

  function bindFileCardEvents(container, customSubj = null, customSec = null) {
    container.querySelectorAll("[data-preview-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ctx = findItemContext(
          btn.getAttribute("data-subject-id"),
          btn.getAttribute("data-section-id"),
          btn.getAttribute("data-preview-item"),
          customSubj,
          customSec
        );
        if (ctx) openPreviewModal(ctx);
      });
    });

    container.querySelectorAll("[data-add-todo-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ctx = findItemContext(
          btn.getAttribute("data-subject-id"),
          btn.getAttribute("data-section-id"),
          btn.getAttribute("data-add-todo-item"),
          customSubj,
          customSec
        );
        if (!ctx || !window.StudyTodo) return;

        window.StudyTodo.addTaskFromFile({
          id: ctx.item.id,
          title: ctx.item.title,
          pages: ctx.item.pages,
          subjectName: ctx.subject.name,
          sectionTitle: ctx.section.title
        });

        btn.classList.add("is-added");
        btn.textContent = "✓ في مهامي";
      });
    });

    container.querySelectorAll("[data-bookmark-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ctx = findItemContext(
          btn.getAttribute("data-subject-id"),
          btn.getAttribute("data-section-id"),
          btn.getAttribute("data-bookmark-item"),
          customSubj,
          customSec
        );
        if (!ctx) return;
        const saved = toggleBookmark(ctx.subject, ctx.section, ctx.item);
        btn.classList.toggle("is-bookmarked", saved);
        btn.textContent = saved ? "🔖" : "🏷️";
      });
    });
  }

  // ==========================================================================
  // TAB 5: 🧰 المزيد (More: Schedule/Countdowns, Bookmarks, FAQ/Report, About)
  // ==========================================================================
  function renderMoreView() {
    document.querySelectorAll("[data-more-tab]").forEach((btn) => {
      btn.classList.toggle(
        "is-active",
        btn.getAttribute("data-more-tab") === state.activeMoreTab
      );
    });

    const container = document.getElementById("more-content-container");
    if (!container) return;

    if (state.activeMoreTab === "schedule") {
      renderScheduleAndCountdowns(container);
    } else if (state.activeMoreTab === "bookmarks") {
      renderBookmarksTab(container);
    } else if (state.activeMoreTab === "faq") {
      renderFaqAndReportsTab(container);
    } else {
      renderAboutTab(container);
    }
  }

  function getCountdownParts(dateStr) {
    const target = new Date(dateStr).getTime();
    if (Number.isNaN(target)) return { expired: true, days: 0, hours: 0, mins: 0 };
    const diff = target - Date.now();
    if (diff <= 0) return { expired: true, days: 0, hours: 0, mins: 0 };
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    return { expired: false, days, hours, mins };
  }

  function renderScheduleAndCountdowns(container) {
    const countdowns = appData.examCountdowns || [];
    const schedules = appData.schedules || [];

    const countdownHtml =
      countdowns.length === 0
        ? `<div class="empty-state"><div class="empty-state-code">{ exams: [] }</div><h3>لا توجد عدادات امتحانات مضافة حالياً</h3></div>`
        : `<div class="more-cards-grid">${countdowns
            .map((ex) => {
              const p = getCountdownParts(ex.examDate);
              return `
                <article class="countdown-card">
                  <div class="shortcut-card-top">
                    <span class="subject-code-badge">EXAM</span>
                    <span class="subject-context-pill">${escapeHtml(getLevelName(ex.levelId || "level-2"))}</span>
                  </div>
                  <h3 style="margin:0;font-size:1rem;">${escapeHtml(ex.title)}</h3>
                  <p style="margin:0;font-size:0.84rem;color:var(--text-muted);">📍 ${escapeHtml(ex.location || "الكلية")} • 🗓️ ${escapeHtml(String(ex.examDate).slice(0, 10))}</p>
                  ${
                    p.expired
                      ? `<div class="badge-correct" style="padding:0.45rem;border-radius:var(--radius-md);text-align:center;">انتهى موعد الامتحان</div>`
                      : `
                    <div class="countdown-timer-row">
                      <div class="countdown-unit"><strong class="mono-num">${p.days}</strong><span>يوم</span></div>
                      <div class="countdown-unit"><strong class="mono-num">${p.hours}</strong><span>ساعة</span></div>
                      <div class="countdown-unit"><strong class="mono-num">${p.mins}</strong><span>دقيقة</span></div>
                    </div>
                  `
                  }
                </article>
              `;
            })
            .join("")}</div>`;

    const scheduleHtml =
      schedules.length === 0
        ? `<div class="empty-state" style="margin-top:1rem;"><div class="empty-state-code">{ schedule: [] }</div><h3>لا توجد مواعيد مضافة في الجدول بعد</h3></div>`
        : `
        <div class="schedule-table-wrap">
          <table class="schedule-table">
            <thead>
              <tr>
                <th>اليوم</th>
                <th>الوقت</th>
                <th>الموعد / المحاضرة</th>
                <th>النوع</th>
                <th>المكان</th>
                <th>المستوى</th>
              </tr>
            </thead>
            <tbody>
              ${schedules
                .map(
                  (row) => `
                <tr>
                  <td><strong>${escapeHtml(row.day)}</strong></td>
                  <td class="mono-num">${escapeHtml(row.time)}</td>
                  <td>${escapeHtml(row.title)}</td>
                  <td><span class="file-custom-badge">${escapeHtml(row.type || "محاضرة")}</span></td>
                  <td>${escapeHtml(row.location || "—")}</td>
                  <td><span class="subject-context-pill">${escapeHtml(getLevelName(row.levelId || "level-2"))}</span></td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      `;

    container.innerHTML = `
      <div class="subject-card" style="padding:1.25rem;">
        <div class="section-head-row">
          <div>
            <span class="mono-tag">:: EXAM_COUNTDOWNS</span>
            <h2>عدادات الامتحانات القادمة</h2>
          </div>
        </div>
        ${countdownHtml}

        <div class="section-head-row" style="margin-top:1.75rem;">
          <div>
            <span class="mono-tag">:: WEEKLY_SCHEDULE</span>
            <h2>جدول المواعيد والمحاضرات</h2>
          </div>
        </div>
        ${scheduleHtml}
      </div>
    `;
  }

  function renderBookmarksTab(container) {
    if (bookmarks.length === 0) {
      container.innerHTML = `
        <div class="subject-card" style="padding:1.5rem;">
          <div class="empty-state">
            <h3>لسه مفيش حاجة محفوظة هنا</h3>
            <p>دوس على 🏷️ في أي ملف عشان تركنه هنا وترجعله بسرعة قبل الامتحان.</p>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="subject-card" style="padding:1.25rem;">
        <div class="section-head-row">
          <div>
            <span class="mono-tag">:: SAVED_FILES</span>
            <h2>الملفات المحفوظة (${bookmarks.length})</h2>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="clear-bookmarks-btn" style="color:var(--danger);">مسح الكل</button>
        </div>
        <div class="files-grid">
          ${bookmarks
            .map(
              (b) => `
            <article class="file-card">
              <div>
                <div class="file-card-top">
                  <span class="file-type-chip ${getItemTypeMeta(b.itemType).className}">${getItemTypeMeta(b.itemType).label}</span>
                  <span class="subject-context-pill">${escapeHtml(b.subjectName)}</span>
                </div>
                <h4 class="file-title">${escapeHtml(b.title)}</h4>
                ${b.description ? `<p class="file-desc">${escapeHtml(b.description)}</p>` : ""}
              </div>
              <div class="file-actions">
                <button type="button" class="btn btn-primary" data-bm-preview="${escapeHtml(b.id)}">معاينة</button>
                <a href="${escapeHtml(b.downloadUrl || b.previewUrl || "#")}" target="_blank" rel="noopener noreferrer" download class="btn btn-outline">تحميل</a>
                <button type="button" class="btn btn-ghost btn-sm" data-bm-remove="${escapeHtml(b.id)}" style="color:var(--danger);">إزالة</button>
              </div>
            </article>
          `
            )
            .join("")}
        </div>
      </div>
    `;

    document.getElementById("clear-bookmarks-btn")?.addEventListener("click", () => {
      bookmarks = [];
      saveBookmarks();
      renderMoreView();
    });

    container.querySelectorAll("[data-bm-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-bm-remove");
        bookmarks = bookmarks.filter((b) => b.id !== id);
        saveBookmarks();
        renderMoreView();
      });
    });

    container.querySelectorAll("[data-bm-preview]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const b = bookmarks.find((item) => item.id === btn.getAttribute("data-bm-preview"));
        if (!b) return;
        openPreviewModal({
          subject: { id: b.subjectId, name: b.subjectName, code: b.subjectCode },
          section: { id: b.sectionId, title: b.sectionTitle },
          item: b
        });
      });
    });
  }

  function renderFaqAndReportsTab(container) {
    const faqs = appData.faqItems || [];
    container.innerHTML = `
      <div class="subject-card" style="padding:1.25rem;">
        <div class="section-head-row">
          <div>
            <span class="mono-tag">:: FAQ_AND_REPORTS</span>
            <h2>أسئلة وبلاغات</h2>
          </div>
        </div>

        <div class="faq-list">
          ${faqs
            .map(
              (f) => `
            <div class="faq-item">
              <h4>❓ ${escapeHtml(f.q)}</h4>
              <p>${escapeHtml(f.a)}</p>
            </div>
          `
            )
            .join("")}
        </div>

        <form class="report-panel" id="more-report-form" style="margin-top:1.25rem;" >
          <div class="report-panel-head">
            <strong>ابعت سؤال أو بلّغ عن لينك واقع / غلطة</strong>
          </div>
          <div class="form-row-2">
            <input type="text" id="more-report-subject" class="todo-input" placeholder="اسم المادة أو الملف (مثال: CS-201)" required />
            <select id="more-report-type" class="todo-select">
              <option value="خطأ في ملف">خطأ مطبعي / علمي</option>
              <option value="رابط لا يعمل">رابط لا يعمل</option>
              <option value="اقتراح">اقتراح أو طلب ملف</option>
            </select>
          </div>
          <textarea id="more-report-msg" class="todo-input" rows="3" placeholder="اكتب التفاصيل هنا..." required></textarea>
          <div class="report-panel-actions">
            <button type="submit" class="btn btn-teal btn-sm">إرسال عبر واتساب</button>
            <button type="button" class="btn btn-outline btn-sm" id="more-report-copy">نسخ نص البلاغ</button>
          </div>
        </form>
      </div>
    `;

    const form = document.getElementById("more-report-form");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const subj = document.getElementById("more-report-subject")?.value.trim();
      const type = document.getElementById("more-report-type")?.value;
      const msg = document.getElementById("more-report-msg")?.value.trim();
      const fullText = `بلاغ / سؤال (${type}) في AbdoHany.Files\nالمادة/الملف: ${subj}\nالتفاصيل: ${msg}`;
      const baseWa = appData.meta?.reportContactUrl || "https://wa.me/";
      const sep = baseWa.includes("?") ? "&" : "?";
      window.open(`${baseWa}${sep}text=${encodeURIComponent(fullText)}`, "_blank", "noopener");
      form.reset();
      showToast("الرسالة جاهزة، هتفتح على واتساب دلوقتي", "info");
    });

    document.getElementById("more-report-copy")?.addEventListener("click", () => {
      const subj = document.getElementById("more-report-subject")?.value.trim();
      const type = document.getElementById("more-report-type")?.value;
      const msg = document.getElementById("more-report-msg")?.value.trim();
      if (!subj || !msg) {
        showToast("املأ الخانات الأول عشان تنسخ", "info");
        return;
      }
      const fullText = `بلاغ (${type}) | ${subj} | ${msg}`;
      navigator.clipboard?.writeText(fullText).then(() => {
        showToast("اتنسخ نص البلاغ، تمام!", "success");
      });
    });
  }

  function renderAboutTab(container) {
    container.innerHTML = `
      <div class="subject-card" style="padding:1.4rem;">
        <span class="mono-tag">:: ABOUT_INITIATIVE</span>
        <h2 style="margin:0.35rem 0 0.75rem;">عن مبادرة AbdoHany.Files</h2>
        <p style="line-height:1.75;color:var(--text-muted);">
          <strong>AbdoHany.Files</strong> هي مبادرة طلابية مجانية ومفتوحة لخدمة طلاب قسم علوم الحاسب — كلية العلوم، جامعة طنطا.
          تهدف إلى تجميع وتنظيم ملفات الشرح، بنوك الأسئلة، الامتحانات السابقة، داتا الدكاترة الرسمية، والاختبارات التفاعلية في واجهة سريعة ومريحة للمذاكرة.
        </p>
        <div class="hero-notice" style="margin-top:1rem;">
          <span class="mono-tag notice-code">:: DISCLAIMER</span>
          <span>جميع المذكرات والملخصات الطلابية هي مجهود مساعد للمذاكرة ولا تغني عن حضور المحاضرات والسكاشن أو الرجوع لداتا الدكاترة الرسمية.</span>
        </div>
        <div style="margin-top:1.15rem;display:flex;gap:0.75rem;flex-wrap:wrap;">
          <a href="${escapeHtml(appData.meta?.whatsappGroupUrl || "https://chat.whatsapp.com/")}" target="_blank" rel="noopener noreferrer" class="btn btn-teal">
            انضم لجروب تحديثات الواتساب
          </a>
          <button type="button" class="btn btn-outline" id="replay-tutorial-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"></path><path d="M1 20v-6h6"></path><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
            <span>إعادة الجولة التعريفية</span>
          </button>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // PDF / Resource Preview Modal
  // ==========================================================================
  function toEmbeddableUrl(url) {
    if (!url) return "";
    const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
    if (driveMatch && driveMatch[1]) {
      return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
    }
    const openMatch = url.match(/drive\.google\.com\/open\?id=([^&]+)/);
    if (openMatch && openMatch[1]) {
      return `https://drive.google.com/file/d/${openMatch[1]}/preview`;
    }
    return url;
  }

  function openPreviewModal(ctx) {
    const modal = document.getElementById("preview-modal");
    if (!modal) return;

    state.currentPreviewItem = ctx;

    const metaEl = document.getElementById("preview-modal-meta");
    const titleEl = document.getElementById("preview-modal-title");
    const descEl = document.getElementById("preview-modal-desc");
    const iframe = document.getElementById("preview-iframe");
    const fallback = document.getElementById("preview-fallback");
    const fallbackLink = document.getElementById("preview-fallback-link");
    const downloadBtn = document.getElementById("preview-download-btn");
    const newTabBtn = document.getElementById("preview-newtab-btn");
    const addTodoBtn = document.getElementById("preview-add-todo-btn");
    const reportForm = document.getElementById("report-issue-form");

    if (metaEl) {
      metaEl.textContent = `${ctx.subject.code || "CS"} :: ${ctx.section.title}`;
    }
    if (titleEl) titleEl.textContent = ctx.item.title;
    if (descEl) descEl.textContent = ctx.item.description || "";

    const previewUrl = ctx.item.previewUrl || ctx.item.downloadUrl || "";
    const downloadUrl = ctx.item.downloadUrl || previewUrl || "#";

    if (downloadBtn) downloadBtn.href = downloadUrl;
    if (newTabBtn) newTabBtn.href = previewUrl || downloadUrl;
    if (fallbackLink) fallbackLink.href = previewUrl || downloadUrl;

    const canEmbed = ctx.item.itemType === "pdf" && Boolean(previewUrl);
    if (iframe && fallback) {
      if (canEmbed) {
        iframe.hidden = false;
        fallback.hidden = true;
        iframe.src = toEmbeddableUrl(previewUrl);
      } else {
        iframe.hidden = true;
        iframe.src = "about:blank";
        fallback.hidden = false;
      }
    }

    if (addTodoBtn && window.StudyTodo) {
      const added = window.StudyTodo.hasActiveTaskForFile(ctx.item.id);
      addTodoBtn.textContent = added ? "✓ مضاف لمهامي" : "+ أضف لمهامي";
    }

    if (reportForm) reportForm.hidden = true;
    modal.hidden = false;
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = true;
    if (modalId === "preview-modal") {
      const iframe = document.getElementById("preview-iframe");
      if (iframe) iframe.src = "about:blank";
    }
  }

  function initPreviewModalEvents() {
    const addTodoBtn = document.getElementById("preview-add-todo-btn");
    if (addTodoBtn) {
      addTodoBtn.addEventListener("click", () => {
        const ctx = state.currentPreviewItem;
        if (!ctx || !window.StudyTodo) return;
        window.StudyTodo.addTaskFromFile({
          id: ctx.item.id,
          title: ctx.item.title,
          pages: ctx.item.pages,
          subjectName: ctx.subject.name,
          sectionTitle: ctx.section.title
        });
        addTodoBtn.textContent = "✓ مضاف لمهامي";
        if (state.activeView === "levels") renderActiveCategoryPanel();
      });
    }

    const toggleReportBtn = document.getElementById("toggle-report-btn");
    const cancelReportBtn = document.getElementById("cancel-report-btn");
    const reportForm = document.getElementById("report-issue-form");
    const reportText = document.getElementById("report-issue-text");
    const copyReportBtn = document.getElementById("copy-report-btn");

    if (toggleReportBtn && reportForm) {
      toggleReportBtn.addEventListener("click", () => {
        reportForm.hidden = !reportForm.hidden;
        if (!reportForm.hidden && reportText) reportText.focus();
      });
    }

    if (cancelReportBtn && reportForm) {
      cancelReportBtn.addEventListener("click", () => {
        reportForm.hidden = true;
      });
    }

    if (reportForm) {
      reportForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const ctx = state.currentPreviewItem;
        const msg = (reportText?.value || "").trim();
        if (!ctx || !msg) return;
        const fullText = `بلاغ / استفسار في AbdoHany.Files\nالمادة: ${ctx.subject.name}\nالملف: ${ctx.item.title}\nالتفاصيل: ${msg}`;
        const baseWa = appData.meta?.reportContactUrl || "https://wa.me/";
        const sep = baseWa.includes("?") ? "&" : "?";
        window.open(`${baseWa}${sep}text=${encodeURIComponent(fullText)}`, "_blank", "noopener");
        reportForm.hidden = true;
        if (reportText) reportText.value = "";
        showToast("تم تجهيز البلاغ للفتح عبر واتساب", "info");
      });
    }

    if (copyReportBtn) {
      copyReportBtn.addEventListener("click", () => {
        const ctx = state.currentPreviewItem;
        const msg = (reportText?.value || "").trim();
        if (!ctx || !msg) {
          showToast("اكتب الملاحظة أولاً لنسخها", "info");
          return;
        }
        const fullText = `بلاغ في AbdoHany.Files | المادة: ${ctx.subject.name} | الملف: ${ctx.item.title} | التفاصيل: ${msg}`;
        navigator.clipboard?.writeText(fullText).then(() => {
          showToast("اتنسخ نص البلاغ، تمام!", "success");
        });
      });
    }
  }

  // ==========================================================================
  // Student Auth, Profile Settings & Competitive Leaderboard
  // ==========================================================================
  function populateLevelSelects() {
    const levelOptions = getStudentLevels()
      .map((l) => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.name)}</option>`)
      .join("");
    const signupLevel = document.getElementById("signup-level");
    const profileLevel = document.getElementById("profile-academic-level");
    if (signupLevel) signupLevel.innerHTML = levelOptions;
    if (profileLevel) profileLevel.innerHTML = levelOptions;
  }

  function renderHeaderUserWidget() {
    const container = document.getElementById("header-user-widget");
    if (!container) return;

    const user = window.StudentAuth?.currentUser;
    if (!user) {
      container.innerHTML = `
        <button type="button" class="btn btn-primary btn-sm" id="open-auth-modal-btn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          <span>تسجيل الدخول</span>
        </button>
      `;
      document.getElementById("open-auth-modal-btn")?.addEventListener("click", () => {
        openAuthModal("login");
      });
      return;
    }

    const isMasked = user.showNameOnLeaderboard === false;
    const initial = (user.displayName || "ط").trim().charAt(0).toUpperCase();

    container.innerHTML = `
      <button type="button" class="user-profile-pill" id="open-profile-modal-btn" title="الحساب والخصوصية">
        <span class="user-avatar-circle ${isMasked ? "user-avatar-circle--masked" : ""}" aria-hidden="true">
          ${isMasked ? "🕶️" : escapeHtml(initial)}
        </span>
        <span>${escapeHtml(user.displayName)}</span>
        <span class="user-pill-level mono-tag">${escapeHtml(getLevelShortName(user.academicLevel))}</span>
      </button>
    `;

    document.getElementById("open-profile-modal-btn")?.addEventListener("click", () => {
      openProfileModal();
    });
  }

  function openAuthModal(defaultTab = "login") {
    const modal = document.getElementById("auth-modal");
    if (!modal) return;
    populateLevelSelects();

    const errBox = document.getElementById("auth-error-box");
    if (errBox) {
      errBox.hidden = true;
      errBox.textContent = "";
    }

    const statusText = document.getElementById("auth-cloud-status-text");
    if (statusText && window.StudentAuth) {
      if (window.StudentAuth.providerType === "firebase") {
        statusText.textContent = "متصل بمحرك Firebase للمصادقة والمزامنة السحابية.";
      } else if (window.StudentAuth.providerType === "supabase") {
        statusText.textContent = "متصل بمحرك Supabase للمصادقة والمزامنة السحابية.";
      } else {
        statusText.textContent =
          "شغال حالياً بتخزين محلي تجريبي (يمكنك ربط Firebase أو Supabase عبر js/auth-cloud.js).";
      }
    }

    switchAuthTab(defaultTab);
    modal.hidden = false;
  }

  function switchAuthTab(tabKey) {
    document.querySelectorAll("[data-auth-tab]").forEach((t) => {
      t.classList.toggle("is-active", t.getAttribute("data-auth-tab") === tabKey);
    });
    document.querySelectorAll("[data-auth-panel]").forEach((p) => {
      p.hidden = p.getAttribute("data-auth-panel") !== tabKey;
    });
    const errBox = document.getElementById("auth-error-box");
    if (errBox) errBox.hidden = true;
  }

  function openProfileModal() {
    const user = window.StudentAuth?.currentUser;
    if (!user) {
      openAuthModal("login");
      return;
    }

    populateLevelSelects();
    const modal = document.getElementById("profile-modal");
    if (!modal) return;

    const rateEl = document.getElementById("profile-stat-rate");
    const tasksEl = document.getElementById("profile-stat-tasks");
    const quizEl = document.getElementById("profile-stat-quiz");
    const nameInput = document.getElementById("profile-display-name");
    const levelSelect = document.getElementById("profile-academic-level");
    const privacyToggle = document.getElementById("profile-privacy-toggle");

    if (rateEl) rateEl.textContent = `${user.completionRate || 0}%`;
    if (tasksEl) tasksEl.textContent = `${user.tasksCompleted || 0}/${user.totalTasks || 0}`;
    if (quizEl) quizEl.textContent = `${user.quizStats?.accuracyPercentage || 0}%`;
    if (nameInput) nameInput.value = user.displayName || "";
    if (levelSelect) levelSelect.value = user.academicLevel || "level-2";
    if (privacyToggle) privacyToggle.checked = user.showNameOnLeaderboard !== false;

    modal.hidden = false;
  }

  function initAuthAndProfileModals() {
    document.querySelectorAll("[data-auth-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        switchAuthTab(tab.getAttribute("data-auth-tab"));
      });
    });

    const showAuthError = (msg) => {
      const errBox = document.getElementById("auth-error-box");
      if (!errBox) return;
      errBox.textContent = msg || "حدث خطأ غير متوقع.";
      errBox.hidden = false;
    };

    const loginForm = document.getElementById("auth-form-login");
    if (loginForm) {
      loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!window.StudentAuth) return;
        const fd = new FormData(loginForm);
        try {
          await window.StudentAuth.signIn({
            email: fd.get("email"),
            password: fd.get("password")
          });
          closeModal("auth-modal");
          loginForm.reset();
          showToast("أهلاً بيك! مهامك اتزامنت تمام", "success");
        } catch (err) {
          showAuthError(err.message);
        }
      });
    }

    const signupForm = document.getElementById("auth-form-signup");
    if (signupForm) {
      signupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!window.StudentAuth) return;
        const fd = new FormData(signupForm);
        const showName = signupForm.querySelector('[name="showNameOnLeaderboard"]')?.checked ?? true;
        try {
          await window.StudentAuth.signUp({
            displayName: fd.get("displayName"),
            academicLevel: fd.get("academicLevel"),
            email: fd.get("email"),
            password: fd.get("password"),
            showNameOnLeaderboard: showName
          });
          closeModal("auth-modal");
          signupForm.reset();
          showToast("حسابك اتعمل والمزامنة شغالة!", "success");
        } catch (err) {
          showAuthError(err.message);
        }
      });
    }

    const handleGoogleAuth = async () => {
      if (!window.StudentAuth) return;
      try {
        await window.StudentAuth.signInWithGoogle();
        closeModal("auth-modal");
        showToast("تم تسجيل الدخول بحساب Google بنجاح", "success");
      } catch (err) {
        showAuthError(err.message);
      }
    };

    document.getElementById("google-signin-btn-login")?.addEventListener("click", handleGoogleAuth);
    document.getElementById("google-signin-btn-signup")?.addEventListener("click", handleGoogleAuth);

    const profileForm = document.getElementById("profile-settings-form");
    if (profileForm) {
      profileForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!window.StudentAuth) return;
        const nameVal = document.getElementById("profile-display-name")?.value || "";
        const levelVal = document.getElementById("profile-academic-level")?.value || "level-2";
        const showNameVal = document.getElementById("profile-privacy-toggle")?.checked ?? true;
        try {
          await window.StudentAuth.updateProfile({
            displayName: nameVal,
            academicLevel: levelVal,
            showNameOnLeaderboard: showNameVal
          });
          closeModal("profile-modal");
          showToast("تم حفظ الحساب والخصوصية", "success");
        } catch (err) {
          showToast(err.message, "info");
        }
      });
    }

    document.getElementById("profile-signout-btn")?.addEventListener("click", async () => {
      if (!window.StudentAuth) return;
      await window.StudentAuth.signOut();
      closeModal("profile-modal");
      showToast("سجّلت خروج — شغالين محلي دلوقتي.", "info");
    });
  }

  function renderLeaderboardView() {
    const container = document.getElementById("leaderboard-widget-container");
    if (!container || !window.StudentAuth) return;

    const currentUser = window.StudentAuth.currentUser;
    const { rankedStudents, minThreshold } = window.StudentAuth.getLeaderboard({
      levelFilter: state.leaderboardLevelFilter
    });

    const myIndex = currentUser
      ? rankedStudents.findIndex((s) => s.uid === currentUser.uid)
      : -1;
    const myRankText =
      myIndex !== -1
        ? `#${myIndex + 1}`
        : currentUser
        ? (currentUser.totalTasks || 0) < minThreshold
          ? `أضف ${minThreshold - (currentUser.totalTasks || 0)} مهام`
          : "خارج الفلتر"
        : "سجّل دخولك";

    const levelPillsHtml = [
      `<button type="button" class="filter-pill ${state.leaderboardLevelFilter === "all" ? "is-active" : ""}" data-lb-level="all"><span>الترتيب العام</span><span class="pill-code">ALL</span></button>`,
      ...getStudentLevels().map(
        (lvl) => `
        <button type="button" class="filter-pill ${state.leaderboardLevelFilter === lvl.id ? "is-active" : ""}" data-lb-level="${escapeHtml(lvl.id)}">
          <span>${escapeHtml(lvl.name)}</span>
          <span class="pill-code">${escapeHtml(lvl.code || "")}</span>
        </button>
      `
      )
    ].join("");

    container.innerHTML = `
      <div class="leaderboard-header-card">
        <div class="leaderboard-header-info">
          <span class="mono-tag">:: COMPETITIVE_RANKING</span>
          <h2>لوحة المتصدرين (Leaderboard)</h2>
          <p>ترتيب الطلاب حسب أعلى <strong>نسبة إنجاز لمهام المذاكرة</strong> مع احترام إعدادات الخصوصية.</p>
        </div>
        <div class="leaderboard-metrics-row">
          <div class="lb-metric-badge">
            <span class="lb-metric-label">ترتيبك الحالي</span>
            <strong class="lb-metric-value mono-num">${escapeHtml(myRankText)}</strong>
          </div>
          <div class="lb-metric-badge">
            <span class="lb-metric-label">المؤهلون للتصنيف</span>
            <strong class="lb-metric-value mono-num">${rankedStudents.length}</strong>
          </div>
          <div class="lb-metric-badge">
            <span class="lb-metric-label">الحد الأدنى للمهام</span>
            <strong class="lb-metric-value mono-num">${minThreshold} مهام</strong>
          </div>
        </div>
      </div>

      <div class="leaderboard-controls-card">
        <div class="pill-group" role="group" aria-label="فلتر المتصدرين بالفرقة">
          ${levelPillsHtml}
        </div>
        <div class="leaderboard-notice-badge">
          ${
            currentUser
              ? `<span>الخصوصية: <strong>${currentUser.showNameOnLeaderboard !== false ? "اسمك باين للكل" : "إنت متخفّي (طالب مجهول)"}</strong></span>
                 <button type="button" class="btn btn-outline btn-sm" id="lb-open-privacy-btn">تعديل الخصوصية</button>`
              : `<span>سجّل دخولك لحفظ مهامك والمنافسة في الترتيب</span>
                 <button type="button" class="btn btn-primary btn-sm" id="lb-open-auth-btn">تسجيل الدخول</button>`
          }
        </div>
      </div>

      <div class="leaderboard-card">
        ${
          rankedStudents.length === 0
            ? `
          <div class="empty-state">
            <div class="empty-state-code">{ leaderboard: [] }</div>
            <h3>مفيش حد ظاهر في الفلتر ده لسه</h3>
            <p>عشان تدخل المتصدرين لازم يكون عندك <strong>${minThreshold} مهام</strong> على الأقل.</p>
          </div>
        `
            : `
          <div class="leaderboard-table-wrap">
            <table class="leaderboard-table">
              <thead>
                <tr>
                  <th>الترتيب</th>
                  <th>الطالب</th>
                  <th>المستوى الدراسي</th>
                  <th>نسبة إنجاز المهام</th>
                  <th>المهام المنجزة</th>
                  <th>دقة الاختبارات</th>
                </tr>
              </thead>
              <tbody>
                ${rankedStudents
                  .map((student, idx) => {
                    const rank = idx + 1;
                    const isCurrent = currentUser && currentUser.uid === student.uid;
                    const isMasked = student.showNameOnLeaderboard === false;
                    const rankClass = rank <= 3 ? `rank-badge--${rank}` : "";
                    const initial = (student.displayName || "ط").trim().charAt(0).toUpperCase();
                    const quizAcc = student.quizStats?.accuracyPercentage || 0;

                    return `
                      <tr class="leaderboard-row ${isCurrent ? "leaderboard-row--current" : ""}">
                        <td>
                          <span class="rank-badge ${rankClass} mono-num">${rank}</span>
                        </td>
                        <td>
                          <div class="lb-student-cell">
                            <div class="lb-student-avatar ${isMasked ? "lb-student-avatar--masked" : ""}" aria-hidden="true">
                              ${isMasked ? "🕶️" : escapeHtml(initial)}
                            </div>
                            <div class="lb-student-meta">
                              <div class="lb-student-name ${isMasked ? "lb-student-name--masked" : ""}">
                                <span>${isMasked ? "طالب مجهول (Anonymous)" : escapeHtml(student.displayName)}</span>
                                ${isCurrent ? '<span class="you-tag">أنت</span>' : ""}
                              </div>
                              <div class="lb-student-sub">
                                ${isMasked ? "متخفّي (خصوصية)" : "حساب طالب نشط"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          ${
                            isMasked
                              ? `<span class="lb-student-sub">مخفي للخصوصية</span>`
                              : `<span class="subject-context-pill">${escapeHtml(getLevelName(student.academicLevel))}</span>`
                          }
                        </td>
                        <td>
                          <div class="lb-progress-wrap">
                            <div class="lb-progress-bar">
                              <div class="lb-progress-fill" style="width: ${student.completionRate || 0}%"></div>
                            </div>
                            <span class="lb-progress-percent mono-num">${student.completionRate || 0}%</span>
                          </div>
                        </td>
                        <td class="mono-num">${student.tasksCompleted || 0} / ${student.totalTasks || 0}</td>
                        <td class="mono-num">${quizAcc}%</td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    `;

    container.querySelectorAll("[data-lb-level]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.leaderboardLevelFilter = btn.getAttribute("data-lb-level");
        renderLeaderboardView();
      });
    });

    document.getElementById("lb-open-privacy-btn")?.addEventListener("click", openProfileModal);
    document.getElementById("lb-open-auth-btn")?.addEventListener("click", () => openAuthModal("login"));
  }

  window.renderLeaderboardView = renderLeaderboardView;

  // ==========================================================================
  // Site Tutorial — First-Visit Overlay
  // ==========================================================================
  const siteTutorial = (function () {
    const STORAGE_KEY = 'abdohany_tutorial_seen_v1';
    const TOTAL_STEPS = 6;

    let currentStep = 1;
    let overlay = null;
    let bodyEl = null;
    let stepIndicator = null;
    let progressFill = null;
    let prevBtn = null;
    let nextBtn = null;
    let skipBtn = null;
    let doneBtn = null;

    const steps = [
      {
        icon: '🏠',
        title: 'مرحباً بك في AbdoHany.Files',
        desc: 'منصتك الدراسية الشاملة لعلوم الحاسب — جامعة طنطا. ستجد هنا مذكرات، ملخصات، بنوك أسئلة، ومواد عملية لكل الفرق والمواد.',
        highlight: { label: 'الرئيسية', code: 'التبويب "الرئيسية" هو نقطة البداية' }
      },
      {
        icon: '📚',
        title: 'استعرض المواد والملفات',
        desc: 'انتقل لتبويب "الملفات" لتصفح جميع المواد مرتبة حسب الفرقة والترم. استخدم الفلاتر والبحث للوصول السريع.',
        highlight: { label: 'الملفات', code: 'فلترة حسب الفرقة، الترم، والقسم' }
      },
      {
        icon: '✅',
        title: 'أنشئ خطتك الدراسية',
        desc: 'أضف الملفات لمهامك من أي صفحة، تابع تقدمك، وتنافس في لوحة المتصدرين. درجتك تحسب بنسبة الإنجاز.',
        highlight: { label: 'مهامي', code: 'زر "+ أضف لمهامي" على كل ملف' }
      },
      {
        icon: '🧠',
        title: 'اختبر معلوماتك بالكويزات',
        desc: 'بنك أسئلة تفاعلي لكل مادة. تدرب، راجع إجاباتك، وحسّن درجاتك. الكويزات محدثة باستمرار.',
        highlight: { label: 'الكويزات', code: 'اختر المادة وابدأ الاختبار' }
      },
      {
        icon: '🎬',
        title: 'فيديوهات وشرحات مسجلة',
        desc: 'مكتبة فيديوهات منظمة حسب المادة. شغّل، سرّع، وأضف للفيديوهات المفضلة لديك.',
        highlight: { label: 'الفيديوهات', code: 'فلترة حسب الكورس' }
      },
      {
        icon: '⚡',
        title: 'بحث فوري ومساعدة ذكية',
        desc: 'اضغط <kbd>Ctrl+K</kbd> في أي وقت لفتح أداة البحث. ابحث في الأسئلة الشائعة، المواد، والملفات. إن كان متاحاً، اسأل الذكاء الاصطناعي عن أي مادة.',
        highlight: { label: 'مساعدة (Ctrl+K)', code: 'زر العدسة في الزاوية السفلى' }
      }
    ];

    function renderStep(stepIndex) {
      if (!bodyEl) return;
      const step = steps[stepIndex - 1];
      if (!step) return;

      bodyEl.innerHTML = `
        <div class="tutorial-step is-active" role="step" aria-label="خطوة ${stepIndex} من ${TOTAL_STEPS}">
          <div class="tutorial-step-icon" aria-hidden="true">${escapeHtml(step.icon)}</div>
          <h3 class="tutorial-step-title">${escapeHtml(step.title)}</h3>
          <p class="tutorial-step-desc">${escapeHtml(step.desc)}</p>
          <div class="tutorial-step-highlight">
            <span class="mono-tag">${escapeHtml(step.highlight.label)}</span>
            <code>${escapeHtml(step.highlight.code)}</code>
          </div>
        </div>
      `;
    }

    function updateUI() {
      if (!overlay || !stepIndicator || !progressFill || !prevBtn || !nextBtn || !skipBtn || !doneBtn) return;

      stepIndicator.textContent = `${currentStep} / ${TOTAL_STEPS}`;
      progressFill.style.width = `${(currentStep / TOTAL_STEPS) * 100}%`;
      progressFill.parentElement.setAttribute('aria-valuenow', currentStep);

      prevBtn.disabled = currentStep === 1;
      nextBtn.hidden = currentStep === TOTAL_STEPS;
      doneBtn.hidden = currentStep !== TOTAL_STEPS;
      skipBtn.hidden = currentStep === TOTAL_STEPS;

      renderStep(currentStep);
    }

    function next() {
      if (currentStep < TOTAL_STEPS) {
        currentStep++;
        updateUI();
      }
    }

    function prev() {
      if (currentStep > 1) {
        currentStep--;
        updateUI();
      }
    }

    function skip() {
      close();
    }

    function done() {
      close();
    }

    function close() {
      if (overlay) {
        overlay.hidden = true;
        document.body.style.overflow = '';
      }
      localStorage.setItem(STORAGE_KEY, 'true');

      // Show replay button when tutorial is completed
      const replayBtns = document.querySelectorAll('#replay-tutorial-btn');
      replayBtns.forEach(b => b.style.display = 'inline-block');
    }

    function show() {
      if (!overlay) {
        overlay = document.getElementById('tutorial-overlay');
        bodyEl = document.getElementById('tutorial-body');
        stepIndicator = document.getElementById('tutorial-step-indicator');
        progressFill = document.getElementById('tutorial-progress-fill');
        prevBtn = document.getElementById('tutorial-prev-btn');
        nextBtn = document.getElementById('tutorial-next-btn');
        skipBtn = document.getElementById('tutorial-skip-btn');
        doneBtn = document.getElementById('tutorial-done-btn');
      }

      if (!overlay) return;

      currentStep = 1;
      overlay.hidden = false;
      document.body.style.overflow = 'hidden';
      updateUI();
    }

    function init() {
      // Cache elements
      overlay = document.getElementById('tutorial-overlay');
      bodyEl = document.getElementById('tutorial-body');
      stepIndicator = document.getElementById('tutorial-step-indicator');
      progressFill = document.getElementById('tutorial-progress-fill');
      prevBtn = document.getElementById('tutorial-prev-btn');
      nextBtn = document.getElementById('tutorial-next-btn');
      skipBtn = document.getElementById('tutorial-skip-btn');
      doneBtn = document.getElementById('tutorial-done-btn');

      if (!overlay) return;

      // Bind tutorial navigation events
      nextBtn?.addEventListener('click', next);
      prevBtn?.addEventListener('click', prev);
      skipBtn?.addEventListener('click', skip);
      doneBtn?.addEventListener('click', done);

      // Bind replay button for all users
      // Handle replay button: there may be multiple elements with this ID;
      // we'll manage visibility for all of them below
      const replayBtn = document.getElementById('replay-tutorial-btn');
      if (replayBtn) {
        replayBtn.style.display = 'none';
        replayBtn.addEventListener('click', () => {
          localStorage.removeItem(STORAGE_KEY);
          siteTutorial.show();
        });
      }

      // Check if already seen — if yes, ensure replay button is visible
      // and skip showing the tutorial overlay
      if (localStorage.getItem(STORAGE_KEY)) {
        // Make replay button visible for returning users
        const btns = document.querySelectorAll('#replay-tutorial-btn');
        btns.forEach(b => b.style.display = 'inline-block');
        return;
      }

      // First-time user: show tutorial after a brief delay
      setTimeout(siteTutorial.show, 500);
    }

    // Expose replay for external use
    return { init, show, next, prev, skip, done, replay: show };
  })();

  // ==========================================================================
  // Compact Helper Widget — Search + AI Fallback
  // ==========================================================================
  const helperWidget = (function () {
    let panel = null;
    let trigger = null;
    let searchInput = null;
    let resultsEl = null;
    let tabs = null;
    let closeBtn = null;
    let aiBtn = null;
    let footer = null;
    let currentTab = 'all';
    let highlightedIndex = -1;
    let searchResults = [];
    let isOpen = false;

    const MAX_RESULTS = 8;
    const DEBOUNCE_MS = 120;
    let debounceTimer = null;

    function getSearchableData() {
      const data = window.ACADEMIC_DATA;
      if (!data) return { subjects: [], faqItems: [] };
      return {
        subjects: data.subjects || [],
        faqItems: data.faqItems || []
      };
    }

    function searchSubjects(query) {
      const { subjects } = getSearchableData();
      const q = query.toLowerCase().trim();
      if (!q) return [];

      const results = [];
      for (const subj of subjects) {
        // Match subject name, code, description, instructor
        const haystack = [
          subj.name,
          subj.code,
          subj.description,
          subj.instructor,
          subj.accent
        ].filter(Boolean).join(' ').toLowerCase();

        if (haystack.includes(q)) {
          results.push({
            type: 'subject',
            id: subj.id,
            title: subj.name,
            subtitle: `${subj.code} · ${subj.instructor}`,
            description: subj.description,
            levelId: subj.levelId,
            termId: subj.termId,
            accent: subj.accent,
            sections: subj.sections || []
          });
        }

        // Also search inside sections/items
        for (const section of (subj.sections || [])) {
          for (const item of (section.items || [])) {
            const itemHaystack = [
              item.title,
              item.description,
              ...(item.tags || [])
            ].filter(Boolean).join(' ').toLowerCase();

            if (itemHaystack.includes(q)) {
              results.push({
                type: 'file',
                id: item.id,
                title: item.title,
                subtitle: `${subj.name} › ${section.title}`,
                description: item.description,
                itemType: item.itemType,
                pages: item.pages,
                fileSize: item.fileSize,
                downloadUrl: item.downloadUrl,
                previewUrl: item.previewUrl,
                tags: item.tags,
                badge: item.badge,
                subjectAccent: subj.accent
              });
            }
          }
        }
      }
      return results;
    }

    function searchFaq(query) {
      const { faqItems } = getSearchableData();
      const q = query.toLowerCase().trim();
      if (!q) return [];

      return faqItems
        .filter(item => {
          const haystack = `${item.q} ${item.a}`.toLowerCase();
          return haystack.includes(q);
        })
        .map(item => ({
          type: 'faq',
          id: item.id,
          title: item.q,
          subtitle: 'سؤال شائع',
          description: item.a
        }));
    }

    function searchAll(query) {
      const q = query.toLowerCase().trim();
      if (!q) return [];

      const subjects = searchSubjects(q);
      const faqs = searchFaq(q);

      // Combine and deduplicate by id
      const combined = [...faqs, ...subjects];
      const seen = new Set();
      return combined.filter(item => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      }).slice(0, MAX_RESULTS);
    }

    function performSearch(query) {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        let results = [];
        switch (currentTab) {
          case 'faq':
            results = searchFaq(query);
            break;
          case 'files':
            results = searchSubjects(query);
            break;
          case 'all':
          default:
            results = searchAll(query);
            break;
        }
        searchResults = results;
        highlightedIndex = -1;
        renderResults();
      }, DEBOUNCE_MS);
    }

    function renderResultItem(item, index) {
      const isHighlighted = index === highlightedIndex;
      const accent = item.accent || item.subjectAccent || 'var(--primary)';
      const typeIcons = {
        faq: '❓',
        subject: '📚',
        file: '📄'
      };

      let metaHtml = '';
      if (item.type === 'file') {
        const parts = [];
        if (item.itemType) parts.push(`<span class="mono-tag" style="background:${accent}22;color:${accent};">${escapeHtml(item.itemType)}</span>`);
        if (item.pages) parts.push(`<span class="mono-tag">${escapeHtml(item.pages)} صفحة</span>`);
        if (item.fileSize) parts.push(`<span class="mono-tag">${escapeHtml(item.fileSize)}</span>`);
        if (item.badge) parts.push(`<span class="mono-tag" style="background:var(--accent-soft);color:var(--accent);">${escapeHtml(item.badge)}</span>`);
        metaHtml = parts.join(' ');
      } else if (item.type === 'subject') {
        const parts = [];
        if (item.levelId) parts.push(`<span class="mono-tag">${escapeHtml(item.levelId.replace('level-', 'الفرقة '))}</span>`);
        if (item.termId) parts.push(`<span class="mono-tag">${escapeHtml(item.termId.replace('term-', 'الترم '))}</span>`);
        if (item.sections?.length) parts.push(`<span class="mono-tag">${item.sections.length} قسم</span>`);
        metaHtml = parts.join(' ');
      }

      return `
        <button type="button" class="helper-result-item ${isHighlighted ? 'is-highlighted' : ''}" data-result-index="${index}" role="option" aria-selected="${isHighlighted}" style="--item-accent: ${accent};">
          <span class="helper-result-icon" aria-hidden="true">${escapeHtml(typeIcons[item.type] || '📄')}</span>
          <div class="helper-result-content">
            <div class="helper-result-title">${escapeHtml(item.title)}</div>
            <div class="helper-result-subtitle">${escapeHtml(item.subtitle)}</div>
            ${item.description ? `<div class="helper-result-desc">${escapeHtml(item.description)}</div>` : ''}
            <div class="helper-result-meta">${metaHtml}</div>
          </div>
        </button>
      `;
    }

    function renderResults() {
      if (!resultsEl) return;

      if (searchResults.length === 0) {
        resultsEl.innerHTML = `
          <div class="helper-empty" hidden="">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <p>لا توجد نتائج مطابقة لـ "${escapeHtml(searchInput?.value || '')}"</p>
          </div>
        `;
        return;
      }

      resultsEl.innerHTML = searchResults.map((item, i) => renderResultItem(item, i)).join('');

      // Bind click events
      resultsEl.querySelectorAll('.helper-result-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-result-index'), 10);
          selectResult(idx);
        });
      });
    }

    function selectResult(index) {
      const item = searchResults[index];
      if (!item) return;

      // Handle selection based on type
      if (item.type === 'faq') {
        showToast(`سؤال: ${item.title}`, 'info');
      } else if (item.type === 'subject') {
        // Switch to files view and filter to this subject
        window.switchView?.('levels');
        // Could add more specific navigation here
        showToast(`جاري فتح مادة: ${item.title}`, 'info');
      } else if (item.type === 'file') {
        // Open preview modal
        if (window.openPreviewModal) {
          window.openPreviewModal({
            title: item.title,
            description: item.description,
            url: item.downloadUrl || item.previewUrl,
            itemType: item.itemType,
            pages: item.pages,
            fileSize: item.fileSize
          });
        }
      }
      close();
    }

    function highlightIndex(index) {
      const maxIndex = searchResults.length - 1;
      if (maxIndex < 0) return;
      highlightedIndex = Math.max(0, Math.min(index, maxIndex));
      renderResults();
      // Scroll into view
      const highlighted = resultsEl?.querySelector('.helper-result-item.is-highlighted');
      highlighted?.scrollIntoView({ block: 'nearest' });
    }

    function handleKeydown(e) {
      if (!isOpen) return;

      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          close();
          break;
        case 'ArrowDown':
          e.preventDefault();
          highlightIndex(highlightedIndex + 1);
          break;
        case 'ArrowUp':
          e.preventDefault();
          highlightIndex(highlightedIndex - 1);
          break;
        case 'Enter':
          e.preventDefault();
          if (highlightedIndex >= 0) {
            selectResult(highlightedIndex);
          }
          break;
        case 'Tab':
          // Let browser handle tab navigation between tabs and input
          break;
      }
    }

    function open() {
      if (isOpen) return;
      isOpen = true;
      panel?.removeAttribute('hidden');
      trigger?.setAttribute('aria-expanded', 'true');
      searchInput?.focus();
      searchInput?.select();
      document.addEventListener('keydown', handleKeydown);
      // Re-check AI availability
      updateAIButton();
    }

    function close() {
      if (!isOpen) return;
      isOpen = false;
      panel?.setAttribute('hidden', '');
      trigger?.setAttribute('aria-expanded', 'false');
      if (searchInput) searchInput.value = '';
      searchResults = [];
      highlightedIndex = -1;
      renderResults();
      document.removeEventListener('keydown', handleKeydown);
    }

    function toggle() {
      if (isOpen) close(); else open();
    }

    function setTab(tabName) {
      currentTab = tabName;
      tabs?.forEach(btn => {
        const isActive = btn.getAttribute('data-helper-tab') === tabName;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', isActive);
      });
      performSearch(searchInput?.value || '');
    }

    function updateAIButton() {
      if (!aiBtn) return;
      const hasEndpoint = typeof window.AI_ENDPOINT === 'string' && window.AI_ENDPOINT.length > 0;
      aiBtn.disabled = !hasEndpoint;
      aiBtn.setAttribute('aria-disabled', !hasEndpoint);
      aiBtn.textContent = hasEndpoint ? 'اسأل الذكاء الاصطناعي' : 'غير متاح';
      aiBtn.classList.toggle('btn-ghost', !hasEndpoint);
      aiBtn.classList.toggle('btn-primary', hasEndpoint);
      if (footer) footer.hidden = false;
    }

    function handleAIClick() {
      if (!window.AI_ENDPOINT) return;
      const query = searchInput?.value?.trim();
      if (!query) return showToast('اكتب سؤالك أولاً', 'info');

      // Call AI endpoint
      fetch(window.AI_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, context: 'AbdoHany.Files academic assistant' })
      })
        .then(r => r.json())
        .then(data => {
          const answer = data?.answer || data?.response || data?.text || 'لا توجد إجابة';
          showToast(answer, 'info');
        })
        .catch(() => showToast('فشل الاتصال بالذكاء الاصطناعي', 'error'));
    }

    function init() {
      panel = document.getElementById('helper-widget-panel');
      trigger = document.getElementById('helper-widget-trigger');
      searchInput = document.getElementById('helper-search-input');
      resultsEl = document.getElementById('helper-results');
      tabs = document.querySelectorAll('.helper-tab');
      closeBtn = document.getElementById('helper-widget-close-btn');
      aiBtn = document.getElementById('helper-ai-btn');
      footer = document.getElementById('helper-widget-footer');

      if (!panel || !trigger || !searchInput || !resultsEl) return;

      // Trigger click
      trigger?.addEventListener('click', toggle);

      // Close button
      closeBtn?.addEventListener('click', close);

      // Search input
      searchInput?.addEventListener('input', (e) => {
        performSearch(e.target.value);
      });

      // Tabs
      tabs?.forEach(btn => {
        btn.addEventListener('click', () => {
          setTab(btn.getAttribute('data-helper-tab'));
        });
      });

      // AI button
      aiBtn?.addEventListener('click', handleAIClick);

      // Global Ctrl+K shortcut
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
          e.preventDefault();
          toggle();
        }
      });

      // Click outside to close
      document.addEventListener('click', (e) => {
        if (isOpen && !e.target.closest('#helper-widget')) {
          close();
        }
      });

      // Initial AI button state
      updateAIButton();
    }

    return { init, open, close, toggle };
  })();

  // ==========================================================================
  // Bootstrap Application
  // ==========================================================================
  async function init() {
    // Load all data from Supabase before initializing
    const [academicData, vidData, quizData, revData] = await Promise.all([
      loadActiveData(),
      loadVideosData(),
      loadQuizzesData(),
      loadReviewsData()
    ]);

    appData = academicData;
    videosData = vidData;
    quizzesData = quizData;
    reviewsData = revData;

    // Save videos to localStorage for caching
    if (vidData && vidData.length > 0) {
      try {
        localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(vidData));
      } catch (e) { /* ignore */ }
    }

    // Save quizzes to localStorage for caching (must be { quizzes: [...] } format)
    if (quizData && quizData.quizzes && quizData.quizzes.length > 0) {
      try {
        localStorage.setItem(CUSTOM_QUIZZES_KEY, JSON.stringify(quizData));
      } catch (e) { /* ignore */ }
    }

    // Save reviews to localStorage for caching (must be { reviews: [...] } format)
    if (revData && revData.length > 0) {
      try {
        localStorage.setItem(REVIEWS_KEY, JSON.stringify({ reviews: revData }));
      } catch (e) { /* ignore */ }
    }

    // Save academic data to localStorage for admin panel access
    if (academicData && academicData.subjects && academicData.levels) {
      try {
        localStorage.setItem(CUSTOM_DATA_STORAGE_KEY, JSON.stringify(academicData));
      } catch (e) { /* ignore */ }
    }

    // Initialize bookmarks
    bookmarks = loadBookmarks();

    // Now initialize state with loaded data
    state = initializeState();

    initTheme();
    renderStudyTips();
    updateBookmarkBadges();

    // Atomic total_visits counter (localStorage-based, no live/online component)
    try {
      const visits = parseInt(localStorage.getItem(TOTAL_VISITS_KEY) || "0", 10);
      localStorage.setItem(TOTAL_VISITS_KEY, String(visits + 1));
    } catch (e) {
      // ignore
    }

    // Initialize sound effects module
    window.SoundFX?.init();

    // Initialize tutorial and helper widget
    siteTutorial?.init();
    helperWidget?.init();

    if (window.StudyTodo) {
      window.StudyTodo.init({
        mainContainer: document.getElementById("todo-widget-container"),
        drawerContainer: document.getElementById("todo-drawer-container"),
        onNotify: showToast
      });

      window.StudyTodo.subscribe((stats) => {
        const navBadge = document.getElementById("nav-todo-badge");
        const fabBadge = document.getElementById("fab-todo-count");
        const heroCompleted = document.getElementById("stat-completed-tasks");
        const heroRatio = document.getElementById("stat-tasks-ratio");

        if (navBadge) navBadge.textContent = stats.active;
        if (fabBadge) fabBadge.textContent = stats.active;
        if (heroCompleted) heroCompleted.textContent = stats.completed;
        if (heroRatio) heroRatio.textContent = `من أصل ${stats.total} مهمة`;
      });
    }

    if (window.QuizEngine) {
      window.QuizEngine.init({
        container: document.getElementById("quizzes-widget-container"),
        academicData: appData,
        quizzesData: quizzesData,
        onNotify: showToast
      });
    }

    // Top 5-Tab Navigation
    document.querySelectorAll("[data-view-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchView(btn.getAttribute("data-view-tab"));
      });
    });

    document.getElementById("brand-home-link")?.addEventListener("click", (e) => {
      e.preventDefault();
      switchView("home");
    });

    document.getElementById("hero-browse-btn")?.addEventListener("click", () => {
      switchView("levels");
    });

    // Notification bell button
    document.getElementById("notification-bell-btn")?.addEventListener("click", toggleNotificationsDropdown);
    document.getElementById("mark-all-read-btn")?.addEventListener("click", markAllNotificationsAsRead);
    document.getElementById("clear-notifications-btn")?.addEventListener("click", clearAllNotifications);

    document.getElementById("home-open-levels-btn")?.addEventListener("click", () => {
      switchView("levels");
    });

    // More sub-tabs
    document.querySelectorAll("[data-more-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeMoreTab = btn.getAttribute("data-more-tab");
        renderMoreView();
      });
    });

    // Quick Drawer Controls
    document.getElementById("open-todo-drawer-btn")?.addEventListener("click", openDrawer);
    document.getElementById("fab-todo-btn")?.addEventListener("click", openDrawer);
    document.getElementById("close-todo-drawer-btn")?.addEventListener("click", closeDrawer);
    document.getElementById("todo-drawer-backdrop")?.addEventListener("click", closeDrawer);

    // Study Tip Rotation
    document.getElementById("next-tip-btn")?.addEventListener("click", () => {
      state.tipIndex += 1;
      renderStudyTips();
    });

    // Filters & Search inside 📚 الملفات
    const searchInput = document.getElementById("global-search-input");
    const subjectSelect = document.getElementById("subject-filter-select");
    const sectionSelect = document.getElementById("section-filter-select");
    const searchAllToggle = document.getElementById("search-all-levels-toggle");
    const resetBtn = document.getElementById("reset-filters-btn");

    searchInput?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderFilesCategory();
    });

    subjectSelect?.addEventListener("change", (e) => {
      state.subjectFilter = e.target.value;
      renderFilesCategory();
    });

    sectionSelect?.addEventListener("change", (e) => {
      state.sectionFilter = e.target.value;
      renderFilesCategory();
    });

    searchAllToggle?.addEventListener("change", (e) => {
      state.searchAllLevels = e.target.checked;
      populateSubjectFilter();
      renderFilesCategory();
    });

    resetBtn?.addEventListener("click", () => {
      state.searchQuery = "";
      state.subjectFilter = "all";
      state.sectionFilter = "all";
      state.searchAllLevels = false;
      if (searchInput) searchInput.value = "";
      if (sectionSelect) sectionSelect.value = "all";
      if (searchAllToggle) searchAllToggle.checked = false;
      populateSubjectFilter();
      renderFilesCategory();
    });

    // Modal closing handlers
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModal(btn.getAttribute("data-close-modal"));
      });
    });

    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });

    // Keyboard shortcuts: '/' focuses search in Levels->Files, 'Escape' closes drawer/modals
    document.addEventListener("keydown", (e) => {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        state.activeCategoryPage = "files";
        switchView("levels");
        searchInput?.focus();
      } else if (e.key === "Escape") {
        closeDrawer();
        closeModal("preview-modal");
        closeModal("auth-modal");
        closeModal("profile-modal");
      }
    });

    initPreviewModalEvents();
    initAuthAndProfileModals();

    // Initialize sound effects module
    if (window.SoundFX) {
      window.SoundFX.init();
    }

    if (window.StudentAuth) {
      window.StudentAuth.init();
      window.StudentAuth.onAuthStateChanged(() => {
        renderHeaderUserWidget();
        if (window.StudyTodo) {
          window.StudyTodo.renderAll();
        }
        if (state.activeView === "leaderboard") {
          renderLeaderboardView();
        }
      });
    } else {
      renderHeaderUserWidget();
    }

    // Videos Filter & Search
    document.getElementById("videos-course-filter")?.addEventListener("change", (e) => {
      const container = document.getElementById("videos-list");
      renderVideosSection(container, e.target.value);
    });

    // Initial render - set the initial view based on state
    switchView(state.activeView);
    renderHomeShortcuts();
    renderNotifications();
    syncTodoSubjects();
  }

  document.addEventListener("DOMContentLoaded", () => {
    init().catch(console.error);
  });

  // Expose state and data for other modules
  // Use getter to ensure data is loaded

  // Expose appData globally
  Object.defineProperty(window, 'appData', {
    get: () => appData,
    set: (v) => {},
    configurable: true
  });

  // Expose quizzesData globally (for QuizEngine)
  Object.defineProperty(window, 'quizzesData', {
    get: () => quizzesData,
    set: (v) => { quizzesData = v; },
    configurable: true
  });

  // Expose reviewsData globally
  Object.defineProperty(window, 'reviewsData', {
    get: () => reviewsData,
    set: (v) => { reviewsData = v; },
    configurable: true
  });

  // Expose state via Proxy for two-way binding
  window.appState = new Proxy({}, {
    get(target, prop) {
      if (state && prop in state) return state[prop];
      return undefined;
    },
    set(target, prop, value) {
      if (state) state[prop] = value;
      return true;
    }
  });
})();
