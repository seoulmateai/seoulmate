"use client";

import { Heart, MessageCircle } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { addComment, deleteComment, likePost, listComments, toggleLike } from "@/app/(main)/explore/actions";
import type { FeedComment, FeedPostStat } from "@/lib/explore/social";
import { formatSocialCount } from "@/lib/social-proof";
import { cn } from "@/lib/utils";

import { CommentComposer, CommentList, CommentSheet } from "./comment-sheet";

function likeLabel(count: number) {
  if (count >= 999) return "999+ likes";
  return count === 1 ? "1 like" : `${formatSocialCount(count)} likes`;
}

function sendToGate(pathname: string, code: "auth" | "onboarding" | undefined, push: (href: string) => void) {
  if (!code) return false;
  const next = encodeURIComponent(pathname || "/explore");
  push(code === "auth" ? `/login?next=${next}` : `/onboarding?next=${next}`);
  return true;
}

export function PostEngagement({
  characterId,
  characterName,
  postId,
  image,
  alt,
  caption,
  stat,
  variant,
  initialComments,
  priority = false,
  children,
}: {
  characterId: string;
  characterName: string;
  postId: string;
  image: StaticImageData;
  alt: string;
  caption: string;
  stat: FeedPostStat;
  variant: "feed" | "detail";
  initialComments?: FeedComment[];
  priority?: boolean;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [liked, setLiked] = useState(stat.likedByMe);
  const [likeCount, setLikeCount] = useState(stat.likeCount);
  const [commentCount, setCommentCount] = useState(stat.commentCount);
  const [latest, setLatest] = useState(stat.latestComment);
  const [comments, setComments] = useState<FeedComment[]>(initialComments ?? []);
  const [commentsLoaded, setCommentsLoaded] = useState(variant === "detail");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [focusComposer, setFocusComposer] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [likeError, setLikeError] = useState<string | null>(null);
  const [pendingComment, setPendingComment] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [burst, setBurst] = useState(false);
  const [pop, setPop] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [captionOverflows, setCaptionOverflows] = useState(false);
  const captionRef = useRef<HTMLParagraphElement>(null);
  const likedRef = useRef(stat.likedByMe);
  const likeLock = useRef(false);
  const composerRef = useRef<HTMLInputElement>(null);
  const commentFieldId = `feed-comment-${characterId}-${postId}`;

  useEffect(() => {
    const el = captionRef.current;
    if (!el || variant === "detail" || captionOpen) return;
    setCaptionOverflows(el.scrollHeight > el.clientHeight + 1);
  }, [caption, captionOpen, variant]);

  useEffect(() => {
    if (!sheetOpen || commentsLoaded || variant !== "feed") return;
    let cancelled = false;
    setLoadingComments(true);
    setListError(null);
    void listComments(characterId, postId).then((result) => {
      if (cancelled) return;
      setLoadingComments(false);
      if (!result.ok) {
        setListError(result.error);
        return;
      }
      setComments(result.comments);
      setCommentsLoaded(true);
      setCommentCount((count) => Math.max(count, result.comments.length));
    });
    return () => {
      cancelled = true;
    };
  }, [sheetOpen, commentsLoaded, variant, characterId, postId]);

  function burstHeart() {
    setBurst(true);
    window.setTimeout(() => setBurst(false), 700);
  }

  function popHeart() {
    setPop(true);
    window.setTimeout(() => setPop(false), 180);
  }

  async function commitLike(intent: "toggle" | "like") {
    if (likeLock.current) {
      if (intent === "like") burstHeart();
      return;
    }
    if (intent === "like" && likedRef.current) {
      burstHeart();
      return;
    }

    const wasLiked = likedRef.current;
    const wasCount = likeCount;
    const nextLiked = intent === "like" ? true : !wasLiked;
    likeLock.current = true;
    likedRef.current = nextLiked;
    setLiked(nextLiked);
    setLikeCount((count) => Math.max(0, count + (nextLiked ? 1 : -1)));
    setLikeError(null);
    if (nextLiked) {
      popHeart();
      if (intent === "like") burstHeart();
    }

    const result = intent === "like" ? await likePost(characterId, postId) : await toggleLike(characterId, postId);
    likeLock.current = false;
    if (!result.ok) {
      likedRef.current = wasLiked;
      setLiked(wasLiked);
      setLikeCount(wasCount);
      if (!sendToGate(pathname, result.code, router.push)) setLikeError(result.error);
      return;
    }
    likedRef.current = result.liked;
    setLiked(result.liked);
    if (result.likeCount != null) setLikeCount(result.likeCount);
  }

  function openComments(focus: boolean) {
    if (variant === "detail") {
      composerRef.current?.focus();
      composerRef.current?.scrollIntoView({ block: "nearest" });
      return;
    }
    setFocusComposer(focus);
    setSheetOpen(true);
  }

  async function submitComment(body: string) {
    setPendingComment(true);
    const result = await addComment(characterId, postId, body);
    setPendingComment(false);
    if (!result.ok) {
      if (sendToGate(pathname, result.code, router.push)) return null;
      return result.error;
    }
    setComments((current) => [...current, result.comment]);
    setCommentsLoaded(true);
    setCommentCount((count) => count + 1);
    setLatest({ nickname: result.comment.nickname, body: result.comment.body });
    return null;
  }

  async function removeComment(id: string) {
    if (pendingDeleteId) return;
    const previous = comments;
    const previousCount = commentCount;
    const previousLatest = latest;
    const next = previous.filter((comment) => comment.id !== id);
    setPendingDeleteId(id);
    setComments(next);
    setCommentCount((count) => Math.max(0, count - 1));
    if (previous.at(-1)?.id === id) {
      const newest = next.at(-1);
      setLatest(newest ? { nickname: newest.nickname, body: newest.body } : null);
    }
    const result = await deleteComment(id);
    setPendingDeleteId(null);
    if (!result.ok) {
      setComments(previous);
      setCommentCount(previousCount);
      setLatest(previousLatest);
      if (!sendToGate(pathname, result.code, router.push)) setListError(result.error);
    }
  }

  return (
    <div>
      <div
        className="relative aspect-[4/5] touch-manipulation bg-muted select-none"
        onPointerUp={(event) => {
          if (event.pointerType === "mouse" && event.button !== 0) return;
          const now = performance.now();
          const last = Number(event.currentTarget.dataset.lastTap ?? 0);
          if (now - last < 280) {
            event.currentTarget.dataset.lastTap = "0";
            void commitLike("like");
            return;
          }
          event.currentTarget.dataset.lastTap = String(now);
        }}
      >
        <Image
          src={image}
          alt={alt}
          fill
          priority={priority || variant === "detail"}
          sizes="(max-width: 768px) 100vw, 520px"
          className="pointer-events-none object-cover"
        />
        {burst ? (
          <Heart
            aria-hidden
            className="feed-heart-pop pointer-events-none absolute top-1/2 left-1/2 size-24 fill-white text-white"
          />
        ) : null}
      </div>

      <div className="flex items-center gap-1 px-2 pt-1.5">
        <button
          type="button"
          aria-pressed={liked}
          aria-label={liked ? "Unlike" : "Like"}
          onClick={() => void commitLike("toggle")}
          className="inline-flex size-10 items-center justify-center"
        >
          <Heart
            className={cn(
              "size-7 transition-transform",
              pop && "scale-125",
              liked ? "fill-[#ff4b95] text-[#ff4b95]" : "text-white",
            )}
            strokeWidth={1.75}
          />
        </button>
        <button
          type="button"
          aria-label="Comments"
          onClick={() => openComments(false)}
          className="inline-flex size-10 items-center justify-center"
        >
          <MessageCircle className="size-7" strokeWidth={1.75} />
        </button>
        {children ? <div className="ml-auto pr-1">{children}</div> : null}
      </div>

      {likeCount > 0 ? (
        <p className="px-3 text-sm font-semibold" aria-live="polite">
          {likeLabel(likeCount)}
        </p>
      ) : null}
      {likeError ? <p className="px-3 pt-1 text-xs text-destructive">{likeError}</p> : null}

      <p
        ref={captionRef}
        className={cn(
          "px-3 pt-1 text-sm leading-snug break-words",
          variant === "feed" && !captionOpen && "line-clamp-2",
        )}
      >
        <span className="font-semibold">{characterName}</span> {caption}
      </p>
      {variant === "feed" && captionOverflows && !captionOpen ? (
        <button
          type="button"
          onClick={() => setCaptionOpen(true)}
          className="px-3 text-sm text-muted-foreground"
        >
          more
        </button>
      ) : null}

      {variant === "feed" && latest ? (
        <p className="line-clamp-2 px-3 pt-1 text-sm leading-snug break-words">
          <span className="font-semibold">{latest.nickname}</span> {latest.body}
        </p>
      ) : null}
      {variant === "feed" && commentCount > 1 ? (
        <button
          type="button"
          onClick={() => openComments(false)}
          className="px-3 pt-1 text-left text-sm text-muted-foreground"
        >
          View all {commentCount.toLocaleString("en-US")} comments
        </button>
      ) : null}
      {variant === "feed" ? (
        <button
          type="button"
          onClick={() => openComments(true)}
          className="px-3 pt-1 pb-3 text-left text-sm text-muted-foreground"
        >
          Add a comment…
        </button>
      ) : (
        <div className="pt-3">
          {listError ? <p className="px-4 pb-2 text-xs text-destructive">{listError}</p> : null}
          {commentCount > comments.length ? (
            <p className="px-4 pb-1 text-xs text-muted-foreground">
              Showing the latest {comments.length} comments
            </p>
          ) : null}
          <CommentList comments={comments} pendingId={pendingDeleteId} onDelete={(id) => void removeComment(id)} />
          <CommentComposer
            pending={pendingComment}
            inputId={commentFieldId}
            inputRef={composerRef}
            onSubmit={submitComment}
          />
        </div>
      )}

      {variant === "feed" ? (
        <CommentSheet
          open={sheetOpen}
          commentCount={commentCount}
          comments={comments}
          loading={loadingComments}
          error={listError}
          pending={pendingComment}
          pendingId={pendingDeleteId}
          focusComposer={focusComposer}
          inputId={commentFieldId}
          onOpenChange={setSheetOpen}
          onSubmit={submitComment}
          onDelete={(id) => void removeComment(id)}
        />
      ) : null}
      {variant === "feed" && listError && !sheetOpen ? (
        <p className="px-3 pb-3 text-xs text-destructive">{listError}</p>
      ) : null}
    </div>
  );
}
