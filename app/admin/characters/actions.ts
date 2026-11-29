"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { getAdmin } from "@/lib/auth/admin";
import { CHARACTERS_TAG, isCharacterId } from "@/lib/characters";
import { deleteCharacterImage, processAvatar, putCharacterAvatar } from "@/lib/r2/character-images";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkAvatarFile, parseCharacterForm } from "@/lib/validation/character";

export type CharacterActionResult = { ok: true } | { ok: false; error: string };

// Server Action은 누구나 직접 호출할 수 있는 공개 엔드포인트 → 액션마다 관리자 확인.
// 저장 후 updateTag로 캐릭터 캐시를 바로 무효화한다 (DB Webhook도 무효화하지만 그보다 먼저 반영).

/** 아바타 업로드. 실패하면 사용자에게 보여줄 메시지 */
async function uploadAvatar(characterId: string, file: File) {
  let processed;
  try {
    processed = await processAvatar(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    console.error("[admin] avatar process failed", e);
    return { ok: false as const, error: "이미지를 읽을 수 없습니다. 다른 파일로 시도하세요." };
  }
  try {
    const key = await putCharacterAvatar(characterId, processed.webp);
    return { ok: true as const, key, blurDataURL: processed.blurDataURL };
  } catch (e) {
    console.error("[admin] avatar upload failed", e);
    return { ok: false as const, error: "R2 업로드에 실패했습니다. API 토큰의 버킷 권한을 확인하세요." };
  }
}

async function cleanupUpload(key: string) {
  try {
    await deleteCharacterImage(key);
  } catch (e) {
    console.error("[admin] avatar cleanup failed", key, e);
  }
}

export async function createCharacter(formData: FormData): Promise<CharacterActionResult> {
  if (!(await getAdmin())) return { ok: false, error: "권한이 없습니다." };

  const parsed = parseCharacterForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const avatar = checkAvatarFile(formData.get("avatar"));
  if (avatar.error) return { ok: false, error: avatar.error };
  if (!avatar.file) return { ok: false, error: "아바타 사진을 올려주세요." };

  // R2 키에 id가 들어가므로 insert 전에 만든다
  const id = crypto.randomUUID();
  const upload = await uploadAvatar(id, avatar.file);
  if (!upload.ok) return upload;

  const { error } = await createAdminClient()
    .from("characters")
    .insert({ ...parsed.data, id, avatar_path: upload.key, blur_data_url: upload.blurDataURL });
  if (error) {
    console.error("[admin] character insert failed", error);
    await cleanupUpload(upload.key);
    return { ok: false, error: `저장에 실패했습니다: ${error.message}` };
  }

  updateTag(CHARACTERS_TAG);
  redirect(`/admin/characters/${id}`);
}

export async function updateCharacter(id: string, formData: FormData): Promise<CharacterActionResult> {
  if (!(await getAdmin())) return { ok: false, error: "권한이 없습니다." };
  if (!isCharacterId(id)) return { ok: false, error: "잘못된 캐릭터입니다." };

  const parsed = parseCharacterForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const avatar = checkAvatarFile(formData.get("avatar"));
  if (avatar.error) return { ok: false, error: avatar.error };

  // 새 사진을 올렸을 때만 교체. 옛 파일은 R2에 남겨둔다 (되돌릴 때 대시보드에서 경로만 바꾸면 됨)
  let avatarFields: { avatar_path: string; blur_data_url: string } | null = null;
  if (avatar.file) {
    const upload = await uploadAvatar(id.toLowerCase(), avatar.file);
    if (!upload.ok) return upload;
    avatarFields = { avatar_path: upload.key, blur_data_url: upload.blurDataURL };
  }

  const { data, error } = await createAdminClient()
    .from("characters")
    .update({ ...parsed.data, ...avatarFields })
    .eq("id", id.toLowerCase())
    .select("id")
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("[admin] character update failed", error);
    if (avatarFields) await cleanupUpload(avatarFields.avatar_path);
    return { ok: false, error: error ? `저장에 실패했습니다: ${error.message}` : "캐릭터를 찾을 수 없습니다." };
  }

  updateTag(CHARACTERS_TAG);
  return { ok: true };
}
