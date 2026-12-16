import { router } from 'expo-router';

// Going back returns to where you were on the page, not the top.
// Each page remembers how far down it was scrolled; a back button asks the
// page it returns to to pick up from there. Tapping a tab starts at the top.

const offsets = new Map<string, number>();
let restoreNext: string | null = null;

const keyOf = (href: string) => href.split(/[?#]/)[0];
const history: string[] = [];

// Pages note themselves as they open, so a plain "back" knows where it lands.
export function notePage(key: string) {
  if (history[history.length - 1] !== key) history.push(key);
  if (history.length > 30) history.shift();
}

export function rememberScroll(key: string, y: number) {
  offsets.set(key, y);
}

// The saved position for this page, if we arrived here by going back.
export function takeRestore(key: string): number | undefined {
  if (restoreNext !== key) return undefined;
  restoreNext = null;
  return offsets.get(key);
}


// Back to the page we came from, at the point we left it.
// `href` is where to go when there's no history (e.g. a fresh app open).
export function goBack(href: string) {
  restoreNext = keyOf(href);
  router.navigate(href as never);
}

// Back to whichever page came before this one (e.g. the inbox or a calendar).
export function goBackInHistory(fallback: string) {
  const prev = history[history.length - 2];
  if (router.canGoBack() && prev) {
    history.pop();
    restoreNext = prev;
    router.back();
  } else goBack(fallback);
}
