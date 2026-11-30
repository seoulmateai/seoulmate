-- =====================================================================
-- 피드 좋아요 · 댓글
--  - 게시물 본문은 lib/explore/posts.ts 의 정적 카탈로그. DB 키는 (character_id, post_id 슬러그)
--  - 좋아요 목록은 본인 행만 보이고, 집계·다른 사람 닉네임은 SECURITY DEFINER 함수로만 공개
-- =====================================================================

CREATE TABLE public.feed_likes (
    user_id      UUID        NOT NULL DEFAULT auth.uid()
                             REFERENCES public.profiles (id) ON DELETE CASCADE,
    character_id UUID        NOT NULL REFERENCES public.characters (id) ON DELETE CASCADE,
    post_id      TEXT        NOT NULL CHECK (post_id ~ '^[a-z0-9-]{1,64}$'),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, character_id, post_id)
);

CREATE INDEX idx_feed_likes_post ON public.feed_likes (character_id, post_id);

CREATE TABLE public.feed_comments (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID        NOT NULL DEFAULT auth.uid()
                             REFERENCES public.profiles (id) ON DELETE CASCADE,
    character_id UUID        NOT NULL REFERENCES public.characters (id) ON DELETE CASCADE,
    post_id      TEXT        NOT NULL CHECK (post_id ~ '^[a-z0-9-]{1,64}$'),
    body         TEXT        NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_feed_comments_post ON public.feed_comments (character_id, post_id, created_at DESC);

REVOKE ALL ON public.feed_likes, public.feed_comments FROM anon, authenticated;

ALTER TABLE public.feed_likes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feed_comments ENABLE ROW LEVEL SECURITY;

-- 좋아요: 본인 행만 넣고 지운다. user_id 컬럼은 부여하지 않아 기본값 auth.uid()만 쓰인다.
GRANT INSERT (character_id, post_id) ON public.feed_likes TO authenticated;
GRANT DELETE ON public.feed_likes TO authenticated;

CREATE POLICY feed_likes_insert_own ON public.feed_likes
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY feed_likes_delete_own ON public.feed_likes
    FOR DELETE TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- 댓글: 본인 행 조회·작성·삭제. 다른 사람 댓글은 list_feed_comments 로만 읽는다.
GRANT SELECT ON public.feed_comments TO authenticated;
GRANT INSERT (character_id, post_id, body) ON public.feed_comments TO authenticated;
GRANT DELETE ON public.feed_comments TO authenticated;

CREATE POLICY feed_comments_select_own ON public.feed_comments
    FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));

CREATE POLICY feed_comments_insert_own ON public.feed_comments
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY feed_comments_delete_own ON public.feed_comments
    FOR DELETE TO authenticated
    USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.feed_post_stats(p_keys jsonb)
RETURNS TABLE (
    character_id     uuid,
    post_id          text,
    like_count       bigint,
    liked_by_me      boolean,
    comment_count    bigint,
    latest_nickname  text,
    latest_body      text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    WITH keys AS (
        SELECT DISTINCT
            (item->>'character_id')::uuid AS character_id,
            item->>'post_id' AS post_id
        FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof(p_keys) = 'array' THEN p_keys ELSE '[]'::jsonb END
        ) WITH ORDINALITY AS t(item, ord)
        WHERE ord <= 40
          AND coalesce(item->>'post_id', '') ~ '^[a-z0-9-]{1,64}$'
          AND coalesce(item->>'character_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    )
    SELECT
        k.character_id,
        k.post_id,
        (SELECT count(*) FROM public.feed_likes l
          WHERE l.character_id = k.character_id AND l.post_id = k.post_id),
        EXISTS (
            SELECT 1 FROM public.feed_likes l
             WHERE l.character_id = k.character_id
               AND l.post_id = k.post_id
               AND l.user_id = (SELECT auth.uid())
        ),
        (SELECT count(*) FROM public.feed_comments c
          WHERE c.character_id = k.character_id AND c.post_id = k.post_id),
        latest.nickname,
        latest.body
    FROM keys k
    LEFT JOIN LATERAL (
        SELECT p.nickname, c.body
          FROM public.feed_comments c
          JOIN public.profiles p ON p.id = c.user_id
         WHERE c.character_id = k.character_id
           AND c.post_id = k.post_id
         ORDER BY c.created_at DESC
         LIMIT 1
    ) latest ON true;
$$;

CREATE OR REPLACE FUNCTION public.list_feed_comments(
    p_character_id uuid,
    p_post_id text,
    p_limit int DEFAULT 50
)
RETURNS TABLE (
    id          uuid,
    nickname    text,
    body        text,
    created_at  timestamptz,
    is_mine     boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT c.id,
           p.nickname,
           c.body,
           c.created_at,
           c.user_id = (SELECT auth.uid())
      FROM public.feed_comments c
      JOIN public.profiles p ON p.id = c.user_id
     WHERE c.character_id = p_character_id
       AND c.post_id = p_post_id
       AND p_post_id ~ '^[a-z0-9-]{1,64}$'
     ORDER BY c.created_at DESC
     LIMIT LEAST(GREATEST(coalesce(p_limit, 50), 1), 50);
$$;

REVOKE ALL ON FUNCTION public.feed_post_stats(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_feed_comments(uuid, text, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feed_post_stats(jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_feed_comments(uuid, text, int) TO anon, authenticated;
