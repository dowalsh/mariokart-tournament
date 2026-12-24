"use client";
import { useState } from "react";
import { Btn, LinkBtn, Loading, usePending } from "@/components/Btn";
import { CashOut } from "@/components/CashOut";
import { Shell } from "@/components/Shell";
import { quiet, run, StaffBox, useStaff } from "@/components/Staff";
import { AvatarLink, Empty, NameLink, FoldArrow } from "@/components/ui";
import { useBoard, useComments, useMe } from "@/lib/client";
import type { CommentItem } from "@/lib/comments";
import { COMMENT_MAX, euro, timeIE } from "@/lib/format";

const PAGE = 50;

/** The end of the night: cash out, say how it went, and see what everyone else said and donated. */
export default function CommentsPage() {
  const [limit, setLimit] = useState(PAGE);
  const { data } = useComments(limit);
  return (
    <Shell>
      <div className="px-4 pt-4 empty:hidden"><CashOut /></div>
      <h1 className="hud-title px-4 pt-4 text-[26px] leading-tight">HOW WAS MK26?</h1>
      <div className="flex flex-col gap-5 p-4">
        <Write />
        {!data ? (
          <Loading />
        ) : !data.items.length ? (
          <Empty>No comments yet. Be the first!</Empty>
        ) : (
          <ul className="flex flex-col gap-4">{data.items.map((i) => <Post key={i.id} item={i} />)}</ul>
        )}
        {data?.more && <Btn className="btn-ghost w-full" onClick={() => setLimit(limit + PAGE)}>Show older</Btn>}
      </div>
    </Shell>
  );
}

function Write() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const [text, setText] = useState("");
  const [priv, setPriv] = useState(false);
  const [sending, send] = usePending();
  if (!board || !me) return null;
  if (board.event.status !== "NIGHT_OVER") return <p className="text-sm text-muted">Comments open when the night is over.</p>;
  if (!me.me) return <LinkBtn href="/join" className="btn-gold">Join to comment</LinkBtn>;
  if (me.me.user.status !== "APPROVED") return null;
  return (
    <form
      className="rounded-2xl bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        send(() => quiet(run("comment", { text, private: priv }, priv ? "Sent to Dylan" : "Comment posted").then(() => { setText(""); setPriv(false); })));
      }}
    >
      <label className="label" htmlFor="comment">YOUR COMMENT</label>
      <textarea
        id="comment"
        className="input mt-1 h-auto min-h-[88px] resize-none py-2.5"
        rows={3}
        maxLength={COMMENT_MAX}
        placeholder="Best bit? What should change next year?"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-3 flex items-center justify-between gap-3">
        <label className="flex min-h-11 items-center gap-2.5 text-sm font-bold">
          <input type="checkbox" className="h-5 w-5 accent-[#FFD23D]" checked={priv} onChange={(e) => setPriv(e.target.checked)} />
          Private to Dylan
        </label>
        <Btn className="btn-gold shrink-0" busy={sending} disabled={!text.trim()}>{priv ? "Send" : "Post"}</Btn>
      </div>
    </form>
  );
}

function Post({ item }: { item: CommentItem }) {
  const { admin } = useStaff();
  const [tools, setTools] = useState(false);
  const remove = () => quiet(run("deleteComment", { id: item.id }, "Comment deleted"));
  return (
    <li className="flex gap-2.5">
      <AvatarLink user={item.user} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <NameLink user={item.user} className="truncate text-sm font-extrabold" />
          <span className="shrink-0 text-[11px] text-muted">{timeIE(item.at)}</span>
        </div>
        {item.donatedCents > 0 && (
          <p className="mt-1 w-fit rounded-xl rounded-tl-none bg-pink px-3 py-2 text-[15px] font-bold text-bg">
            Donated <span className="font-display">{euro(item.donatedCents)}</span> to charity 💛
          </p>
        )}
        {item.text && (
          <p className={`mt-1 w-fit max-w-full whitespace-pre-wrap break-words rounded-xl rounded-tl-none px-3 py-2 text-[15px] ${item.private ? "border-2 border-dashed border-line" : "bg-cardhi"}`}>{item.text}</p>
        )}
        {item.private && <p className="mt-1 text-[11px] font-bold text-muted">🔒 {item.mine ? "Only you and Dylan can see this" : "Private to you"}</p>}
        {item.text && item.mine && <Btn className="-ml-2 px-2 py-1.5 text-[11px] font-bold text-muted underline" onClick={remove}>Delete</Btn>}
        {item.text && !item.mine && admin && (
          <>
            <button type="button" aria-expanded={tools} onClick={() => setTools(!tools)} className="-ml-2 px-2 py-1.5 text-[11px] font-extrabold text-violet">ADMIN <FoldArrow open={tools} className="ml-0.5" /></button>
            {tools && <StaffBox role="ADMIN"><Btn className="btn-staff-ghost h-9 text-sm" onClick={remove}>Delete comment</Btn></StaffBox>}
          </>
        )}
      </div>
    </li>
  );
}
