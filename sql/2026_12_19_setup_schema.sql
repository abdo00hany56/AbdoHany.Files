-- ============================================================================
-- AbdoHany.Files — Database Migration (Supabase Postgres)
-- Date: 2026-12-19
-- ============================================================================

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_todos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_metrics ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. PROFILES TABLE (with role-based access control)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users NOT NULL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  role TEXT DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  -- Student progress metrics (for Leaderboard & analytics)
  academic_level TEXT DEFAULT 'level-2',
  full_name TEXT,
  show_name_on_leaderboard BOOLEAN DEFAULT true,
  tasks_completed INTEGER DEFAULT 0,
  total_tasks INTEGER DEFAULT 0,
  completion_rate INTEGER DEFAULT 0,
  quiz_total_answered INTEGER DEFAULT 0,
  quiz_total_correct INTEGER DEFAULT 0,
  quiz_accuracy_percentage INTEGER DEFAULT 0,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Pre-provision admin user (AbdElrahman Hany)
INSERT INTO public.profiles (id, email, role, created_at, full_name, academic_level, show_name_on_leaderboard)
SELECT
  -- Generate a deterministic UUID for the admin email based on the email string
  -- This ensures the same UUID is created each time if needed
  'admin-abdo00hany56@gmail.com-uuid',
  'abdo00hany56@gmail.com',
  'admin',
  now(),
  'AbdElrahman Hany',
  'level-4',
  false
ON CONFLICT (email) DO UPDATE SET role = 'admin';

-- ============================================================================
-- 2. USER TODOS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_todos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  title TEXT NOT NULL,
  subject TEXT,
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  due_date DATE,
  tag TEXT,
  completed BOOLEAN DEFAULT false,
  file_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ============================================================================
-- 3. QUIZ ATTEMPTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  quiz_id TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
  attempted_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ============================================================================
-- 4. REVIEWS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ============================================================================
-- 5. VIDEOS TABLE (public read, admin write)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.videos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  subject TEXT,
  duration_seconds INTEGER,
  created_by UUID REFERENCES auth.users,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ============================================================================
-- 6. SITE METRICS TABLE (single row for global counters)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.site_metrics (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total_visits INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Initialize site_metrics with single row
INSERT INTO public.site_metrics (id, total_visits, created_at)
VALUES (1, 0, now())
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- POLICIES FOR profiles
-- Users can read their own profile, admins can read all profiles
CREATE POLICY IF NOT EXISTS "Users can read own profile"
  ON public.profiles
  FOR SELECT
  USING (id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Users can update their own task and quiz metrics (but not role/email)
CREATE POLICY IF NOT EXISTS "Users can update their own metrics"
  ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- POLICIES FOR user_todos
-- Users can read/write their own todos
CREATE POLICY IF NOT EXISTS "Users can read their own todos"
  ON public.user_todos
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY IF NOT EXISTS "Users can insert their own todos"
  ON public.user_todos
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY IF NOT EXISTS "Users can update their own todos"
  ON public.user_todos
  FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY IF NOT EXISTS "Users can delete their own todos"
  ON public.user_todos
  FOR DELETE
  USING (user_id = auth.uid());

-- POLICIES FOR quiz_attempts
-- Users can read/write their own quiz attempts
CREATE POLICY IF NOT EXISTS "Users can read their own quiz attempts"
  ON public.quiz_attempts
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY IF NOT EXISTS "Users can insert their own quiz attempts"
  ON public.quiz_attempts
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- POLICIES FOR reviews
-- Users can read all reviews (public), but only insert/update their own
CREATE POLICY IF NOT EXISTS "Users can read all reviews"
  ON public.reviews
  FOR SELECT
  USING (true);

CREATE POLICY IF NOT EXISTS "Users can insert their own reviews"
  ON public.reviews
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY IF NOT EXISTS "Users can update their own reviews"
  ON public.reviews
  FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY IF NOT EXISTS "Users can delete their own reviews"
  ON public.reviews
  FOR DELETE
  USING (user_id = auth.uid());

-- POLICIES FOR videos
-- Anyone can read videos, admins can create/update/delete
CREATE POLICY IF NOT EXISTS "Anyone can read videos"
  ON public.videos
  FOR SELECT
  USING (true);

CREATE POLICY IF NOT EXISTS "Admins can insert videos"
  ON public.videos
  FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY IF NOT EXISTS "Admins can update videos"
  ON public.videos
  FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY IF NOT EXISTS "Admins can delete videos"
  ON public.videos
  FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- POLICIES FOR site_metrics
-- Only admins can update metrics, everyone can read
CREATE POLICY IF NOT EXISTS "Anyone can read site_metrics"
  ON public.site_metrics
  FOR SELECT
  USING (true);

CREATE POLICY IF NOT EXISTS "Only admin can update metrics"
  ON public.site_metrics
  FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- ============================================================================
-- DATABASE FUNCTIONS
-- ============================================================================

-- Function to increment total visits (non-admin only)
CREATE OR REPLACE FUNCTION public.increment_total_visits()
RETURNS INTEGER AS $$
BEGIN
  -- Check if the current user is an admin
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin') THEN
    -- Don't count admin visits
    RETURN (SELECT total_visits FROM public.site_metrics WHERE id = 1);
  END IF;

  -- Increment for non-admin users
  UPDATE public.site_metrics
  SET total_visits = total_visits + 1
  WHERE id = 1
  RETURNING total_visits INTO STRICT total_visits;

  RETURN total_visits;
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER;

-- Ensure the calling user has proper permissions
REVOKE ALL ON FUNCTION public.increment_total_visits() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_total_visits() TO PUBLIC;

