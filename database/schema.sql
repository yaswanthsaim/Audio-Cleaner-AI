-- ============================================================================
-- AudioCleaner AI — Supabase PostgreSQL Database Schema
-- Run this script in your Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. User Profiles Table (linked to Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Audio Cleaning History Table (Full CRUD Operations)
CREATE TABLE IF NOT EXISTS public.audio_clean_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  ai_model_used TEXT NOT NULL DEFAULT 'speechbrain/metricgan-plus-voicebank',
  preset_used TEXT NOT NULL DEFAULT 'balanced',
  noise_reduction_pct INTEGER NOT NULL CHECK (noise_reduction_pct BETWEEN 0 AND 100),
  snr_gain_db NUMERIC(5, 2) NOT NULL DEFAULT 0.0,
  duration_seconds NUMERIC(6, 2) NOT NULL DEFAULT 0.0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audio_clean_history ENABLE ROW LEVEL SECURITY;

-- Policies for profiles
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Policies for audio_clean_history (CRUD)
CREATE POLICY "Users can select own audio history"
  ON public.audio_clean_history FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own audio history"
  ON public.audio_clean_history FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own audio history"
  ON public.audio_clean_history FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own audio history"
  ON public.audio_clean_history FOR DELETE
  USING (auth.uid() = user_id);
