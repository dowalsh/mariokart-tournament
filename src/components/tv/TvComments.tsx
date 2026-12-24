import { Avatar } from "@/components/ui";
import type { CommentItem } from "@/lib/comments";
import { euro } from "@/lib/format";
import { Roll } from "./Roll";

/** What people said about the night and donated when they cashed out, newest first. Public comments only. */
export function TvComments({ items, on }: { items: CommentItem[]; on: boolean }) {
  return (
    <div className="flex h-full flex-col">
      <h1 className="shrink-0 pb-3 text-center font-display text-5xl italic text-gold [text-shadow:4px_4px_0_#FF3D8B]">HOW WAS MK26?</h1>
      <Roll version={items.map((i) => i.id).join()} speed={36} on={on} always>
        {items.map((i) => (
          <div key={i.id} className="flex gap-3.5 pb-5">
            <Avatar user={i.user} size={56} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xl font-extrabold leading-tight">{i.user.name}</div>
              <p className={`mt-1.5 w-fit max-w-full whitespace-pre-wrap break-words rounded-2xl rounded-tl-none px-4 py-2.5 text-2xl leading-snug ${i.donatedCents > 0 ? "bg-pink font-bold text-bg" : "bg-line"}`}>
                {i.donatedCents > 0 ? <>Donated <span className="font-display">{euro(i.donatedCents)}</span> to charity 💛</> : i.text}
              </p>
            </div>
          </div>
        ))}
      </Roll>
    </div>
  );
}
