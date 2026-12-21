/**
 * ============================================================================
 * AbdoHany.Files — Auth, Student Profiles & Cloud Sync Engine (js/auth-cloud.js)
 * ============================================================================
 * Phase 3 Integration:
 * 1. Authentication & Student Profiles (Supabase with Local Cloud Fallback)
 * 2. Real-Time Cloud Sync for Study To-Do List (`js/todo.js`)
 * 3. Competitive Leaderboard with Name Privacy Toggle & Level Filtering
 * ============================================================================
 */

import {
  supabase,
  fetchUserTodos,
  saveTodosToCloud,
  onAuthStateChange,
  incrementVisitCount as incrementVisitCountFn,
  isAdmin as isAdminFromSupabase
} from './supabase.js';

(function (global) {
  "use strict";

  const AUTH_CLOUD_KEY = "abdohany_files_auth_cloud_v1";
  const CLOUD_TASKS_PREFIX = "abdohany_files_cloud_tasks_";
  const CLOUD_SCORES_PREFIX = "abdohany_files_cloud_scores_";
  const LOCAL_PROFILES_KEY = "abdohany_files_local_profiles_v1";

  const MIN_TASKS_FOR_LEADERBOARD = 1;

  const DEMO_PASSWORD = "demo123456";

  const DEMO_STUDENTS = [
    {
      uid: "student_demo_1",
      displayName: "أحمد محمود",
      email: "ahmed@tanta.edu.eg",
      password: DEMO_PASSWORD,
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
      password: DEMO_PASSWORD,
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
      password: DEMO_PASSWORD,
      academicLevel: "level-3",
      showNameOnLeaderboard: false,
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
      password: DEMO_PASSWORD,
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
      password: DEMO_PASSWORD,
      academicLevel: "level-4",
      showNameOnLeaderboard: false,
      tasksCompleted: 8,
      totalTasks: 11,
      completionRate: 73,
      quizStats: { totalAnswered: 30, totalCorrect: 24, accuracyPercentage: 80 },
      updatedAt: new Date().toISOString()
    }
  ];

  function loadLocalProfiles() {
    try {
      const raw = localStorage.getItem(LOCAL_PROFILES_KEY);
      if (!raw) {
        // Start with empty array - no demo accounts
        localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify([]));
        return [];
      }
      const parsed = JSON.parse(raw);
      // Filter out demo accounts (they have uid starting with "student_" and ending with short random suffix)
      const realProfiles = Array.isArray(parsed)
        ? parsed.filter((p) => !p.uid?.startsWith('student_demo_') && !/student_g_/.test(p.uid || ''))
        : [];
      if (realProfiles.length !== parsed.length) {
        saveLocalProfiles(realProfiles);
      }
      return realProfiles;
    } catch (e) {
      return [];
    }
  }

  function saveLocalProfiles(profiles) {
    try {
      localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(profiles));
    } catch (e) {
      // ignore
    }
  }

  function loadLocalSession() {
    try {
      const raw = localStorage.getItem(AUTH_CLOUD_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveLocalSession(user) {
    try {
      if (user) {
        localStorage.setItem(AUTH_CLOUD_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(AUTH_CLOUD_KEY);
      }
    } catch (e) {
      // ignore
    }
  }

  function computeCompletionRate(completed, total) {
    if (!total || total <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
  }

  // Promise that resolves when initial auth check is complete
let authReadyPromise = null;
let authReadyResolve = null;

const StudentAuth = {
    currentUser: null,
    listeners: [],
    providerType: "local", // 'local' | 'firebase' | 'supabase'
    isCloudConfigured: false,
    authReady: null, // Promise that resolves when auth is ready

    init() {
      // Check Supabase availability
      const isSupabaseAvailable = typeof supabase !== 'undefined' && supabase.auth;

      if (isSupabaseAvailable) {
        this.providerType = "supabase";
        this.isCloudConfigured = true;
      } else {
        this.providerType = "local";
        this.isCloudConfigured = false;
      }

      // Create auth ready promise
      this.authReady = new Promise((resolve) => {
        authReadyResolve = resolve;
      });

      // Load active session from localStorage
      this.currentUser = loadLocalSession();
      if (this.currentUser) {
        // Refresh profile metrics from store
        const profiles = loadLocalProfiles();
        const userId = this.currentUser.id || this.currentUser.uid;
        const found = profiles.find((p) => p.uid === userId || p.id === userId);
        if (found) {
          this.currentUser = { ...found };
          saveLocalSession(this.currentUser);
        }
      }

      // Set up auth state listener for Supabase
      if (this.isCloudConfigured) {
        onAuthStateChange((event, user) => {
          this.handleAuthStateChange(event, user);
        });

        // Check if there's an existing session synchronously
        // If so, the INITIAL_SESSION event will fire immediately
        // If not, set a timeout to resolve authReady anyway (user not authenticated)
        const checkSession = async () => {
          try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
              // No session - resolve authReady so we don't hang
              if (authReadyResolve) {
                authReadyResolve();
                authReadyResolve = null;
              }
            }
          } catch (e) {
            // Even on error, resolve to prevent hanging
            if (authReadyResolve) {
              authReadyResolve();
              authReadyResolve = null;
            }
          }
        };
        // Small delay to let the INITIAL_SESSION event fire first
        setTimeout(checkSession, 50);
      } else {
        // Not cloud configured - resolve immediately
        if (authReadyResolve) {
          authReadyResolve();
          authReadyResolve = null;
        }
      }

      this.attachTodoSyncAdapter();
      this.attachQuizSyncAdapter();
      this.notifyListeners();

      // Increment visit count for non-admin users
      if (this.currentUser && this.currentUser.role !== 'admin') {
        this.incrementVisitCount().catch(console.error);
      }

      return this;
    },

    async handleAuthStateChange(event, user) {
      // Handle both SIGNED_IN (new OAuth sign-in) and INITIAL_SESSION (session restored) events
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && user) {
        this.currentUser = {
          id: user.id,
          email: user.email,
          displayName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
          role: 'user',
          academicLevel: 'level-2',
          showNameOnLeaderboard: true,
          tasksCompleted: 0,
          totalTasks: 0,
          completionRate: 0,
          quizStats: { totalAnswered: 0, totalCorrect: 0, accuracyPercentage: 0 },
          updatedAt: new Date().toISOString()
        };
        // Try to fetch profile from cloud if available
        try {
          await this.fetchOrCreateProfile(user);
          this.attachTodoSyncAdapter();
          this.attachQuizSyncAdapter();
          this.notifyListeners();
          // Increment visit count for non-admin users on sign in
          if (this.currentUser && this.currentUser.role !== 'admin') {
            this.incrementVisitCount().catch(console.error);
          }
        } catch (e) {
          console.error('Failed to handle auth state change:', e);
        } finally {
          // Resolve the auth-ready promise when auth state is settled
          if (authReadyResolve) {
            authReadyResolve();
            authReadyResolve = null;
          }
        }
      } else if (event === 'SIGNED_OUT' || event === 'PASSWORD_RECOVERY') {
        this.currentUser = null;
        saveLocalSession(null);
        this.attachTodoSyncAdapter();
        this.attachQuizSyncAdapter();
        this.notifyListeners();
        // Resolve auth-ready on sign out too
        if (authReadyResolve) {
          authReadyResolve();
          authReadyResolve = null;
        }
      }
    },

    async fetchOrCreateProfile(user) {
      try {
        const { data: profile, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (profile) {
          // Map Supabase snake_case to camelCase for local consistency
          this.currentUser = {
            id: profile.id,
            email: profile.email,
            displayName: profile.full_name || user.email?.split('@')[0] || 'User',
            role: profile.role || 'user',
            academicLevel: profile.academic_level || 'level-2',
            showNameOnLeaderboard: profile.show_name_on_leaderboard !== false,
            tasksCompleted: profile.tasks_completed || 0,
            totalTasks: profile.total_tasks || 0,
            completionRate: profile.completion_rate || 0,
            quizStats: {
              totalAnswered: profile.quiz_total_answered || 0,
              totalCorrect: profile.quiz_total_correct || 0,
              accuracyPercentage: profile.quiz_accuracy_percentage || 0
            },
            updatedAt: profile.updated_at || new Date().toISOString()
          };
        } else {
          // Create new profile with role='user' (admin must pre-provision)
          const { data: newProfile, error: err } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              email: user.email,
              full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
              role: 'user',
              academic_level: 'level-2',
              show_name_on_leaderboard: true,
              tasks_completed: 0,
              total_tasks: 0,
              completion_rate: 0,
              quiz_total_answered: 0,
              quiz_total_correct: 0,
              quiz_accuracy_percentage: 0,
              created_at: new Date().toISOString()
            })
            .select()
            .single();

          if (newProfile) {
            this.currentUser = {
              id: newProfile.id,
              email: newProfile.email,
              displayName: newProfile.full_name,
              role: newProfile.role,
              academicLevel: newProfile.academic_level,
              showNameOnLeaderboard: newProfile.show_name_on_leaderboard,
              tasksCompleted: newProfile.tasks_completed,
              totalTasks: newProfile.total_tasks,
              completionRate: newProfile.completion_rate,
              quizStats: {
                totalAnswered: newProfile.quiz_total_answered,
                totalCorrect: newProfile.quiz_total_correct,
                accuracyPercentage: newProfile.quiz_accuracy_percentage
              },
              updatedAt: newProfile.updated_at || new Date().toISOString()
            };
          }
        }
        saveLocalSession(this.currentUser);
      } catch (e) {
        console.error('Error fetching/creating profile:', e);
      }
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
     * Auth Action: Sign Up (Supabase + Local fallback)
     */
    async signUp({ displayName, email, password, academicLevel = "level-2", showNameOnLeaderboard = true }) {
      const cleanName = (displayName || "").trim();
      const cleanEmail = (email || "").trim().toLowerCase();

      if (!cleanName) throw new Error("اكتب اسمك الكامل الأول (مثلاً: أحمد محمود).");
      if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("اكتب إيميل مظبوط.");
      if (!password || password.length < 6) throw new Error("الباسورد لازم يكون 6 حروف أو أرقام على الأقل.");

      // Try Supabase first if configured
      if (this.isCloudConfigured) {
        try {
          const { data, error } = await supabase.auth.signUp({ email: cleanEmail, password });
          if (error) throw error;

          if (data.user) {
            // Wait for auth state change to set up profile
            await this.fetchOrCreateProfile(data.user);
            this.currentUser.displayName = cleanName;
            this.currentUser.academicLevel = academicLevel || "level-2";
            this.currentUser.showNameOnLeaderboard = Boolean(showNameOnLeaderboard);
            await this.updateProfile({ displayName: cleanName, academicLevel, showNameOnLeaderboard: Boolean(showNameOnLeaderboard) });
            return this.currentUser;
          }
        } catch (e) {
          // If it's an auth error (email/password issues), show the error
          const errorMsg = e?.message || String(e);
          if (errorMsg.includes('User already registered') ||
              errorMsg.includes('Invalid login credentials') ||
              errorMsg.includes('Email not confirmed') ||
              errorMsg.includes('User does not exist') ||
              errorMsg.includes('Password') ||
              e?.status === 400 || e?.status === 403) {
            throw e;
          }
          console.warn('Supabase sign up failed, falling back to local:', e);
        }
      }

      // Local fallback
      const profiles = loadLocalProfiles();
      const existing = profiles.find((p) => p.email === cleanEmail);
      if (existing) {
        throw new Error("الإيميل ده موجود عندنا أصلاً — سجّل دخول على طول.");
      }

      const uid = "student_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
      const newProfile = {
        uid,
        displayName: cleanName,
        email: cleanEmail,
        password: password,
        role: 'user',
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

      // Increment visit count for non-admin users on sign up (local mode)
      if (this.currentUser.role !== 'admin') {
        this.incrementVisitCount().catch(console.error);
      }

      return this.currentUser;
    },

    /**
     * Auth Action: Sign In (Supabase + Local fallback)
     */
    async signIn({ email, password }) {
      const cleanEmail = (email || "").trim().toLowerCase();
      if (!cleanEmail) throw new Error("اكتب الإيميل الأول.");
      if (!password) throw new Error("اكتب الباسورد.");

      // Try Supabase first if configured
      if (this.isCloudConfigured) {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
          if (error) throw error;

          if (data.user) {
            // Wait for auth state change to set up profile
            await this.fetchOrCreateProfile(data.user);
            this.attachTodoSyncAdapter();
            this.attachQuizSyncAdapter();
            this.notifyListeners();
            this.triggerLeaderboardUpdate();

            // Increment visit count for non-admin users on sign in (cloud mode)
            if (this.currentUser && this.currentUser.role !== 'admin') {
              this.incrementVisitCount().catch(console.error);
            }

            return this.currentUser;
          }
        } catch (e) {
          // If it's an auth error (email/password issues), show the error
          const errorMsg = e?.message || String(e);
          if (errorMsg.includes('Invalid login credentials') ||
              errorMsg.includes('Email not confirmed') ||
              errorMsg.includes('User does not exist') ||
              errorMsg.includes('Password') ||
              e?.status === 400 || e?.status === 403) {
            throw e;
          }
          console.warn('Supabase sign in failed, falling back to local:', e);
        }
      }

      // Local fallback
      const profiles = loadLocalProfiles();
      const found = profiles.find((p) => p.email === cleanEmail);

      if (!found) {
        throw new Error("مفيش حساب بالإيميل ده — اعمل حساب جديد في ثانية.");
      }

      // Verify password for demo students
      if (found.password && found.password !== password) {
        throw new Error("كلمة المرور غير صحيحة.");
      }

      this.currentUser = { ...found };
      saveLocalSession(this.currentUser);

      this.attachTodoSyncAdapter();
      this.attachQuizSyncAdapter();
      this.notifyListeners();
      this.triggerLeaderboardUpdate();

      // Increment visit count for non-admin users on sign in (local mode)
      if (this.currentUser.role !== 'admin') {
        this.incrementVisitCount().catch(console.error);
      }

      return this.currentUser;
    },

    /**
     * Auth Action: Google Sign-In (Supabase OAuth + Local fallback)
     */
    async signInWithGoogle() {
      if (this.isCloudConfigured) {
        try {
          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
              redirectTo: new URL('auth-callback.html', window.location.href).href
            }
          });
          if (error) throw error;
          // OAuth redirect handles the rest via auth state change
          return;
        } catch (e) {
          console.warn('Supabase Google OAuth failed, falling back to local:', e);
        }
      }

      // Local fallback - demo Google auth
      return this.signUpOrLoginFromGoogle({
        uid: "student_g_" + Date.now().toString(36),
        displayName: "طالب علوم الحاسب",
        email: "google_user@tanta.edu.eg"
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
     * Auth Action: Sign Out (Supabase + Local fallback)
     */
    async signOut() {
      if (this.isCloudConfigured) {
        try {
          await supabase.auth.signOut();
        } catch (e) {
          console.warn('Supabase sign out failed:', e);
        }
      }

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
     * Auth Action: Password Reset (Supabase + Local fallback)
     */
    async resetPassword(email) {
      const cleanEmail = (email || "").trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("اكتب إيميل مظبوط.");

      if (this.isCloudConfigured) {
        try {
          const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: window.location.origin + '/reset-password.html'
          });
          if (error) throw error;
          return { success: true, message: "تم إرسال رابط إعادة تعيين الباسورد لإيميلك." };
        } catch (e) {
          console.warn('Supabase password reset failed, falling back to local:', e);
        }
      }

      // Local fallback - just check if email exists
      const profiles = loadLocalProfiles();
      const found = profiles.find((p) => p.email === cleanEmail);
      if (!found) {
        throw new Error("مفيش حساب بالإيميل ده.");
      }
      return { success: true, message: "في الوضع المحلي: تواصل مع الأدمن لإعادة تعيين الباسورد." };
    },

    /**
     * Profile Update: Update Name, Academic Level, or Privacy Toggle Switch
     * (Supabase + Local fallback)
     */
    async updateProfile(updates = {}) {
      if (!this.currentUser) throw new Error("سجّل دخول الأول عشان تعدل بياناتك.");

      // Try Supabase first if configured
      if (this.isCloudConfigured) {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const supabaseUpdates = {};
            if (typeof updates.displayName === "string" && updates.displayName.trim()) {
              supabaseUpdates.full_name = updates.displayName.trim();
            }
            if (typeof updates.academicLevel === "string" && updates.academicLevel) {
              supabaseUpdates.academic_level = updates.academicLevel;
            }
            if (typeof updates.showNameOnLeaderboard === "boolean") {
              supabaseUpdates.show_name_on_leaderboard = updates.showNameOnLeaderboard;
            }
            if (Object.keys(supabaseUpdates).length > 0) {
              supabaseUpdates.updated_at = new Date().toISOString();
              await supabase.from('profiles').update(supabaseUpdates).eq('id', user.id);
            }
          }
        } catch (e) {
          console.warn('Supabase profile update failed, falling back to local:', e);
        }
      }

      // Local fallback / always update localStorage
      const profiles = loadLocalProfiles();
      const userId = this.currentUser.id || this.currentUser.uid;
      const index = profiles.findIndex((p) => p.uid === userId || p.id === userId);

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
     * Update Student Metrics (Tasks & Quizzes) - Supabase + Local fallback
     */
    syncStudentMetricsFromTodo(todoStats) {
      if (!this.currentUser) return;

      const total = todoStats.total || 0;
      const completed = todoStats.completed || 0;
      const rate = computeCompletionRate(completed, total);

      // Try Supabase first if configured
      if (this.isCloudConfigured) {
        this._syncMetricsToSupabase({
          tasks_completed: completed,
          total_tasks: total,
          completion_rate: rate
        }).catch(console.warn);
      }

      // Local fallback / always update localStorage
      const profiles = loadLocalProfiles();
      const userId = this.currentUser.id || this.currentUser.uid;
      let target = profiles.find((p) => p.uid === userId || p.id === userId);

      if (!target) {
        // Create new profile entry for user who doesn't exist yet
        target = {
          id: userId,
          uid: userId,
          email: this.currentUser.email || '',
          displayName: this.currentUser.displayName || this.currentUser.email || '',
          profilePhotoURL: this.currentUser.photoURL || '',
          totalTasks: total,
          tasksCompleted: completed,
          completionRate: rate,
          role: this.currentUser.role || 'student',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        profiles.push(target);
      } else {
        target.totalTasks = total;
        target.tasksCompleted = completed;
        target.completionRate = rate;
        target.updatedAt = new Date().toISOString();
      }

      saveLocalProfiles(profiles);
      this.currentUser = { ...target };
      saveLocalSession(this.currentUser);
      this.triggerLeaderboardUpdate();
    },

    async _syncMetricsToSupabase(metrics) {
      if (!this.isCloudConfigured || !this.currentUser) return;
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const updates = {
          ...metrics,
          updated_at: new Date().toISOString()
        };
        await supabase.from('profiles').update(updates).eq('id', user.id);
      } catch (e) {
        console.warn('Failed to sync metrics to Supabase:', e);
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

      // Try Supabase first if configured
      if (this.isCloudConfigured) {
        this._syncMetricsToSupabase({
          quiz_total_answered: totalAnswered,
          quiz_total_correct: totalCorrect,
          quiz_accuracy_percentage: accuracy
        }).catch(console.warn);
      }

      // Local fallback / always update localStorage
      const profiles = loadLocalProfiles();
      const userId = this.currentUser.id || this.currentUser.uid;
      let target = profiles.find((p) => p.uid === userId || p.id === userId);

      if (!target) {
        // Create new profile entry for user who doesn't exist yet
        target = {
          id: userId,
          uid: userId,
          email: this.currentUser.email || '',
          displayName: this.currentUser.displayName || this.currentUser.email || '',
          profilePhotoURL: this.currentUser.photoURL || '',
          totalTasks: 0,
          tasksCompleted: 0,
          completionRate: 0,
          quizStats: {
            totalAnswered,
            totalCorrect,
            accuracyPercentage: accuracy
          },
          role: this.currentUser.role || 'student',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        profiles.push(target);
      } else {
        target.quizStats = {
          totalAnswered,
          totalCorrect,
          accuracyPercentage: accuracy
        };
        target.updatedAt = new Date().toISOString();
      }

      saveLocalProfiles(profiles);
      this.currentUser = { ...target };
      saveLocalSession(this.currentUser);
      this.triggerLeaderboardUpdate();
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

      const userId = this.currentUser.id || this.currentUser.uid;

      // Use Supabase client if available, otherwise fall back to localStorage
      if (this.isCloudConfigured) {
        const adapter = {
          pull: async () => {
            try {
              const tasks = await fetchUserTodos();
              if (tasks && tasks.length > 0) {
                // Sync metrics from cloud data
                const total = tasks.length;
                const completed = tasks.filter((t) => t.completed).length;
                StudentAuth.syncStudentMetricsFromTodo({ total, completed });
                return tasks;
              }
            } catch (e) {
              console.warn('Failed to fetch todos from cloud:', e);
            }
            // Fall back to localStorage
            const storageKey = CLOUD_TASKS_PREFIX + userId;
            try {
              const raw = localStorage.getItem(storageKey);
              return raw ? JSON.parse(raw) : [];
            } catch (e) {
              return [];
            }
          },
          push: async (tasks) => {
            try {
              await saveTodosToCloud(tasks);
              const total = tasks.length;
              const completed = tasks.filter((t) => t.completed).length;
              StudentAuth.syncStudentMetricsFromTodo({ total, completed });
            } catch (e) {
              console.warn('Failed to save todos to cloud:', e);
              // Fall back to localStorage
              const storageKey = CLOUD_TASKS_PREFIX + userId;
              try {
                localStorage.setItem(storageKey, JSON.stringify(tasks));
              } catch (e) {
                // ignore
              }
            }
          }
        };
        global.StudyTodo.setSyncAdapter(adapter);
      } else {
        // Local fallback mode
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
      }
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

      const userId = this.currentUser.id || this.currentUser.uid;

      // Use Supabase client if available, otherwise fall back to localStorage
      if (this.isCloudConfigured) {
        const adapter = {
          pull: async () => {
            try {
              // Get current user ID from Supabase auth
              const { data: { user } } = await supabase.auth.getUser();
              if (!user) {
                const storageKey = CLOUD_SCORES_PREFIX + userId;
                try {
                  const raw = localStorage.getItem(storageKey);
                  return raw ? JSON.parse(raw) : {};
                } catch (e) {
                  return {};
                }
              }
              // Try to fetch from quiz_attempts table if available
              const { data: attempts, error } = await supabase
                .from('quiz_attempts')
                .select('quiz_id, score, attempted_at')
                .eq('user_id', user.id);
              if (attempts && attempts.length > 0) {
                const scores = {};
                for (const row of attempts) {
                  const quizId = row.quiz_id;
                  if (!scores[quizId]) scores[quizId] = { totalQuestions: 0, bestScore: 0, attempts: [] };
                  scores[quizId].totalQuestions += 10; // default question count
                  scores[quizId].bestScore = Math.max(scores[quizId].bestScore, row.score);
                  scores[quizId].attempts.push({ score: row.score, date: row.attempted_at });
                }
                StudentAuth.syncStudentMetricsFromQuiz(scores);
                return scores;
              }
            } catch (e) {
              console.warn('Failed to fetch quiz scores from cloud:', e);
            }
            // Fall back to localStorage
            const storageKey = CLOUD_SCORES_PREFIX + userId;
            try {
              const raw = localStorage.getItem(storageKey);
              return raw ? JSON.parse(raw) : {};
            } catch (e) {
              return {};
            }
          },
          push: async (scores) => {
            try {
              // Get current user ID from Supabase auth
              const { data: { user } } = await supabase.auth.getUser();
              if (!user) {
                const storageKey = CLOUD_SCORES_PREFIX + userId;
                try {
                  localStorage.setItem(storageKey, JSON.stringify(scores));
                } catch (e) {
                  // ignore
                }
                return;
              }
              // Store quiz attempts
              const attempts = [];
              for (const [quizId, data] of Object.entries(scores)) {
                const bestScore = data.bestScore || 0;
                attempts.push({
                  user_id: user.id,
                  quiz_id: quizId,
                  score: bestScore,
                  attempted_at: new Date().toISOString()
                });
              }
              if (attempts.length > 0) {
                await supabase.from('quiz_attempts').upsert(attempts, { onConflict: 'id' });
              }
              StudentAuth.syncStudentMetricsFromQuiz(scores);
            } catch (e) {
              console.warn('Failed to save quiz scores to cloud:', e);
              const storageKey = CLOUD_SCORES_PREFIX + userId;
              try {
                localStorage.setItem(storageKey, JSON.stringify(scores));
              } catch (e) {
                // ignore
              }
            }
          }
        };
        global.QuizEngine.setSyncAdapter(adapter);
      } else {
        // Local fallback mode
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
      }
    },

    /**
     * Leaderboard Query & Ranking Logic
     */
    getLeaderboard({ levelFilter = "all" } = {}) {
      let profiles = loadLocalProfiles();

      // Ensure current logged-in user exists in profiles list with latest metrics
      if (this.currentUser) {
        // Handle both Supabase (id) and local (uid) user IDs
        const userId = this.currentUser.id || this.currentUser.uid;
        const idx = profiles.findIndex((p) => p.uid === userId || p.id === userId);
        if (idx !== -1) {
          profiles[idx] = { ...this.currentUser };
          // Ensure required leaderboard fields have defaults
          if (!profiles[idx].totalTasks && !profiles[idx].tasksCompleted) {
            profiles[idx].totalTasks = profiles[idx].totalTasks || 0;
            profiles[idx].tasksCompleted = profiles[idx].tasksCompleted || 0;
            profiles[idx].completionRate = profiles[idx].completionRate || 0;
          }
        } else {
          profiles.push({
            id: userId,
            uid: userId,
            email: this.currentUser.email || '',
            displayName: this.currentUser.displayName || this.currentUser.email || '',
            profilePhotoURL: this.currentUser.photoURL || '',
            totalTasks: 0,
            tasksCompleted: 0,
            completionRate: 0,
            role: this.currentUser.role || 'student',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
      }

      // Filter by Academic Level if selected
      if (levelFilter !== "all") {
        profiles = profiles.filter((p) => p.academicLevel === levelFilter);
      }

      // Filter by sensible task threshold (at least MIN_TASKS_FOR_LEADERBOARD completed tasks)
      const qualified = profiles.filter((p) => (p.tasksCompleted || 0) >= MIN_TASKS_FOR_LEADERBOARD);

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
    },

    /**
     * Increment site visit count (non-admin only)
     */
    async incrementVisitCount() {
      if (this.isCloudConfigured) {
        try {
          const err = await incrementVisitCountFn();
          if (err) console.warn('Failed to increment visit count:', err);
        } catch (e) {
          console.warn('Failed to increment visit count:', e);
        }
      } else if (this.currentUser) {
        // Local mode - could store visit count in localStorage if needed
        // For now, just log that we're detecting a local non-admin user visit
        console.debug('Local mode: non-admin user visit detected, visit count tracking not implemented for localStorage mode');
      }
    }
  };

  global.StudentAuth = StudentAuth;

  global.abdoAuth = global.abdoAuth || {};
  Object.assign(global.abdoAuth, StudentAuth);
  global.abdoAuth.isAdmin = isAdminFromSupabase;
  global.dispatchEvent(new CustomEvent("abdohany:auth-ready", { detail: StudentAuth }));

})(window);
