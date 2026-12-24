"use client";
import { Shell } from "@/components/Shell";
import { Bracket } from "@/components/Bracket";
import { Empty } from "@/components/ui";
import { useBoard } from "@/lib/client";

export default function BracketPage() {
  const { data: board } = useBoard();
  return (
    <Shell>
      <h1 className="sr-only">Bracket</h1>
      {!board ? null : board.rounds.length === 0 ? (
        <div className="p-4"><Empty>The bracket appears once Round 1 is published.</Empty></div>
      ) : (
        <Bracket board={board} links />
      )}
    </Shell>
  );
}

