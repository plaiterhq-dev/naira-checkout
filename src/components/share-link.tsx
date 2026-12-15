"use client";

import { useFlash } from "@/lib/use-flash";
import { button, IconCheck, IconCopy } from "./ui";

/** The full address for a path on this site, as the visitor sees it. */
const full = (path: string) => (typeof window === "undefined" ? path : new URL(path, window.location.origin).toString());

/** Copies a link to the clipboard and says so for a moment. When the clipboard is blocked, shows the link to copy by hand. */
export function CopyLinkButton({
  path,
  label = "Copy link",
  className = button.ghost,
}: {
  path: string;
  label?: string;
  className?: string;
}) {
  const [done, setDone] = useFlash<boolean>(false, 1800);
  async function copy() {
    const url = full(path);
    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  }
  return (
    <button type="button" onClick={copy} className={`${className} whitespace-nowrap [&_svg]:shrink-0`}>
      {done ? <IconCheck /> : <IconCopy />}
      <span>{done ? "Copied" : label}</span>
      <span role="status" className="sr-only">
        {done ? "Link copied" : ""}
      </span>
    </button>
  );
}

/** Opens the phone's share sheet where there is one; otherwise copies the link. */
export function ShareLinkButton({
  path,
  title,
  compact = false,
  className = button.ghost,
}: {
  path: string;
  title: string;
  /** Icon only on phones. */
  compact?: boolean;
  className?: string;
}) {
  const [done, setDone] = useFlash<boolean>(false, 1800);
  async function share() {
    const url = full(path);
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // Closing the share sheet is not an error.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setDone(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  }
  return (
    <button type="button" onClick={share} className={`${className} whitespace-nowrap [&_svg]:shrink-0`} aria-label={compact ? "Share this store" : undefined}>
      {done ? <IconCheck /> : <IconShare />}
      <span className={compact ? "hidden sm:inline" : undefined}>{done ? "Link copied" : "Share"}</span>
      <span role="status" className="sr-only">
        {done ? "Link copied" : ""}
      </span>
    </button>
  );
}

function IconShare() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12 M7 8l5-5 5 5 M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}
