import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { getCurrentSession } from "./session";

// 관리자 = profiles.role 'ADMIN'. role은 사용자가 수정할 수 없고(칼럼 권한) 대시보드에서만 바꾼다.
// 레이아웃은 클라이언트 이동 때 다시 렌더링되지 않으므로, 페이지·데이터 조회·Server Action마다 각각 확인할 것.

/** 관리자면 세션, 아니면 null. cookies를 읽으므로 Suspense 안에서 호출할 것 */
export const getAdmin = cache(async () => {
  const session = await getCurrentSession();
  if (!session) return null;

  // RLS: 본인 profiles 행만 조회 가능
  const { data } = await session.supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();
  return data?.role === "ADMIN" ? session : null;
});

/** 관리자가 아니면 404 (관리자 페이지가 있다는 것 자체를 숨김) */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) notFound();
  return admin;
}
