import { NextResponse } from "next/server";
import { getAuthEmail, getAuthIdentity, getAuthName, getViewer, isAdminEmail } from "@/lib/auth";
import { isDylan } from "@/lib/comments";
import * as E from "@/lib/engine";
import { handlePastContest } from "@/lib/past";
import { invalidatePublicState } from "@/lib/state";

export const dynamic = "force-dynamic";

// One RPC endpoint for every write. Permission checks live in lib/engine.ts.
export async function POST(req: Request) {
  const body = (await req.json()) as Record<string, any>;
  try {
    const ident = await getAuthIdentity();
    if (!ident) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    if (body.type === "join") {
      const email = await getAuthEmail();
      // The name comes from the Clerk account when it has one; the typed name is only a fallback.
      const clerkName = await getAuthName();
      const input = { ...body.input, displayName: clerkName ?? body.input?.displayName ?? "" };
      const user = await E.join(ident.clerkId, email, input, isAdminEmail(email));
      invalidatePublicState();
      return NextResponse.json({ ok: true, userId: user.id });
    }
    const a = await getViewer();
    if (!a) return NextResponse.json({ error: "Finish signing up first." }, { status: 403 });
    let result: unknown = null;
    switch (body.type) {
      case "photo": await E.updatePhoto(a, body.photoData ?? null); break;
      case "chosenName": await E.setChosenName(a, body.name == null ? null : String(body.name), body.userId ? String(body.userId) : undefined); break;
      case "approveSignup": await E.approveSignup(a, body.userId, body.racer, typeof body.marshal === "boolean" ? body.marshal : undefined); break;
      case "rejectSignup": await E.rejectSignup(a, body.userId); break;
      case "undoReject": await E.undoReject(a, String(body.userId ?? "")); break;
      case "matchRacer": await E.matchRacer(a, body.userId, body.entryId ?? null); break;
      case "setRacer": await E.setRacer(a, body.userId, !!body.isRacer); break;
      case "addRacer": result = await E.addRacer(a, String(body.name ?? "")); break;
      case "updateRacer": await E.updateRacer(a, body.id, { name: body.name, racing: body.racing }); break;
      case "setKartIq": result = await E.setKartIq(a, String(body.id ?? ""), body.kartIq ?? null); break;
      case "setOddsRating": result = await E.setOddsRating(a, String(body.id ?? ""), body.oddsRating, body.inDraft === true); break;
      case "customRace": result = await E.createCustomRace(a, body.input); break;
      case "callOffRace": result = await E.callOffRace(a, String(body.heatId ?? "")); break;
      case "deleteRacerEntry": await E.deleteRacerEntry(a, body.id); break;
      case "requestTopUp": await E.requestTopUp(a, body.amountCents); break;
      case "topUp": await E.topUp(a, body.userId, body.amountCents, body.requestId); break;
      case "dismissTopUp": await E.dismissTopUp(a, body.requestId); break;
      case "adjust": await E.adjust(a, body.userId ?? null, body.amountCents, String(body.note ?? "")); break;
      case "setRole": await E.setRole(a, body.userId, body.role); break;
      case "settings": await E.updateSettings(a, body.settings ?? {}); break;
      case "submitTime": result = await E.submitTime(a, String(body.racerId ?? ""), String(body.time ?? "")); break;
      case "correctTime": result = await E.correctTime(a, String(body.racerId ?? ""), String(body.time ?? "")); break;
      case "handleCorrection": await E.handleCorrection(a, String(body.id ?? ""), body.approve === true); break;
      case "removeTime": await E.removeTime(a, String(body.racerId ?? "")); break;
      case "suddenDeath": await E.setUpSuddenDeath(a, String(body.track ?? "")); break;
      case "reopenSuddenDeath": await E.reopenSuddenDeath(a); break;
      case "discardSuddenDeath": await E.discardSuddenDeath(a); break;
      case "draftRound": result = await E.draftRound(a); break;
      case "saveDraft": await E.saveDraft(a, body.roundId, body.heats, body.wiis); break;
      case "addDraftHeat": await E.addDraftHeat(a, body.roundId); break;
      case "publishRound": await E.publishRound(a, body.roundId); break;
      case "cancelRound": result = await E.cancelRound(a, String(body.roundId ?? "")); break;
      case "moveRacers": result = await E.moveRacers(a, String(body.roundId ?? ""), body.heats ?? []); break;
      case "editHeat": await E.editPublishedHeat(a, body.heatId, body.racerIds); break;
      case "setWii": await E.setWii(a, body.heatId, body.slot); break;
      case "roundWiis": await E.setRoundWiis(a, body.wiis); break;
      case "swapHeatIn": await E.swapHeatIn(a, String(body.heatId ?? ""), body.slot, body.outHeatId ?? null); break;
      case "dismissWii": await E.dismissWii(a, body.slot); break;
      case "moveInQueue": await E.moveInQueue(a, body.heatId, body.dir === -1 ? -1 : 1); break;
      case "bet": result = await E.placeBet(a, body.input); break;
      case "voidBet": await E.voidBet(a, body.betId); break;
      case "refundAll": result = await E.refundAllOpen(a); break;
      case "lock": await E.lockHeat(a, body.heatId); break;
      case "unlock": await E.unlockHeat(a, body.heatId); break;
      case "freezeAll": result = await E.freezeAll(a); break;
      case "submitResult": await E.submitResult(a, body.heatId, body.order); break;
      case "vote": await E.voteResult(a, body.heatId, body.kind); break;
      case "approveResult": result = await E.approveResult(a, body.heatId); break;
      case "editResult": result = await E.editApprovedResult(a, body.heatId, body.order); break;
      case "undoResult": await E.undoResult(a, String(body.heatId ?? ""), body.approved === true); break;
      case "nightOver": await E.nightOver(a); break;
      case "setMode": await E.setMode(a, body.mode); break;
      case "startNight": await E.startNight(a); break;
      case "backToPreEvent": await E.backToPreEvent(a); break;
      case "resetNight": await E.resetNight(a, String(body.confirm ?? "")); break;
      case "startTest": result = await E.startTest(a, Number(body.racers)); break;
      case "endTest": await E.endTest(a); break;
      case "cashOut": await E.cashOut(a, body.donateCents, body.revolut); break;
      case "markPaid": await E.markPaid(a, body.cashOutId); break;
      case "deleteMessage": await E.deleteMessage(a, String(body.betId ?? "")); break;
      case "comment": await E.addComment(a, String(body.text ?? ""), body.private === true); break;
      case "deleteComment": await E.deleteComment(a, String(body.id ?? ""), await isDylan(a)); break;
      case "handlePastContest": await handlePastContest(a, String(body.id ?? "")); break;
      default: return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
    invalidatePublicState();
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    if (e instanceof E.ActionError) return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
