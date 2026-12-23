/** Things worth checking in the tree: gaps, and dates that can't be right. Pure function. */
export type QPerson = {
  id: string;
  sex: string;
  living: boolean;
  birthYear: number | null;
  deathYear: number | null;
  fatherId: string | null;
  motherId: string | null;
  parentIds: string[];
  /** parents by birth only; adoptive and step parents can be any age */
  birthParentIds: string[];
  linked: boolean;
};
export type Finding = { personId: string; detail?: string; otherId?: string };
export type Group = { key: string; title: string; kind: "error" | "gap"; items: Finding[] };

export function checkTree(people: QPerson[]): Group[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  const g: Record<string, Group> = {};
  const add = (key: string, title: string, kind: Group["kind"], item: Finding) => {
    (g[key] ||= { key, title, kind, items: [] }).items.push(item);
  };
  for (const p of people) {
    if (p.birthYear && p.deathYear && p.deathYear < p.birthYear) {
      add("diedBeforeBorn", "Died before they were born", "error", { personId: p.id, detail: `born ${p.birthYear}, died ${p.deathYear}` });
    } else if (p.birthYear && p.deathYear && p.deathYear - p.birthYear > 110) {
      add("tooOld", "Lived more than 110 years", "error", { personId: p.id, detail: `${p.deathYear - p.birthYear} years` });
    }
    for (const pid of p.birthParentIds) {
      const q = byId.get(pid);
      if (!q || !p.birthYear) continue;
      if (q.birthYear) {
        const age = p.birthYear - q.birthYear;
        if (age < 0) {
          add("bornBeforeParent", "Born before a parent", "error", { personId: p.id, otherId: q.id, detail: `born ${p.birthYear}, parent born ${q.birthYear}` });
        } else if (age < 13) {
          add("youngParent", "Parent under 13", "error", { personId: p.id, otherId: q.id, detail: `parent was about ${age}` });
        } else if (q.id === p.motherId && q.sex === "F" && age > 55) {
          add("oldMother", "Mother over 55", "error", { personId: p.id, otherId: q.id, detail: `mother was about ${age}` });
        }
      }
      // Years only, so allow a year: a father can die before the birth.
      if (q.deathYear && p.birthYear > q.deathYear + (q.sex === "F" ? 0 : 1)) {
        add("bornAfterParentDied", "Born after a parent died", "error", { personId: p.id, otherId: q.id, detail: `born ${p.birthYear}, parent died ${q.deathYear}` });
      }
    }
    if (!p.linked) add("alone", "Not linked to anyone", "gap", { personId: p.id });
    else if (!p.parentIds.length) add("noParents", "No parents recorded", "gap", { personId: p.id });
    if (!p.birthYear) add("noBirth", "No birth date", "gap", { personId: p.id });
    if (!p.living && !p.deathYear) add("noDeath", "Deceased, with no death date", "gap", { personId: p.id });
    if (p.sex === "U") add("noSex", "Sex not recorded", "gap", { personId: p.id });
  }
  const order = [
    "diedBeforeBorn", "bornBeforeParent", "bornAfterParentDied", "youngParent", "oldMother", "tooOld",
    "alone", "noBirth", "noDeath", "noParents", "noSex",
  ];
  return order.filter((k) => g[k]).map((k) => g[k]);
}
