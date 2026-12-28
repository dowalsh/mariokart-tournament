/** Racer colours: one for each racer in a race (4 at most), by their spot in it. The app's own cyan, pink, violet and orange. */
const RACER_COLORS = ["#3DE0FF", "#FF3D8B", "#A98BFF", "#FF9A55"];
export const racerColor = (heat: { racers: { id: string }[] }, id: string) => RACER_COLORS[heat.racers.findIndex((r) => r.id === id) % RACER_COLORS.length];
