"use client";

import { useEffect, useRef, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { FeedComment } from "@/lib/explore/social";
import { cn } from "@/lib/utils";

function CommentTime({ iso }: { iso: string }) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    const then = new Date(iso).getTime();
    const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
    if (minutes < 1) setLabel("just now");
    else if (minutes < 60) setLabel(`${minutes}m`);
    else if (minutes < 60 * 24) setLabel(`${Math.floor(minutes / 60)}h`);
    else if (minutes < 60 * 24 * 7) setLabel(`${Math.floor(minutes / 1440)}d`);
    else {
      setLabel(new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }));
    }
  }, [iso]);

  return (
    <time dateTime={iso} className="text-xs text-muted-foreground">
      {label}
    </time>
  );
}

export function CommentList({
  comments,
  pendingId,
  onDelete,
}: {
  comments: FeedComment[];
  pendingId: string | null;
  onDelete: (id: string) => void;
}) {
  if (comments.length === 0) {
    return <p className="px-4 py-8 text-center text-sm text-muted-foreground">No comments yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-4 px-4 py-3">
      {comments.map((comment) => (
        <li key={comment.id} className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-sm leading-snug break-words">
            <span className="font-semibold">{comment.nickname}</span> {comment.body}
            <span className="mt-1 block">
              <CommentTime iso={comment.createdAt} />
            </span>
          </p>
          {comment.isMine ? (
            <button
              type="button"
              onClick={() => onDelete(comment.id)}
              disabled={pendingId === comment.id}
              className="shrink-0 text-xs font-semibold text-muted-foreground disabled:opacity-40"
            >
              Delete
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function CommentComposer({
  pending,
  autoFocus,
  inputId,
  inputRef,
  onSubmit,
}: {
  pending: boolean;
  autoFocus?: boolean;
  inputId: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onSubmit: (body: string) => Promise<string | null>;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const localRef = useRef<HTMLInputElement>(null);
  const fieldRef = inputRef ?? localRef;

  useEffect(() => {
    if (!autoFocus) return;
    const id = window.setTimeout(() => fieldRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, [autoFocus, fieldRef]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const body = value.trim();
    if (!body || pending) return;
    const nextError = await onSubmit(body);
    setError(nextError);
    if (!nextError) setValue("");
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-white/10 px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {error ? <p className="px-1 pb-1 text-xs text-destructive">{error}</p> : null}
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={inputId}>
          Add a comment
        </label>
        <input
          id={inputId}
          ref={fieldRef}
          value={value}
          maxLength={500}
          placeholder="Add a comment…"
          autoComplete="off"
          onChange={(event) => setValue(event.target.value)}
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={pending || value.trim().length === 0}
          className="text-sm font-semibold text-[#ff4b95] disabled:opacity-40"
        >
          Post
        </button>
      </div>
    </form>
  );
}

export function CommentSheet({
  open,
  commentCount,
  comments,
  loading,
  error,
  pending,
  pendingId,
  focusComposer,
  inputId,
  onOpenChange,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  commentCount: number;
  comments: FeedComment[];
  loading: boolean;
  error: string | null;
  pending: boolean;
  pendingId: string | null;
  focusComposer: boolean;
  inputId: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (body: string) => Promise<string | null>;
  onDelete: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex w-full max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-md",
          "h-[min(72dvh,640px)]",
          "max-md:top-auto max-md:right-0 max-md:bottom-0 max-md:left-0 max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-t-2xl max-md:rounded-b-none",
        )}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/20 md:hidden" />
        <div className="border-b border-white/10 px-4 py-3 pr-12 text-center">
          <DialogTitle>Comments</DialogTitle>
          <DialogDescription className="sr-only">Comments on this post</DialogDescription>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {error ? <p className="px-4 pt-3 text-xs text-destructive">{error}</p> : null}
          {loading ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">Loading comments…</p>
          ) : error && comments.length === 0 ? null : (
            <>
              {commentCount > comments.length ? (
                <p className="px-4 pt-3 text-center text-xs text-muted-foreground">
                  Showing the latest {comments.length} comments
                </p>
              ) : null}
              <CommentList comments={comments} pendingId={pendingId} onDelete={onDelete} />
            </>
          )}
        </div>
        <CommentComposer
          pending={pending}
          autoFocus={open && focusComposer}
          inputId={inputId}
          inputRef={inputRef}
          onSubmit={onSubmit}
        />
      </DialogContent>
    </Dialog>
  );
}
