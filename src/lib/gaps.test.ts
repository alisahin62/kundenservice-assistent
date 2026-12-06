import { describe, expect, it } from "vitest";
import { cosine, groupBySimilarity, pairScores } from "./gaps";

const item = (vector: number[], data: string) => ({ vector, data });

describe("groupBySimilarity", () => {
  it("fasst ähnliche Fragen zusammen und sortiert große Gruppen nach vorn", () => {
    const groups = groupBySimilarity(
      [
        item([1, 0, 0], "WLAN?"),
        item([0, 1, 0], "Parken?"),
        item([0.1, 1, 0], "Parkplatz?"),
        item([0, 0.95, 0.1], "Wo parken?"),
      ],
      0.8,
    );
    expect(groups.map((g) => g.members)).toEqual([["Parken?", "Parkplatz?", "Wo parken?"], ["WLAN?"]]);
  });

  it("wählt als Vertreter die Frage nahe der Mitte", () => {
    const [group] = groupBySimilarity([item([1, 0.3], "a"), item([1, 0], "b"), item([1, -0.3], "c")], 0.5);
    expect(group.representative).toBe("b");
  });

  it("bildet bei hoher Schwelle lauter Einzelgruppen", () => {
    expect(groupBySimilarity([item([1, 0], "a"), item([1, 0.2], "b")], 0.999)).toHaveLength(2);
  });

  it("kommt mit leeren Eingaben zurecht", () => {
    expect(groupBySimilarity([])).toEqual([]);
  });
});

describe("cosine", () => {
  it("ist unabhängig von der Länge der Vektoren", () => {
    expect(cosine([2, 0], [5, 0])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 3])).toBeCloseTo(0);
  });
});

describe("pairScores", () => {
  it("misst, wie gut die Gruppen zu den Themen passen", () => {
    expect(pairScores([0, 0, 1], ["a", "a", "b"])).toEqual({ precision: 1, recall: 1, f1: 1 });
    // a und b in einer Gruppe: ein falsches Paar von dreien
    expect(pairScores([0, 0, 0], ["a", "a", "b"]).precision).toBeCloseTo(1 / 3);
    // alles einzeln: das Paar a/a fehlt
    expect(pairScores([0, 1, 2], ["a", "a", "b"]).recall).toBe(0);
  });
});
