import { Skeleton } from "@/components/ui";

/** Shown at once while a product page loads, in its own shape. */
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
      <main className="flex-1 w-full max-w-[1120px] mx-auto px-5 pt-8 md:pt-12 pb-24 space-y-8">
        <span role="status" className="sr-only">
          Loading the product…
        </span>
        <Skeleton className="h-4 w-64" />
        <div className="grid gap-10 md:grid-cols-2 md:items-start">
          <Skeleton className="aspect-[16/10] rounded-3xl" />
          <div className="space-y-5">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-10 w-full max-w-[420px]" />
            <Skeleton className="h-10 w-full max-w-[420px]" />
          </div>
        </div>
      </main>
    </div>
  );
}
