import { Logo, Skeleton, TopBar } from "@/components/ui";

/** Shown at once while the store loads. */
export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="top-progress" />
      <TopBar>
        <Logo />
      </TopBar>
      <main className="flex-1 w-full max-w-[1000px] mx-auto px-5 pt-16 pb-24 space-y-10">
        <span role="status" className="sr-only">
          Loading the store…
        </span>
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-4 w-72 max-w-[60vw]" />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl border border-line bg-side overflow-hidden">
              <Skeleton className="aspect-[16/10] rounded-none" />
              <div className="p-5 space-y-3">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
