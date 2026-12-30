-- What each tournament raised for charity, for the post-season front page. Null = it did not raise money that year.
ALTER TABLE "PastTournament" ADD COLUMN "raisedCents" INTEGER;
