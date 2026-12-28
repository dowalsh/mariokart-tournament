/**
 * Racer colours: one for each racer in a race (4 at most), by their spot in it. Blue, lime, orchid and teal keep
 * clear of the theme colours, which all mean something already.
 */
const RACER_COLORS = ["#4D7DFF", "#C6F135", "#F08AF0", "#12B5A5"];
export const racerColor = (heat: { racers: { id: string }[] }, id: string) => RACER_COLORS[heat.racers.findIndex((r) => r.id === id) % RACER_COLORS.length];
