/**
 * Racer colours: one for each racer in a race (4 at most), by their spot in it. Blue, lime, orchid and caramel keep
 * clear of the theme colours, which all mean something already. Colour-blind viewers can tell them apart too.
 */
const RACER_COLORS = ["#4D7DFF", "#C6F135", "#F08AF0", "#B5835A"];
export const racerColor = (heat: { racers: { id: string }[] }, id: string) => RACER_COLORS[heat.racers.findIndex((r) => r.id === id) % RACER_COLORS.length];
