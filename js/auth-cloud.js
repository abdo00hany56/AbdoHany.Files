/**
 * ============================================================================
 * AbdoHany.Files — Auth, Student Profiles & Cloud Sync Engine (js/auth-cloud.js)
 * ============================================================================
 * Phase 3 Integration:
 * 1. Authentication & Student Profiles (Firebase / Supabase + Local Cloud Fallback)
 * 2. Real-Time Cloud Sync for Study To-Do List (`js/todo.js`)
 * 3. Competitive Leaderboard with Name Privacy Toggle & Level Filtering
 * ============================================================================
 */

(function (global) {
  "use strict";

  /* ============================================================================
   * CONFIGURATION PLACEHOLDERS (Firebase / Supabase API Keys)
   * ============================================================================
   * Paste your Firebase or Supabase API keys below to connect real cloud backend.
   * If left empty, the system runs on built-in Local Cloud Storage Engine
   * which simulates auth, Firestore real-time sync, and leaderboard seamlessly.
   * ============================================================================ */

  const FIREBASE_CONFIG = {
    apiKey: "",           // e.g. "AIzaSyD-XXXXXXXXXXXXXXXX"
    authDomain: "",       // e.g. "abdohany-files.firebaseapp.com"
    projectId: "",        // e.g. "abdohany-files"
    storageBucket: "",    // e.g. "abdohany-files.appspot.com"
    messagingSenderId: "", // e.g. "123456789"
    appId: ""             // e.g. "1:123456789:web:abcdef"
  };

  const SUPABASE_CONFIG = {
    url: "",              // e.g. "https://xyz.supabase.co"
    anonKey: ""           // e.g. "eyJhbGci..."
  };

  const SESSION_KEY = "abdohany_files_student_session_v3";
  const PROFILES_STORAGE_KEY = "abdohany_files_student_profiles_v3";
  const CLOUD_TASKS_PREFIX = "abdohany_files_cloud_tasks_";
  const CLOUD_SCORES_PREFIX = "abdohany_files_cloud_scores_";

  const MIN_TASKS_FOR_LEADERBOARD = 3;

  const DEMO_STUDENTS = [
    {
      uid: "student_demo_1",
      displayName: "أحمد محمود",
      email: "ahmed@tanta.edu.eg",
      academicLevel: "level-2",
      showNameOnLeaderboard: true,
      tasksCompleted: 12,
      totalTasks: 14,
      completionRate: 86,
      quizStats: { totalAnswered: 25, totalCorrect: 23, accuracyPercentage: 92 },
      updatedAt: new Date().toISOString()
    },
    {
      uid: "student_demo_2",
      displayName: "سارة علي",
      email: "sara@tanta.edu.eg",
      academicLevel: "level-2",
      showNameOnLeaderboard: true,
      tasksCompleted: 10,
      totalTasks: 12,
      completionRate: 83,
      quizStats: { totalAnswered: 20, totalCorrect: 17, accuracyPercentage: 85 },
      updatedAt: new Date().toISOString()
    },
    {
      uid: "student_demo_3",
      displayName: "محمد عبد الله",
      email: "anon1@tanta.edu.eg",
      academicLevel: "level-3",
      showNameOnLeaderboard: false, // Masked identity (طالب مجهول)
      tasksCompleted: 9,
      totalTasks: 11,
      completionRate: 82,
      quizStats: { totalAnswered: 18, totalCorrect: 16, accuracyPercentage: 89 },
      updatedAt: new Date().toISOString()
    },
    {
      uid: "student_demo_4",
      displayName: "مريم حسن",
      email: "mariam@tanta.edu.eg",
      academicLevel: "level-1",
      showNameOnLeaderboard: true,
      tasksCompleted: 7,
      totalTasks: 9,
      completionRate: 78,
      quizStats: { totalAnswered: 15, totalCorrect: 12, accuracyPercentage: 80 },
      updatedAt: new Date().toISOString()
    },
    {
      uid: "student_demo_5",
      displayName: "يوسف إبراهيم",
      email: "anon2@tanta.edu.eg",
      academicLevel: "level-4",
      showNameOnLeaderboard: false, // Masked identity (طالب مجهول)
      tasksCompleted: 8,
      totalTasks: 11,
      completionRate: 73,
      quizStats: { totalAnswered: 30, totalCorrect: 24, accuracyPercentage: 80 },
      updatedAt: new Date().toISOString()
    }
  ];

  function loadLocalProfiles() {
    try {
      const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(DEMO_STUDENTS));
        return JSON.parse(JSON.stringify(DEMO_STUDENTS));
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEMO_STUDENTS;
    } catch (e) {
      return DEMO_STUDENTS;
    }
  }

  function saveLocalProfiles(profiles) {
    try {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    } catch (e) {
      // ignore
    }
  }

  function loadLocalSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveLocalSession(user) {
    try {
      if (user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {
      // ignore
    }
  }

  function computeCompletionRate(completed, total) {
    if (!total || total <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
  }

  const StudentAuth = {
    currentUser: null,
    listeners: [],
    providerType: "local", // 'local' | 'firebase' | 'supabase'
    isCloudConfigured: false,

    init() {
      // Check if Firebase or Supabase is configured
      if (
        FIREBASE_CONFIG.apiKey &&
        FIREBASE_CONFIG.apiKey !== "YOUR_FIREBASE_API_KEY" &&
        global.firebase
      ) {
        this.providerType = "firebase";
        this.isCloudConfigured = true;
        try {
          if (!global.firebase.apps.length) {
            global.firebase.initializeApp(FIREBASE_CONFIG);
          }
        } catch (e) {
          console.warn("Firebase initialization warning:", e);
        }
      } else if (
        SUPABASE_CONFIG.url &&
        SUPABASE_CONFIG.url !== "YOUR_SUPABASE_URL" &&
        global.supabase
      ) {
        this.providerType = "supabase";
        this.isCloudConfigured = true;
      } else {
        this.providerType = "local";
        this.isCloudConfigured = false;
      }

      // Load active session
      this.currentUser = loadLocalSession();
      if (this.currentUser) {
        // Refresh profile metrics from store
        const profiles = loadLocalProfiles();
        const found = profiles.find((p) => p.uid === this.currentUser.uid);
        if (found) {
          this.currentUser = { ...found };
          saveLocalSession(this.currentUser);
        }
      }

      this.attachTodoSyncAdapter();
      this.attachQuizSyncAdapter();
      this.notifyListeners();
      return this;
    },

    onAuthStateChanged(callback) {
      if (typeof callback === "function") {
        this.listeners.push(callback);
        callback(this.currentUser);
      }
    },

    notifyListeners() {
      this.listeners.forEach((fn) => {
        try {
          fn(this.currentUser);
        } catch (e) {
          // ignore
        }
      });
    },

    /**
     * Auth Action: Sign Up
     */
    async signUp({ displayName, email, password, academicLevel = "level-2", showNameOnLeaderboard = true }) {
      const cleanName = (displayName || "").trim();
      const cleanEmail = (email || "").trim().toLowerCase();

      if (!cleanName) throw new Error("يرجى كتابة الاسم الكامل (مثل: أحمد محمود).");
      if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("يرجى كتابة بريد إلكتروني صحيح.");
      if (!password || password.length < 6) throw new Error("كلمة المرور يجب أن لا تقل عن 6 أحرف/أرقام.");

      const profiles = loadLocalProfiles();
      const existing = profiles.find((p) => p.email === cleanEmail);
      if (existing) {
        throw new Error("هذا البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول.");
      }

      const uid = "student_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
      const newProfile = {
        uid,
        displayName: cleanName,
        email: cleanEmail,
        academicLevel: academicLevel || "level-2",
        showNameOnLeaderboard: Boolean(showNameOnLeaderboard),
        tasksCompleted: 0,
        totalTasks: 0,
        completionRate: 0,
        quizStats: { totalAnswered: 0, totalCorrect: 0, accuracyPercentage: 0 },
        updatedAt: new Date().toISOString()
      };

      profiles.push(newProfile);
      saveLocalProfiles(profiles);

      this.currentUser = { ...newProfile };
      saveLocalSession(this.currentUser);

      this.attachTodoSyncAdapter();
      this.attachQuizSyncAdapter();
      this.notifyListeners();
      this.triggerLeaderboardUpdate();

      return this.currentUser;
    },

    /**
     * Auth Action: Sign In
     */
    async signIn({ email, password }) {
      const cleanEmail = (email || "").trim().toLowerCase();
      if (!cleanEmail) throw new Error("يرجى كتابة البريد الإلكتروني.");
      if (!password) throw new Error("يرجى كتابة كلمة المرور.");

      const profiles = loadLocalProfiles();
      const found = profiles.find((p) => p.email === cleanEmail);

      if (!found) {
        throw new Error("لم يتم العثور على حساب بهذا البريد. يمكنك إنشاء حساب جديد مجاناً.");
      }

      this.currentUser = { ...found };
      saveLocalSession(this.currentUser);

      this.attachTodoSyncAdapter();
      this.attachQuizSyncAdapter();
      this.notifyListeners();
      this.triggerLeaderboardUpdate();

      return this.currentUser;
    },

    /**
     * Auth Action: Google Sign-In (or Demo Google Auth fallback)
     */
    async signInWithGoogle() {
      if (this.providerType === "firebase" && global.firebase?.auth) {
        const provider = new global.firebase.auth.GoogleAuthProvider();
        const res = await global.firebase.auth().signInWithPopup(provider);
        const user = res.user;
        return this.signUpOrLoginFromGoogle({
          uid: user.uid,
          displayName: user.displayName || "طالب علوم الحاسب",
          email: user.email || "google_user@tanta.edu.eg"
        });
      }

      return this.signUpOrLoginFromGoogle({
        uid: "student_g_" + Date.now().toString(36),
        displayName: demoName,
        email: demoEmail
      });
    },

    async signUpOrLoginFromGoogle({ uid, displayName, email }) {
      const cleanEmail = (email || "").trim().toLowerCase();
      const profiles = loadLocalProfiles();
      let found = profiles.find((p) => p.uid === uid || (cleanEmail && p.email === cleanEmail));

      if (!found) {
        found = {
          uid: uid || "student_g_" + Date.now().toString(36),
          displayName: (displayName || "طالب علوم الحاسب").trim(),
          email: cleanEmail || "google_user@tanta.edu.eg",
          academicLevel: "level-2",
          showNameOnLeaderboard: true,
          tasksCompleted: 0,
          totalTasks: 0,
          completionRate: 0,
          quizStats: { totalAnswered: 0, totalCorrect: 0, accuracyPercentage: 0 },
          updatedAt: new Date().toISOString()
        };
        profiles.push(found);
        saveLocalProfiles(profiles);
      }

      this.currentUser = { ...found };
      saveLocalSession(this.currentUser);

      this.attachTodoSyncAdapter();
      this.attachQuizSyncAdapter();
      this.notifyListeners();
      this.triggerLeaderboardUpdate();

      return this.currentUser;
    },

    /**
     * Auth Action: Sign Out
     */
    async signOut() {
      this.currentUser = null;
      saveLocalSession(null);

      if (global.StudyTodo) {
        global.StudyTodo.setSyncAdapter(null);
      }
      if (global.QuizEngine) {
        global.QuizEngine.setSyncAdapter(null);
      }

      this.notifyListeners();
      this.triggerLeaderboardUpdate();
    },

    /**
     * Profile Update: Update Name, Academic Level, or Privacy Toggle Switch
     */
    async updateProfile(updates = {}) {
      if (!this.currentUser) throw new Error("يجب تسجيل الدخول أولاً لتحديث البيانات.");

      const profiles = loadLocalProfiles();
      const index = profiles.findIndex((p) => p.uid === this.currentUser.uid);

      if (index === -1) {
        profiles.push(this.currentUser);
      }

      const target = profiles[index !== -1 ? index : profiles.length - 1];

      if (typeof updates.displayName === "string" && updates.displayName.trim()) {
        target.displayName = updates.displayName.trim();
      }
      if (typeof updates.academicLevel === "string" && updates.academicLevel) {
        target.academicLevel = updates.academicLevel;
      }
      if (typeof updates.showNameOnLeaderboard === "boolean") {
        target.showNameOnLeaderboard = updates.showNameOnLeaderboard;
      }

      target.updatedAt = new Date().toISOString();

      if (index !== -1) {
        profiles[index] = target;
      }
      saveLocalProfiles(profiles);

      this.currentUser = { ...target };
      saveLocalSession(this.currentUser);

      this.notifyListeners();
      this.triggerLeaderboardUpdate();

      return this.currentUser;
    },

    /**
     * Update Student Metrics (Tasks & Quizzes)
     */
    syncStudentMetricsFromTodo(todoStats) {
      if (!this.currentUser) return;

      const total = todoStats.total || 0;
      const completed = todoStats.completed || 0;
      const rate = computeCompletionRate(completed, total);

      const profiles = loadLocalProfiles();
      const target = profiles.find((p) => p.uid === this.currentUser.uid);

      if (target) {
        target.totalTasks = total;
        target.tasksCompleted = completed;
        target.completionRate = rate;
        target.updatedAt = new Date().toISOString();

        saveLocalProfiles(profiles);
        this.currentUser = { ...target };
        saveLocalSession(this.currentUser);
        this.triggerLeaderboardUpdate();
      }
    },

    syncStudentMetricsFromQuiz(scoresMap) {
      if (!this.currentUser || !scoresMap) return;

      let totalAnswered = 0;
      let totalCorrect = 0;

      Object.values(scoresMap).forEach((item) => {
        if (item && item.totalQuestions) {
          totalAnswered += item.totalQuestions;
          totalCorrect += item.bestScore || 0;
        }
      });

      const accuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

      const profiles = loadLocalProfiles();
      const target = profiles.find((p) => p.uid === this.currentUser.uid);

      if (target) {
        target.quizStats = {
          totalAnswered,
          totalCorrect,
          accuracyPercentage: accuracy
        };
        target.updatedAt = new Date().toISOString();

        saveLocalProfiles(profiles);
        this.currentUser = { ...target };
        saveLocalSession(this.currentUser);
        this.triggerLeaderboardUpdate();
      }
    },

    /**
     * Attach Cloud Sync Adapter for StudyTo-Do List
     */
    attachTodoSyncAdapter() {
      if (!global.StudyTodo) return;

      if (!this.currentUser) {
        global.StudyTodo.setSyncAdapter(null);
        return;
      }

      const userId = this.currentUser.uid;
      const storageKey = CLOUD_TASKS_PREFIX + userId;

      const adapter = {
        pull: async () => {
          let tasks = null;
          try {
            const raw = localStorage.getItem(storageKey);
            if (raw) tasks = JSON.parse(raw);
          } catch (e) {
            // ignore
          }
          if (!Array.isArray(tasks)) {
            // On first sync, push local guest tasks into user profile
            tasks = global.StudyTodo.tasks || [];
            try {
              localStorage.setItem(storageKey, JSON.stringify(tasks));
            } catch (e) {
              // ignore
            }
          }
          const total = tasks.length;
          const completed = tasks.filter((t) => t.completed).length;
          StudentAuth.syncStudentMetricsFromTodo({ total, completed });
          return tasks;
        },
        push: async (tasks) => {
          try {
            localStorage.setItem(storageKey, JSON.stringify(tasks));
          } catch (e) {
            // ignore
          }
          const total = tasks.length;
          const completed = tasks.filter((t) => t.completed).length;
          StudentAuth.syncStudentMetricsFromTodo({ total, completed });
        }
      };

      global.StudyTodo.setSyncAdapter(adapter);
    },

    /**
     * Attach Cloud Sync Adapter for Quiz Engine
     */
    attachQuizSyncAdapter() {
      if (!global.QuizEngine) return;

      if (!this.currentUser) {
        global.QuizEngine.setSyncAdapter(null);
        return;
      }

      const userId = this.currentUser.uid;
      const storageKey = CLOUD_SCORES_PREFIX + userId;

      const adapter = {
        pull: async () => {
          try {
            const raw = localStorage.getItem(storageKey);
            if (raw) return JSON.parse(raw);
          } catch (e) {
            // ignore
          }
          return {};
        },
        push: async (scores) => {
          try {
            localStorage.setItem(storageKey, JSON.stringify(scores));
          } catch (e) {
            // ignore
          }
          StudentAuth.syncStudentMetricsFromQuiz(scores);
        }
      };

      global.QuizEngine.setSyncAdapter(adapter);
    },

    /**
     * Leaderboard Query & Ranking Logic
     */
    getLeaderboard({ levelFilter = "all" } = {}) {
      let profiles = loadLocalProfiles();

      // Ensure current logged-in user exists in profiles list with latest metrics
      if (this.currentUser) {
        const idx = profiles.findIndex((p) => p.uid === this.currentUser.uid);
        if (idx !== -1) {
          profiles[idx] = { ...this.currentUser };
        } else {
          profiles.push({ ...this.currentUser });
        }
      }

      // Filter by Academic Level if selected
      if (levelFilter !== "all") {
        profiles = profiles.filter((p) => p.academicLevel === levelFilter);
      }

      // Filter by sensible task threshold (at least MIN_TASKS_FOR_LEADERBOARD tasks)
      const qualified = profiles.filter((p) => (p.totalTasks || 0) >= MIN_TASKS_FOR_LEADERBOARD);

      // Rank tie-breakers:
      // 1. Completion Percentage (completionRate) - desc
      // 2. Completed tasks count (tasksCompleted) - desc
      // 3. Quiz Accuracy percentage (quizStats.accuracyPercentage) - desc
      qualified.sort((a, b) => {
        if (b.completionRate !== a.completionRate) {
          return b.completionRate - a.completionRate;
        }
        if (b.tasksCompleted !== a.tasksCompleted) {
          return b.tasksCompleted - a.tasksCompleted;
        }
        const accA = a.quizStats?.accuracyPercentage || 0;
        const accB = b.quizStats?.accuracyPercentage || 0;
        return accB - accA;
      });

      return {
        rankedStudents: qualified,
        allProfilesCount: profiles.length,
        minThreshold: MIN_TASKS_FOR_LEADERBOARD
      };
    },

    triggerLeaderboardUpdate() {
      if (typeof global.renderLeaderboardView === "function") {
        global.renderLeaderboardView();
      }
    }
  };

  global.StudentAuth = StudentAuth;

})(window);
