import { Skeleton } from "@/components/ui";

/** Shown at once while the store loads, in the shape of its header and hero. */
export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="top-progress" />
      <header className="border-b border-line">
        <div className="mx-auto w-full max-w-[1120px] h-[70px] px-5 flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-4 w-32" />
        </div>
      </header>
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-5 pt-14 md:pt-20 pb-24 space-y-20">
        <span role="status" className="sr-only">
          Loading the store…
        </span>
        <div className="grid gap-10 md:grid-cols-2 md:items-center">
          <div className="space-y-5">
            <Skeleton className="h-8 w-56 rounded-full" />
            <Skeleton className="h-14 w-3/4" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-2/3" />
            <div className="flex gap-3">
              <Skeleton className="h-11 w-36" />
              <Skeleton className="h-11 w-40" />
            </div>
          </div>
          <Skeleton className="aspect-[4/3] rounded-3xl" />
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
