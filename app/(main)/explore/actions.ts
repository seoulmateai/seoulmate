"use server";

import { getCurrentSession } from "@/lib/auth/session";
import { getCharacter, isCharacterId } from "@/lib/characters";
import { feedStatKey, loadFeedComments, loadFeedStats } from "@/lib/explore/engagement";
import type { FeedComment } from "@/lib/explore/social";
import { postForCharacter } from "@/lib/explore/posts";
import { feedCommentSchema } from "@/lib/validation/feed";

const POST_ID_RE = /^[a-z0-9-]{1,64}$/;
const COMMENT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SocialFailure = { ok: false; error: string; code?: "auth" | "onboarding" };

export type LikeResult = { ok: true; liked: boolean; likeCount: number | null } | SocialFailure;

export type CommentResult =
  | { ok: true; comment: FeedComment }
  | SocialFailure;

export type DeleteCommentResult = { ok: true } | SocialFailure;

export type ListCommentsResult = { ok: true; comments: FeedComment[] } | SocialFailure;

async function requireWriter() {
  const session = await getCurrentSession();
  if (!session) return { ok: false as const, error: "Please log in to do that.", code: "auth" as const };
  if (!session.profile) {
    return { ok: false as const, error: "Finish signing up to do that.", code: "onboarding" as const };
  }
  return { ok: true as const, supabase: session.supabase, nickname: session.profile.nickname };
}

async function knownPost(characterId: string, postId: string) {
  if (!isCharacterId(characterId) || !POST_ID_RE.test(postId)) return null;
  const character = await getCharacter(characterId);
  if (!character?.isActive) return null;
  if (!postForCharacter(character.name, postId)) return null;
  return character;
}

async function currentLike(characterId: string, postId: string, fallbackLiked: boolean): Promise<LikeResult> {
  try {
    const stats = await loadFeedStats([{ characterId, postId }]);
    const stat = stats.get(feedStatKey(characterId, postId));
    return {
      ok: true,
      liked: stat?.likedByMe ?? fallbackLiked,
      likeCount: stat ? stat.likeCount : null,
    };
  } catch {
    return { ok: true, liked: fallbackLiked, likeCount: null };
  }
}

export async function toggleLike(characterId: string, postId: string): Promise<LikeResult> {
  const writer = await requireWriter();
  if (!writer.ok) return writer;
  if (!(await knownPost(characterId, postId))) {
    return { ok: false, error: "That post is no longer available." };
  }

  const { error } = await writer.supabase
    .from("feed_likes")
    .insert({ character_id: characterId, post_id: postId });

  if (error?.code === "23505") {
    const { error: deleteError } = await writer.supabase
      .from("feed_likes")
      .delete()
      .eq("character_id", characterId)
      .eq("post_id", postId);
    if (deleteError) return { ok: false, error: "Couldn't update your like. Please try again." };
    return currentLike(characterId, postId, false);
  }

  if (error) return { ok: false, error: "Couldn't update your like. Please try again." };
  return currentLike(characterId, postId, true);
}

/** 이미 눌려 있으면 그대로 둔다. 사진 두 번 탭용. */
export async function likePost(characterId: string, postId: string): Promise<LikeResult> {
  const writer = await requireWriter();
  if (!writer.ok) return writer;
  if (!(await knownPost(characterId, postId))) {
    return { ok: false, error: "That post is no longer available." };
  }

  const { error } = await writer.supabase
    .from("feed_likes")
    .insert({ character_id: characterId, post_id: postId });

  if (error && error.code !== "23505") {
    return { ok: false, error: "Couldn't update your like. Please try again." };
  }
  return currentLike(characterId, postId, true);
}

export async function addComment(characterId: string, postId: string, body: unknown): Promise<CommentResult> {
  const writer = await requireWriter();
  if (!writer.ok) return writer;

  const parsed = feedCommentSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Write a comment first." };
  if (!(await knownPost(characterId, postId))) {
    return { ok: false, error: "That post is no longer available." };
  }

  const { data, error } = await writer.supabase
    .from("feed_comments")
    .insert({ character_id: characterId, post_id: postId, body: parsed.data })
    .select("id, body, created_at")
    .single();

  if (error || !data) return { ok: false, error: "Couldn't post your comment. Please try again." };

  return {
    ok: true,
    comment: {
      id: data.id,
      nickname: writer.nickname,
      body: data.body,
      createdAt: data.created_at,
      isMine: true,
    },
  };
}

export async function deleteComment(commentId: string): Promise<DeleteCommentResult> {
  const writer = await requireWriter();
  if (!writer.ok) return writer;
  if (!COMMENT_ID_RE.test(commentId)) return { ok: false, error: "Couldn't delete that comment." };

  const { data, error } = await writer.supabase
    .from("feed_comments")
    .delete()
    .eq("id", commentId)
    .select("id");

  if (error || !data?.length) return { ok: false, error: "Couldn't delete that comment." };
  return { ok: true };
}

export async function listComments(characterId: string, postId: string): Promise<ListCommentsResult> {
  if (!(await knownPost(characterId, postId))) {
    return { ok: false, error: "That post is no longer available." };
  }

  try {
    const comments = await loadFeedComments(characterId, postId);
    return { ok: true, comments };
  } catch {
    return { ok: false, error: "Couldn't load comments. Please try again." };
  }
}
