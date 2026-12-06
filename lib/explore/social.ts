import { socialLikeCount } from "@/lib/social-proof";

export type FeedComment = {
  id: string;
  nickname: string;
  body: string;
  createdAt: string;
  isMine: boolean;
};

export type FeedPostStat = {
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  latestComment: { nickname: string; body: string } | null;
};

export const EMPTY_FEED_STAT: FeedPostStat = {
  likeCount: 0,
  likedByMe: false,
  commentCount: 0,
  latestComment: null,
};

export function feedStatKey(characterId: string, postId: string) {
  return `${characterId}:${postId}`;
}

/** Stat from the loader, or a display baseline when the row is missing. */
export function feedStatFor(postId: string, stat?: FeedPostStat): FeedPostStat {
  return stat ?? { ...EMPTY_FEED_STAT, likeCount: socialLikeCount(postId) };
}
