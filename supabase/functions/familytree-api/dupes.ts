/** Possible duplicates: same surname, similar given name, birth years close or unknown. Pure functions. */
export type DupePerson = {
  id: string;
  givenNames: string;
  surname: string;
  birthSurname?: string | null;
  nickname?: string | null;
  sex?: string | null;
  birthYear?: number | null;
  deathYear?: number | null;
};

export function fold(s: unknown) {
  return String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, "").trim();
}

function distance(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

// Short forms that share too few letters with the full name to be caught by spelling.
const SAME_NAME = [
  "thomas tom tommy tomas", "william bill billy will willie liam", "john jack johnny sean", "james jim jimmy jamie seamus",
  "michael mick mike micheal mikey", "patrick pat paddy padraig", "robert bob bobby rob", "richard dick rick", "edward ned ted eddie",
  "charles charlie chas", "henry harry", "joseph joe", "daniel dan danny", "margaret maggie peg peggy meg mairead greta",
  "mary molly maire polly may", "elizabeth eliza lizzie liz betty bess lily", "catherine katherine kathleen kate kitty kathy cathy cait",
  "bridget brigid bridie biddy bride delia", "anne ann annie anna nan nancy aine", "ellen helen nellie nell eileen",
  "johanna hannah joan josie", "sarah sally sadie", "julia sheila", "honora nora norah hanora",
].map((s) => new Set(s.split(" ")));

function similarWord(a: string, b: string) {
  if (!a || !b) return false;
  if (a === b || SAME_NAME.some((s) => s.has(a) && s.has(b))) return true;
  const short = Math.min(a.length, b.length);
  // Initials and shortened names: "J" and "John", "Cath" and "Catherine".
  if ((short === 1 || short >= 3) && (a.startsWith(b) || b.startsWith(a))) return true;
  return short >= 5 && distance(a, b) <= 1;
}

function surnames(p: DupePerson) {
  return [fold(p.surname).replace(/ /g, ""), fold(p.birthSurname).replace(/ /g, "")].filter(Boolean);
}

function givens(p: DupePerson) {
  return [fold(p.givenNames).split(/\s+/)[0], fold(p.nickname).split(/\s+/)[0]].filter(Boolean);
}

export function isPossibleMatch(a: DupePerson, b: DupePerson) {
  const sa = surnames(a);
  const sb = surnames(b);
  const surnameOk = sa.length && sb.length ? sa.some((x) => sb.includes(x)) : !sa.length && !sb.length;
  if (!surnameOk) return false;
  if (!givens(a).some((x) => givens(b).some((y) => similarWord(x, y)))) return false;
  if (fold(a.givenNames) === "unknown" || fold(b.givenNames) === "unknown") return false;
  if (a.sex && b.sex && a.sex !== "U" && b.sex !== "U" && a.sex !== b.sex) return false;
  if (a.birthYear && b.birthYear && Math.abs(a.birthYear - b.birthYear) > 2) return false;
  if (a.deathYear && b.deathYear && Math.abs(a.deathYear - b.deathYear) > 2) return false;
  // One died before the other was born.
  if (a.deathYear && b.birthYear && a.deathYear < b.birthYear) return false;
  if (b.deathYear && a.birthYear && b.deathYear < a.birthYear) return false;
  return true;
}

export const pairKey = (a: string, b: string) => [a, b].sort().join("|");

/** `related` says two people can't be one: a parent and child, or partners. */
export function findPairs(
  people: DupePerson[],
  ignored: Set<string>,
  related: (a: string, b: string) => boolean,
) {
  const out: { a: DupePerson; b: DupePerson; sure: boolean }[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const a = people[i];
      const b = people[j];
      if (!isPossibleMatch(a, b) || ignored.has(pairKey(a.id, b.id)) || related(a.id, b.id)) continue;
      out.push({ a, b, sure: !!(a.birthYear && b.birthYear) });
    }
  }
  return out.sort((x, y) => Number(y.sure) - Number(x.sure));
}
