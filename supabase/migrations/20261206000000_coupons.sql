-- =====================================================================
-- Seoulmate — 쿠폰 코드로 루비 지급
--
--  - 쿠폰 루비는 유료 잔액(paid_balance)에 지급 → 매일 초기화되지 않음
--  - 쿠폰 하나는 계정당 1회만 사용 (coupon_redemptions UNIQUE)
--  - 전체 사용 횟수 제한 없음. 막으려면 active = false 또는 expires_at 설정
--  - 코드는 대문자로 저장하고, 입력도 대문자로 바꿔서 비교
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. 쿠폰 / 사용 기록
-- ---------------------------------------------------------------------
CREATE TABLE public.coupons (
    code        VARCHAR(32)  PRIMARY KEY CHECK (code = upper(code) AND length(code) > 0),
    rubies      INT          NOT NULL CHECK (rubies > 0),
    active      BOOLEAN      NOT NULL DEFAULT true,
    expires_at  TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE public.coupon_redemptions (
    coupon_code    VARCHAR(32)  NOT NULL REFERENCES public.coupons (code) ON DELETE CASCADE,
    user_id        UUID         NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    transaction_id BIGINT       REFERENCES public.ruby_transactions (id) ON DELETE SET NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    PRIMARY KEY (coupon_code, user_id)
);
CREATE INDEX idx_coupon_redemptions_user ON public.coupon_redemptions (user_id);


-- ---------------------------------------------------------------------
-- 2. 거래 내역 유형에 COUPON 추가
-- ---------------------------------------------------------------------
ALTER TABLE public.ruby_transactions DROP CONSTRAINT ruby_transactions_type_check;
ALTER TABLE public.ruby_transactions ADD CONSTRAINT ruby_transactions_type_check
    CHECK (type IN ('PURCHASE', 'USAGE', 'REFUND', 'ADMIN', 'COUPON'));


-- ---------------------------------------------------------------------
-- 3. 쿠폰 사용 (service role 전용)
--    반환 status: ok / invalid / expired / already_used
--    rubies: 지급한 루비 (ok일 때만), paid_balance: 지급 후 유료 잔액 (ok일 때만)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.redeem_coupon(p_user_id UUID, p_code TEXT)
RETURNS TABLE (status TEXT, rubies INT, paid_balance INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_today  DATE := (now() AT TIME ZONE 'Asia/Seoul')::date;
    v_code   TEXT := upper(btrim(coalesce(p_code, '')));
    v_coupon public.coupons;
    v_wallet public.ruby_wallets;
    v_tx_id  BIGINT;
BEGIN
    SELECT * INTO v_coupon FROM public.coupons c WHERE c.code = v_code;

    IF NOT FOUND OR NOT v_coupon.active THEN
        RETURN QUERY SELECT 'invalid'::TEXT, NULL::INT, NULL::INT;
        RETURN;
    END IF;
    IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at <= now() THEN
        RETURN QUERY SELECT 'expired'::TEXT, NULL::INT, NULL::INT;
        RETURN;
    END IF;

    -- 계정당 1회: 동시에 두 번 눌러도 PK 충돌로 한 번만 통과
    INSERT INTO public.coupon_redemptions (coupon_code, user_id)
    VALUES (v_code, p_user_id)
    ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN
        RETURN QUERY SELECT 'already_used'::TEXT, NULL::INT, NULL::INT;
        RETURN;
    END IF;

    INSERT INTO public.ruby_wallets (user_id) VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_wallet FROM public.ruby_wallets w WHERE w.user_id = p_user_id FOR UPDATE;

    UPDATE public.ruby_wallets w
       SET paid_balance = v_wallet.paid_balance + v_coupon.rubies
     WHERE w.user_id = p_user_id;

    INSERT INTO public.ruby_transactions
        (user_id, type, paid_delta, free_delta, paid_balance_after, free_balance_after)
    VALUES
        (p_user_id, 'COUPON', v_coupon.rubies, 0, v_wallet.paid_balance + v_coupon.rubies,
         CASE WHEN v_wallet.free_date = v_today THEN v_wallet.free_balance ELSE 0 END)  -- 기록용 근사치
    RETURNING id INTO v_tx_id;

    UPDATE public.coupon_redemptions r
       SET transaction_id = v_tx_id
     WHERE r.coupon_code = v_code AND r.user_id = p_user_id;

    RETURN QUERY SELECT 'ok'::TEXT, v_coupon.rubies, v_wallet.paid_balance + v_coupon.rubies;
END;
$$;


-- ---------------------------------------------------------------------
-- 4. 권한 & RLS — 클라이언트 직접 접근 없음
-- ---------------------------------------------------------------------
REVOKE ALL ON public.coupons, public.coupon_redemptions FROM anon, authenticated;
ALTER TABLE public.coupons            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

REVOKE EXECUTE ON FUNCTION public.redeem_coupon(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.redeem_coupon(UUID, TEXT) TO service_role;


-- ---------------------------------------------------------------------
-- 5. 초기 쿠폰
-- ---------------------------------------------------------------------
INSERT INTO public.coupons (code, rubies) VALUES ('SEOULMATE100', 100);
