export const MODE_KEY = "mk-mode";

/** Runs before the page is drawn, so someone coming back in post-season never sees a flash of race season. */
export const MODE_SCRIPT = `try{document.documentElement.dataset.mode=localStorage.getItem("${MODE_KEY}")||""}catch(e){}`;
