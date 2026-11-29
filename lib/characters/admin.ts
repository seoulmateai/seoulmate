import "server-only";

import { requireAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/supabase/database.types";

export { avatarUrl } from "./index";
import { isCharacterId } from "./index";

// 관리자 화면 전용 조회. 프롬프트 칼럼까지 모두 반환하므로 관리자 확인 후에만 조회한다.
// 수정 직후 바로 보여야 하므로 캐시하지 않는다.

export type CharacterRow = Tables<"characters">;

export type CharacterListItem = Pick<
  CharacterRow,
  "id" | "name" | "age" | "occupation" | "badge" | "avatar_path" | "is_active" | "chat_enabled" | "sort_order" | "updated_at"
>;

export async function listCharactersForAdmin(): Promise<CharacterListItem[]> {
  await requireAdmin();
  const { data, error } = await createAdminClient()
    .from("characters")
    .select("id, name, age, occupation, badge, avatar_path, is_active, chat_enabled, sort_order, updated_at")
    .order("sort_order")
    .order("created_at");
  if (error) throw error;
  return data;
}

export async function getCharacterForAdmin(id: string): Promise<CharacterRow | null> {
  await requireAdmin();
  if (!isCharacterId(id)) return null;
  const { data, error } = await createAdminClient()
    .from("characters")
    .select("*")
    .eq("id", id.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data;
}
