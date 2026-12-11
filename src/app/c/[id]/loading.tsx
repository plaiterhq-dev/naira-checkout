import { CardSkeleton, Logo, TopBar } from "@/components/ui";

/** Shown at once while the checkout loads. */
export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="top-progress" />
      <TopBar>
        <Logo />
      </TopBar>
      <main className="flex-1 w-full max-w-[764px] mx-auto px-5 pt-16 pb-24">
        <CardSkeleton label="Loading the payment" />
      </main>
    </div>
  );
}
