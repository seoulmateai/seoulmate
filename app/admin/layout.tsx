import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Admin · seoulmate",
  robots: { index: false, follow: false },
};

// 관리자 화면 공통 틀. 권한 확인은 각 페이지·데이터 조회·Server Action에서 한다
// (레이아웃은 클라이언트 이동 때 다시 렌더링되지 않으므로 여기서만 막으면 안 됨).
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh w-full flex-col bg-background">
      <header className="border-b border-white/10">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-6 px-4">
          <Link href="/admin/characters" className="text-sm font-extrabold tracking-tight">
            seoulmate <span className="text-coral">admin</span>
          </Link>
          <nav className="flex gap-4 text-sm text-muted-foreground">
            <Link href="/admin/characters" className="hover:text-foreground">
              캐릭터
            </Link>
          </nav>
          <Link href="/" className="ml-auto text-xs text-muted-foreground hover:text-foreground">
            사이트로 →
          </Link>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-6 pb-0">{children}</main>
    </div>
  );
}
