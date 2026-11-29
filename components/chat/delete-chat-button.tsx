"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function DeleteChatButton({
  characterId,
  name,
  canStartNew,
}: {
  characterId: string;
  name: string;
  /** false = 비활성·Coming soon 캐릭터라 지우면 다시 시작할 수 없음 */
  canStartNew: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deleteChat() {
    setPending(true);
    setError(null);
    const res = await fetch(`/api/me/chats/${characterId}`, { method: "DELETE" }).catch(() => null);
    // 404 = 이미 없는 방 (다른 탭에서 삭제 등) → 삭제된 것으로 본다
    if (!res || (!res.ok && res.status !== 404)) {
      setPending(false);
      setError("Couldn't delete this chat. Please try again.");
      return;
    }
    // 이 페이지에 머물면 채팅방이 다시 만들어지므로 목록으로 이동 후 사이드바 갱신
    router.replace("/chats");
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Delete chat with ${name}`}
        title="Delete chat"
        className="grid size-9 cursor-pointer place-items-center rounded-[10px] border border-border bg-background text-muted-foreground hover:border-destructive/50 hover:text-destructive"
      >
        <Trash2 className="size-4" />
      </button>

      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="gap-4 p-6 sm:max-w-sm" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Delete chat with {name}?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              All messages, photos, affection and unlocked scenes will be permanently deleted. This
              can&apos;t be undone.
              {!canStartNew && (
                <>
                  {" "}
                  {name} isn&apos;t available right now, so you won&apos;t be able to start a new
                  chat.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className="mx-0 mb-0 flex-row border-0 bg-transparent p-0">
            <Button
              variant="outline"
              size="lg"
              className="h-11 flex-1"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="lg"
              className="h-11 flex-1 bg-destructive text-white hover:bg-destructive/90"
              disabled={pending}
              onClick={deleteChat}
            >
              {pending && <Loader2 className="animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
