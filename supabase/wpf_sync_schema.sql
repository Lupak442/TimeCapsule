-- ============================================================================
-- LOCK-IN 2027 — PC WPF + Mobile Web(PWA) 공용 Supabase 동기화 스키마
-- Supabase SQL Editor에 전체 복사 후 Run 하세요!
-- ============================================================================

-- 1. 사용자 계정 + 전체 보드 상태 (만다라트/로드맵/빙고)
CREATE TABLE IF NOT EXISTS public.wpf_accounts (
  user_id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  pin_hash TEXT NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  board_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. 친구 연결 (초대 코드로 맺은 친구 목록)
CREATE TABLE IF NOT EXISTS public.wpf_friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.wpf_accounts(user_id) ON DELETE CASCADE,
  friend_user_id TEXT NOT NULL REFERENCES public.wpf_accounts(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, friend_user_id),
  CHECK (user_id <> friend_user_id)
);

-- 3. 전체 응원 & 목표별 댓글 (1목표당 1인 1회 제한 + 읽음 여부 N 표시)
CREATE TABLE IF NOT EXISTS public.wpf_cheers (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.wpf_accounts(user_id) ON DELETE CASCADE,
  goal_id TEXT,
  goal_title TEXT,
  sender_nickname TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🔥',
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 기존 테이블에 is_read 컬럼 안전 추가
ALTER TABLE public.wpf_cheers
  ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT false;

-- 기존 중복 댓글 정리 후 목표당 1인 1회 유니크 제약 적용 (댓글 테러 방지)
DELETE FROM public.wpf_cheers a
USING public.wpf_cheers b
WHERE a.ctid < b.ctid
  AND a.owner_id = b.owner_id
  AND COALESCE(a.goal_id, '__ALL__') = COALESCE(b.goal_id, '__ALL__')
  AND a.sender_nickname = b.sender_nickname;

CREATE UNIQUE INDEX IF NOT EXISTS wpf_cheers_one_per_goal_idx
  ON public.wpf_cheers (owner_id, COALESCE(goal_id, '__ALL__'), sender_nickname);

-- RLS 활성화 및 Name+PIN 앱용 정책
ALTER TABLE public.wpf_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wpf_friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wpf_cheers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow app read/write wpf_accounts" ON public.wpf_accounts;
CREATE POLICY "Allow app read/write wpf_accounts"
  ON public.wpf_accounts FOR ALL
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow app read/write wpf_friendships" ON public.wpf_friendships;
CREATE POLICY "Allow app read/write wpf_friendships"
  ON public.wpf_friendships FOR ALL
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow app read/write wpf_cheers" ON public.wpf_cheers;
CREATE POLICY "Allow app read/write wpf_cheers"
  ON public.wpf_cheers FOR ALL
  USING (true) WITH CHECK (true);

-- Storage 버킷 (720px 압축 인증샷 저장용)
INSERT INTO storage.buckets (id, name, public)
VALUES ('verifications', 'verifications', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Allow public read verifications" ON storage.objects;
CREATE POLICY "Allow public read verifications"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'verifications');

DROP POLICY IF EXISTS "Allow app upload verifications" ON storage.objects;
CREATE POLICY "Allow app upload verifications"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'verifications');
