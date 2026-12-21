/**
 * ============================================================================
 * AbdoHany.Files — Supabase Client Configuration (js/supabase.js)
 * ============================================================================
 * يدعم التزامن السحابي مع fallback محلي للـ Todos
 */

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://jplrihmtowsuncblbmiw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_An6x2aG6kF9u92Hfrz0wKQ_RYdh-Wzt';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// إتاحة الكلاينت والدوال عالمياً للاستخدام في السكربتات العادية
window.supabaseClient = supabase;

/**
 * جلب محتوى الموقع من Supabase
 */
export async function fetchSiteContent(key) {
  try {
    const { data, error } = await supabase
      .from('site_content')
      .select('data')
      .eq('key', key)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') { // PGRST116: JSON object requested, but no rows returned
      console.error(`Error fetching site content [${key}]:`, error);
      return null;
    }
    return data ? data.data : null;
  } catch (err) {
    console.error('fetchSiteContent Catch:', err);
    return null;
  }
}

/**
 * حفظ أو تحديث محتوى الموقع في Supabase
 */
export async function saveSiteContent(key, data) {
  try {
    const { error } = await supabase
      .from('site_content')
      .upsert({ key, data, updated_at: new Date().toISOString() }, { onConflict: 'key' });

    if (error) {
      console.error(`Error saving site content [${key}]:`, error);
    }
    return error;
  } catch (err) {
    console.error('saveSiteContent Catch:', err);
    return err;
  }
}

window.fetchSiteContent = fetchSiteContent;
window.saveSiteContent = saveSiteContent;

export async function initUserSession() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (session?.user) {
    await ensureProfileExists(session.user);
  }
  return session?.user ?? null;
}

async function ensureProfileExists(user) {
  const { data: existing, error: findErr } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (!existing && !findErr) {
    await supabase.from('profiles').insert({
      id: user.id,
      email: user.email,
      role: 'user'
    });
  }
}

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (data.user) {
    await ensureProfileExists(data.user);
  }
  return { data, error };
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (data.user) {
    await ensureProfileExists(data.user);
  }
  return { data, error };
}

export async function signOut() {
  return await supabase.auth.signOut();
}

export async function isAdmin() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();
  return profile?.role === 'admin';
}

export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session?.user ?? null);
  });
}

export async function fetchUserTodos() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];
  const { data, error } = await supabase
    .from('user_todos')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  return data || [];
}

export async function saveTodosToCloud(todos) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from('user_todos')
    .upsert(
      todos.map(t => ({
        id: t.id,
        user_id: user.id,
        title: t.title,
        subject: t.subject,
        priority: t.priority,
        due_date: t.dueDate,
        tag: t.tag,
        completed: t.completed,
        created_at: t.createdAt
      })),
      { onConflict: 'id' }
    );
  return error;
}

export async function incrementVisitCount() {
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const isAdminUser = await isAdmin();
    if (isAdminUser) return;
  }

  // Execute the stored procedure to increment total_visits
  const { error } = await supabase.rpc('increment_total_visits');
  return error;
}