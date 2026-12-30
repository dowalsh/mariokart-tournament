-- What each tournament raised for charity, for the post-season front page. Null = not known.
ALTER TABLE "PastTournament" ADD COLUMN "raisedCents" INTEGER;
