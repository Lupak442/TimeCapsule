-- ============================================================================
-- LOCK-IN 2027 — Supabase PostgreSQL Schema, Triggers & RLS Policies
-- ============================================================================

-- 1. Helper for 8-char invite code generation
CREATE OR REPLACE FUNCTION generate_invite_code()
RETURNS TEXT AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result TEXT := '';
  i INT;
BEGIN
  FOR i IN 1..8 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- 2. Tables
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL DEFAULT '2027 도전자',
  avatar_url TEXT,
  invite_code TEXT UNIQUE NOT NULL DEFAULT generate_invite_code(),
  check_in_cycle TEXT NOT NULL DEFAULT 'monthly'
    CHECK (check_in_cycle IN ('weekly', 'monthly', 'quarterly', 'free')),
  assistant_id TEXT NOT NULL DEFAULT 'minhyuk'
    CHECK (assistant_id IN ('minhyuk', 'taeo', 'doyun', 'harin', 'seoa', 'yuna')),
  start_photo_url TEXT,
  end_photo_url TEXT,
  target_year INT NOT NULL DEFAULT 2027,
  locked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_year INT NOT NULL DEFAULT 2027,
  category TEXT NOT NULL CHECK (category IN ('health', 'hobby', 'reading', 'growth', 'finance', 'custom')),
  title TEXT NOT NULL,
  pledge TEXT,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('single', 'count')),
  target_count INT NOT NULL DEFAULT 1 CHECK (target_count >= 1),
  current_count INT NOT NULL DEFAULT 0 CHECK (current_count >= 0),
  unit TEXT NOT NULL DEFAULT '회',
  is_public BOOLEAN NOT NULL DEFAULT true,
  visibility TEXT NOT NULL DEFAULT 'friends'
    CHECK (visibility IN ('private', 'friends', 'public')),
  is_completed BOOLEAN NOT NULL DEFAULT false,
  is_dropped BOOLEAN NOT NULL DEFAULT false,
  drop_reason TEXT,
  locked_at TIMESTAMPTZ DEFAULT now(),
  carried_over_to INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'friends'
    CHECK (visibility IN ('private', 'friends', 'public')),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (requester_id, addressee_id),
  CHECK (requester_id <> addressee_id)
);

CREATE TABLE IF NOT EXISTS public.cheers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL CHECK (emoji IN ('👏', '🔥', '💪', '🎉')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (goal_id, sender_id, emoji)
);

-- 3. Trigger: on_verification_changed
CREATE OR REPLACE FUNCTION public.handle_verification_changed()
RETURNS TRIGGER AS $$
DECLARE
  v_goal_id UUID;
  v_count INT;
  v_target INT;
BEGIN
  v_goal_id := COALESCE(NEW.goal_id, OLD.goal_id);
  SELECT COUNT(*) INTO v_count FROM public.verifications WHERE goal_id = v_goal_id;
  SELECT target_count INTO v_target FROM public.goals WHERE id = v_goal_id;

  UPDATE public.goals
  SET
    current_count = v_count,
    is_completed = (v_count >= v_target),
    completed_at = CASE
      WHEN v_count >= v_target AND completed_at IS NULL THEN now()
      WHEN v_count < v_target THEN NULL
      ELSE completed_at
    END
  WHERE id = v_goal_id;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_verification_changed ON public.verifications;
CREATE TRIGGER on_verification_changed
AFTER INSERT OR DELETE ON public.verifications
FOR EACH ROW EXECUTE FUNCTION public.handle_verification_changed();

-- 4. Trigger: enforce_goal_lock (per-goal 24h grace period after goals.locked_at)
CREATE OR REPLACE FUNCTION public.enforce_goal_lock()
RETURNS TRIGGER AS $$
DECLARE
  v_locked_at TIMESTAMPTZ;
BEGIN
  v_locked_at := COALESCE(OLD.locked_at, (SELECT locked_at FROM public.profiles WHERE id = OLD.user_id));

  IF v_locked_at IS NOT NULL AND now() > (v_locked_at + INTERVAL '24 hours') THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION '목표가 봉인되어 24시간이 경과했습니다. 삭제할 수 없습니다.';
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF NEW.title IS DISTINCT FROM OLD.title
         OR NEW.category IS DISTINCT FROM OLD.category
         OR NEW.target_count IS DISTINCT FROM OLD.target_count
         OR NEW.goal_type IS DISTINCT FROM OLD.goal_type THEN
        RAISE EXCEPTION '봉인된 목표의 내용, 카테고리, 목표치는 수정할 수 없습니다.';
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS enforce_goal_lock ON public.goals;
CREATE TRIGGER enforce_goal_lock
BEFORE UPDATE OR DELETE ON public.goals
FOR EACH ROW EXECUTE FUNCTION public.enforce_goal_lock();

-- 5. Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cheers ENABLE ROW LEVEL SECURITY;

-- Helper function: are two users accepted friends?
CREATE OR REPLACE FUNCTION public.are_friends(u1 UUID, u2 UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE status = 'accepted'
      AND ((requester_id = u1 AND addressee_id = u2) OR (requester_id = u2 AND addressee_id = u1))
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- profiles policies
CREATE POLICY "Users can view own profile or friends or by invite code"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.are_friends(auth.uid(), id));

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- goals policies
CREATE POLICY "Users can manage own goals"
  ON public.goals FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Friends can view public goals"
  ON public.goals FOR SELECT
  USING (is_public = TRUE AND public.are_friends(auth.uid(), user_id));

-- verifications policies
CREATE POLICY "Users can manage own verifications"
  ON public.verifications FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Friends can view verifications of public goals"
  ON public.verifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.goals g
      WHERE g.id = verifications.goal_id
        AND g.is_public = TRUE
        AND public.are_friends(auth.uid(), g.user_id)
    )
  );

-- friendships policies
CREATE POLICY "Users can view own friendships"
  ON public.friendships FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY "Users can request friendships"
  ON public.friendships FOR INSERT
  WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "Addressee can accept or update friendship"
  ON public.friendships FOR UPDATE
  USING (auth.uid() = addressee_id OR auth.uid() = requester_id);

CREATE POLICY "Participants can delete friendship"
  ON public.friendships FOR DELETE
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- cheers policies
CREATE POLICY "Users and friends can view cheers on visible goals"
  ON public.cheers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.goals g
      WHERE g.id = cheers.goal_id
        AND (g.user_id = auth.uid() OR (g.is_public = TRUE AND public.are_friends(auth.uid(), g.user_id)))
    )
  );

CREATE POLICY "Friends can cheer public goals"
  ON public.cheers FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM public.goals g
      WHERE g.id = cheers.goal_id
        AND g.is_public = TRUE
        AND public.are_friends(auth.uid(), g.user_id)
    )
  );

CREATE POLICY "Users can remove own cheers"
  ON public.cheers FOR DELETE
  USING (auth.uid() = sender_id);

-- Storage bucket for verification photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('verifications', 'verifications', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies for verifications bucket
DROP POLICY IF EXISTS "Public read verifications" ON storage.objects;
CREATE POLICY "Public read verifications"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'verifications');

DROP POLICY IF EXISTS "Authenticated users upload own verifications" ON storage.objects;
CREATE POLICY "Authenticated users upload own verifications"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'verifications'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Users delete own verifications" ON storage.objects;
CREATE POLICY "Users delete own verifications"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'verifications'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- 6. Auto-create profile when a new user signs up in Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, nickname, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'nickname',
      NEW.raw_user_meta_data->>'full_name',
      split_part(NEW.email, '@', 1),
      '2027 도전자'
    ),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 8. Goal Comments (응원 댓글)
CREATE TABLE IF NOT EXISTS public.goal_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_nickname TEXT NOT NULL DEFAULT '친구',
  content TEXT NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.goal_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and friends can view comments on visible goals"
  ON public.goal_comments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.goals g
      WHERE g.id = goal_comments.goal_id
        AND (g.user_id = auth.uid() OR (g.is_public = TRUE AND public.are_friends(auth.uid(), g.user_id)))
    )
  );

CREATE POLICY "Owner and friends can comment on visible goals"
  ON public.goal_comments FOR INSERT
  WITH CHECK (
    auth.uid() = author_id
    AND EXISTS (
      SELECT 1 FROM public.goals g
      WHERE g.id = goal_comments.goal_id
        AND (g.user_id = auth.uid() OR (g.is_public = TRUE AND public.are_friends(auth.uid(), g.user_id)))
    )
  );

CREATE POLICY "Authors can delete own comments"
  ON public.goal_comments FOR DELETE
  USING (auth.uid() = author_id);

-- 7. Safe RPC to look up a friend by 8-char invite code
CREATE OR REPLACE FUNCTION public.find_profile_by_invite_code(p_code TEXT)
RETURNS TABLE (
  id UUID,
  nickname TEXT,
  avatar_url TEXT,
  invite_code TEXT,
  check_in_cycle TEXT,
  target_year INT,
  locked_at TIMESTAMPTZ
) AS $$
  SELECT p.id, p.nickname, p.avatar_url, p.invite_code, p.check_in_cycle, p.target_year, p.locked_at
  FROM public.profiles p
  WHERE UPPER(p.invite_code) = UPPER(TRIM(p_code))
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;
