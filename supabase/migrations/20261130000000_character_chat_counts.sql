-- =====================================================================
-- 캐릭터별 채팅방 수 (Discover 카드 뱃지)
--  - chat_rooms는 UNIQUE (user_id, character_id) → 채팅방 수 = 대화를 시작한 사람 수
--  - chat_rooms는 RLS로 본인 행만 보이므로 SECURITY DEFINER 함수로 집계, service role 전용
--  - 앱은 결과를 1시간 캐시한다 (lib/characters getChatCounts)
-- =====================================================================

CREATE INDEX IF NOT EXISTS idx_chat_rooms_character ON public.chat_rooms (character_id);

CREATE OR REPLACE FUNCTION public.character_chat_counts()
RETURNS TABLE (character_id uuid, chat_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT r.character_id, count(*)
      FROM public.chat_rooms r
     GROUP BY r.character_id;
$$;

REVOKE ALL ON FUNCTION public.character_chat_counts() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.character_chat_counts() TO service_role;
