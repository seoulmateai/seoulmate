import "server-only";

import { createClient } from "@/lib/supabase/server";

import { socialLikeCount } from "@/lib/social-proof";

import { feedStatKey, type FeedComment, type FeedPostStat } from "./social";

export type { FeedComment, FeedPostStat } from "./social";
export { EMPTY_FEED_STAT, feedStatFor, feedStatKey } from "./social";

type StatKey = { characterId: string; postId: string };

function isMissingFeedRpc(error: { code?: string; message: string }) {
  return (
    error.code === "PGRST202" ||
    error.code === "PGRST205" ||
    /could not find the function/i.test(error.message)
  );
}

/** 피드에 보이는 게시물의 좋아요·댓글 집계. 키 순서는 지키지 않는다. */
export async function loadFeedStats(keys: StatKey[]): Promise<Map<string, FeedPostStat>> {
  const map = new Map<string, FeedPostStat>();
  if (keys.length === 0) return map;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("feed_post_stats", {
    p_keys: keys.map((key) => ({ character_id: key.characterId, post_id: key.postId })),
  });
  if (error) {
    if (isMissingFeedRpc(error)) return map;
    throw error;
  }

  for (const row of data) {
    map.set(feedStatKey(row.character_id, row.post_id), {
      likeCount: socialLikeCount(row.post_id, Number(row.like_count)),
      likedByMe: row.liked_by_me,
      commentCount: Number(row.comment_count),
      latestComment:
        row.latest_nickname && row.latest_body
          ? { nickname: row.latest_nickname, body: row.latest_body }
          : null,
    });
  }
  return map;
}

/** 최신 50개. 화면에는 오래된 것부터 그린다. */
export async function loadFeedComments(characterId: string, postId: string): Promise<FeedComment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_feed_comments", {
    p_character_id: characterId,
    p_post_id: postId,
    p_limit: 50,
  });
  if (error) {
    if (isMissingFeedRpc(error)) return [];
    throw error;
  }

  return data.reverse().map((row) => ({
    id: row.id,
    nickname: row.nickname,
    body: row.body,
    createdAt: row.created_at,
    isMine: row.is_mine,
  }));
}
