// The comments page: what people thought of the night, and who donated when they
// cashed out, newest first. Private comments leave the server only for Dylan and
// whoever wrote them; other admins never get them.
import { getAuthEmail, isAdminEmail } from "./auth";
import type { User } from "@/generated/prisma/client";
import { prisma } from "./db";
import { loadShownNames } from "./shownNameDb";
import { photoUrl } from "./state";

export type Comments = Awaited<ReturnType<typeof getComments>>;
export type CommentItem = Comments["items"][number];

const MAX = 1000;

/** Dylan is whoever ADMIN_EMAILS names. Admins and marshals made in the app aren't on it. */
export async function isDylan(user: User): Promise<boolean> {
  // Asking Clerk is slow, so only for an admin whose email was never saved.
  return isAdminEmail(user.email ?? (user.role === "ADMIN" ? await getAuthEmail() : null));
}

export async function getComments(viewer: { id: string; isDylan: boolean } | null, limit = 50) {
  const take = Math.min(MAX, Math.max(1, Math.floor(limit) || 50));
  const mine = viewer ? [{ userId: viewer.id }] : [];
  const newest = { orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }], take: take + 1, include: { user: { select: { id: true, displayName: true, chosenName: true, photoVersion: true } } } };
  const [comments, donations, names] = await Promise.all([
    prisma.comment.findMany({ where: viewer?.isDylan ? {} : { OR: [{ private: false }, ...mine] }, ...newest }),
    prisma.cashOut.findMany({ where: { donateCents: { gt: 0 } }, ...newest }),
    loadShownNames(),
  ]);
  const person = (u: { id: string; displayName: string; chosenName: string | null; photoVersion: number }) => ({ id: u.id, name: names.person(u), photo: photoUrl(u) });
  const all = [
    ...comments.map((c) => ({ id: c.id, user: person(c.user), at: c.createdAt, text: c.text as string | null, private: c.private, donatedCents: 0, mine: c.userId === viewer?.id })),
    ...donations.map((d) => ({ id: d.id, user: person(d.user), at: d.createdAt, text: null, private: false, donatedCents: d.donateCents, mine: d.userId === viewer?.id })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return { items: all.slice(0, take), more: all.length > take };
}
