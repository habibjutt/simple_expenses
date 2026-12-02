"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "./Icon";
import type { LaunchAction } from "@/lib/launch";

const KEY = (id: string) => `fixpenses-announcement-dismissed:${id}`;

type Props = { id: string; message: string; actions: LaunchAction[] };

export default function AnnouncementBar({ id, message, actions }: Props) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY(id)) === "1") setDismissed(true);
    } catch {}
  }, [id]);

  if (dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(KEY(id), "1");
    } catch {}
    // The button disappears: keep keyboard users in place
    document.getElementById("site-brand")?.focus();
  };

  return (
    <div className="hp-focus hp-focus-night bg-hp-bar text-[13px] font-bold text-[#e4f1e7]" id="announcement">
      <div className="hp-shell relative flex min-h-11 items-center justify-center gap-2 px-[42px] max-[690px]:min-h-12 max-[690px]:justify-start max-[690px]:gap-0 max-[690px]:py-[5px] max-[690px]:pr-[43px] max-[690px]:pl-0">
        <Icon name="phone" className="size-[17px] max-[690px]:hidden" />
        <p className="max-[690px]:text-[11px] max-[690px]:leading-[1.3]">
          <span>{message}</span>
          {actions.map((a) => (
            <Link
              key={a.label}
              href={a.href}
              {...(a.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="ml-[7px] inline-flex min-h-11 items-center gap-[3px] text-[#c2efae] underline underline-offset-[3px] hover:text-white max-[690px]:relative max-[690px]:ml-1 max-[690px]:min-h-0 max-[690px]:after:absolute max-[690px]:after:inset-y-0 max-[690px]:after:left-0 max-[690px]:after:right-11 max-[690px]:after:content-['']"
            >
              {a.label}
              <Icon name="arrow" className="size-[17px]" />
            </Link>
          ))}
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss announcement"
          className="absolute right-0 grid size-11 place-items-center rounded-lg hover:bg-white/10"
        >
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}
