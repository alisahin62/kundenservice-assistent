// Bericht über Wissenslücken (DECISIONS.md 051): Fragen, auf die eine Übergabe folgte, nach Ähnlichkeit gruppiert.
// Verfahren: Average Linkage. Jede Frage beginnt als eigene Gruppe; die zwei Gruppen mit der höchsten
// mittleren Ähnlichkeit werden zusammengelegt, bis keine mehr über der Schwelle liegt. Unabhängig von der
// Reihenfolge und auf den Testfragen deutlich besser als eine einfache Zuordnung zur ähnlichsten Gruppe.

/** Gemessen mit eval/gap-questions.json (npm run eval:gaps), Ergebnisse in eval/GAP_RESULTS.md. */
export const DEFAULT_GAP_THRESHOLD = 0.63;

export interface GapItem<T> {
  vector: number[];
  data: T;
}

export interface GapGroup<T> {
  /** Die Frage, die den anderen der Gruppe im Mittel am ähnlichsten ist. */
  representative: T;
  members: T[];
}

function normalize(v: number[]): number[] {
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
}

const dot = (a: number[], b: number[]) => a.reduce((sum, x, i) => sum + x * b[i], 0);

/** Kosinus-Ähnlichkeit zwischen zwei Vektoren. */
export function cosine(a: number[], b: number[]): number {
  return dot(normalize(a), normalize(b));
}

/** Gruppiert ähnliche Einträge; größte Gruppen zuerst. Für einige hundert Fragen schnell genug. */
export function groupBySimilarity<T>(items: GapItem<T>[], threshold = DEFAULT_GAP_THRESHOLD): GapGroup<T>[] {
  const vectors = items.map((i) => normalize(i.vector));
  const sim = vectors.map((a) => vectors.map((b) => dot(a, b)));
  const meanSim = (a: number[], b: number[]) =>
    a.reduce((sum, i) => sum + b.reduce((s, j) => s + sim[i][j], 0), 0) / (a.length * b.length);

  const clusters = items.map((_, i) => [i]);
  for (;;) {
    let best = -Infinity;
    let bi = -1;
    let bj = -1;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const s = meanSim(clusters[i], clusters[j]);
        if (s > best) [best, bi, bj] = [s, i, j];
      }
    }
    if (best < threshold) break;
    clusters[bi] = [...clusters[bi], ...clusters[bj]];
    clusters.splice(bj, 1);
  }

  return clusters
    .map((c) => {
      const rep = c.reduce((a, b) => (meanSim([b], c) > meanSim([a], c) ? b : a));
      return { representative: items[rep].data, members: c.map((i) => items[i].data) };
    })
    .sort((a, b) => b.members.length - a.members.length);
}

/** Paarweise Precision, Recall und F1 einer Gruppierung gegen Themen-Labels (für die Messung der Schwelle). */
export function pairScores(predicted: number[], labels: string[]): { precision: number; recall: number; f1: number } {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) {
      const samePred = predicted[i] === predicted[j];
      const sameLabel = labels[i] === labels[j];
      if (samePred && sameLabel) tp++;
      else if (samePred) fp++;
      else if (sameLabel) fn++;
    }
  }
  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp + fn ? tp / (tp + fn) : 1;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { precision, recall, f1 };
}
