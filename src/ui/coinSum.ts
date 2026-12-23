// How a sum of coins is written, everywhere in the interface: whole, its thousands marked ("99,112", never "99112").
// The one place the form is decided: `Coins` (./Coins.tsx), a foot's button (./Foot.tsx), the purse at the top, a
// chip, a tag and a count on its way up all write through it (./coinSum.test.ts reads the sources: no number is
// formatted by hand).
// Nothing of React or the farm in it, so the farm's words (a day's gift) and the design lab can use it too.

/** A sum of coins as the interface writes it: 99112 → "99,112". */
export const coinSum = (n: number) => Math.round(n).toLocaleString('en-US')

/** The same in words: "1 coin", "4,000 coins". */
export const coinWords = (n: number) => `${coinSum(n)} ${Math.round(n) === 1 ? 'coin' : 'coins'}`
