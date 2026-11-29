import { NextResponse } from "next/server";

import { requireOnboarded } from "@/lib/api/mobile";
import { toRelationshipView } from "@/lib/affection/stages";
import { getWallet } from "@/lib/billing/wallet";
import { getCharacter, getCharacterPersona, isCharacterId } from "@/lib/characters";
import { MESSAGE_PAGE_SIZE } from "@/lib/chat/constants";
import { getOrCreateRoomId } from "@/lib/chat/server";
import { MESSAGE_COLUMNS, type ChatMessage } from "@/lib/chat/types";
import { deleteChatImage } from "@/lib/r2/chat-images";
import { createAdminClient } from "@/lib/supabase/admin";

// 채팅방 삭제. messages는 cascade 삭제, llm_calls.room_id / reports.message_id는 NULL로 남는다.
// 방에서 보낸 사진(R2)은 DB 삭제 후 정리 — 실패해도 삭제는 성공 (키가 {userId}/ 접두사라 수동 정리 가능)
export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/me/chats/[characterId]">,
) {
  const auth = await requireOnboarded(request);
  if ("error" in auth) return auth.error;

  const { characterId } = await ctx.params;
  if (!isCharacterId(characterId)) {
    return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
  }

  const admin = createAdminClient();
  const { data: room, error: roomError } = await admin
    .from("chat_rooms")
    .select("id")
    .eq("user_id", auth.user.id)
    .eq("character_id", characterId.toLowerCase())
    .maybeSingle();
  if (roomError) {
    console.error("[me/chats] delete lookup failed", roomError);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
  if (!room) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

  const { data: images, error: imageError } = await admin
    .from("messages")
    .select("image_path")
    .eq("room_id", room.id)
    .not("image_path", "is", null);
  if (imageError) console.error("[me/chats] listing room images failed", imageError);

  const { error: deleteError } = await admin
    .from("chat_rooms")
    .delete()
    .eq("id", room.id)
    .eq("user_id", auth.user.id);
  if (deleteError) {
    console.error("[me/chats] delete room failed", deleteError);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }

  await Promise.all(
    (images ?? []).flatMap((m) =>
      m.image_path
        ? [deleteChatImage(m.image_path).catch((e) => console.error("[me/chats] R2 cleanup failed", e))]
        : [],
    ),
  );

  return NextResponse.json({ ok: true });
}

// 채팅방 열기. 없으면 만들고, 최근 메시지·지갑·호감도만 반환한다.
// 에피소드 대본은 서버에서 다음 단계 번호를 계산하는 데만 쓰고 응답에 넣지 않는다.
export async function GET(
  request: Request,
  ctx: RouteContext<"/api/me/chats/[characterId]">,
) {
  const auth = await requireOnboarded(request);
  if ("error" in auth) return auth.error;

  const { characterId } = await ctx.params;
  const character = await getCharacter(characterId);
  if (!character) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

  let roomId: number | null;
  try {
    roomId = await getOrCreateRoomId(auth.user.id, character);
  } catch (e) {
    console.error("[me/chats] create room failed", e);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
  if (roomId == null) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

  const admin = createAdminClient();
  let wallet;
  try {
    const [{ data: rows, error: messageError }, nextWallet, roomResult, persona] =
      await Promise.all([
        auth.supabase
          .from("messages")
          .select(MESSAGE_COLUMNS)
          .eq("room_id", roomId)
          .order("id", { ascending: false })
          .limit(MESSAGE_PAGE_SIZE + 1),
        getWallet(admin, auth.user.id),
        auth.supabase
          .from("chat_rooms")
          .select("affection, unlocked_stage, played_stage")
          .eq("id", roomId)
          .maybeSingle(),
        getCharacterPersona(character.id),
      ]);
    wallet = nextWallet;
    if (messageError || roomResult.error) {
      console.error("[me/chats] room load failed", messageError ?? roomResult.error);
      return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
    }

    const latest = (rows ?? []) as ChatMessage[];
    const relationship = toRelationshipView(
      {
        affection: roomResult.data?.affection ?? 0,
        unlockedStage: roomResult.data?.unlocked_stage ?? 0,
        playedStage: roomResult.data?.played_stage ?? 0,
      },
      persona?.episodes ?? [],
    );

    return NextResponse.json({
      ok: true,
      roomId,
      character: {
        id: character.id,
        name: character.name,
        occupation: character.occupation,
        avatarUrl: character.avatar.src,
        isActive: character.isActive,
      },
      messages: latest.slice(0, MESSAGE_PAGE_SIZE).reverse(),
      hasMore: latest.length > MESSAGE_PAGE_SIZE,
      wallet,
      relationship,
    });
  } catch (e) {
    console.error("[me/chats] room load failed", e);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}
