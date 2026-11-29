-- =====================================================================
-- Seoulmate — 캐릭터 배지 선택 사항으로
--
--  - characters.badge: NULL = 배지 없음 (카드 딱지·상세 라벨 숨김, Hot/New 필터에서 제외)
--  - 기존 캐릭터 값은 그대로. 프롬프트 칼럼이 아니므로 persona_version과 무관
-- =====================================================================

ALTER TABLE public.characters
    ALTER COLUMN badge DROP NOT NULL,
    ALTER COLUMN badge DROP DEFAULT;

-- 기존 CHECK (badge IN ('popular', 'new'))는 NULL도 통과시키지만, 의도를 분명히 하려고 다시 만든다
ALTER TABLE public.characters DROP CONSTRAINT IF EXISTS characters_badge_check;
ALTER TABLE public.characters
    ADD CONSTRAINT characters_badge_check CHECK (badge IS NULL OR badge IN ('popular', 'new'));
