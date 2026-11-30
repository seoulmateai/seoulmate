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
