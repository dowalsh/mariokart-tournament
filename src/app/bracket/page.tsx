"use client";
import { Shell } from "@/components/Shell";
import { BracketPager } from "@/components/BracketPager";
import { NextRound } from "@/components/admin/Rounds";
import { StaffBox, useAdminData } from "@/components/Staff";
import { Empty } from "@/components/ui";
import { useBoard } from "@/lib/client";

export default function BracketPage() {
  const { data: board } = useBoard();
  const { data: admin } = useAdminData();
  return (
    <Shell>
      <h1 className="sr-only">Bracket</h1>
      {admin && (
        <StaffBox role="ADMIN" title={admin.rounds.some((r) => r.status === "DRAFT") ? "Draft to publish" : admin.rounds.length ? "Manage rounds" : "Draw Round 1"} fold className="mx-4 mt-3">
          <NextRound data={admin} />
        </StaffBox>
      )}
      {!board ? null : board.rounds.length === 0 ? (
        <div className="p-4"><Empty>The bracket appears once Round 1 is published.</Empty></div>
      ) : (
        <BracketPager board={board} />
      )}
    </Shell>
  );
}

