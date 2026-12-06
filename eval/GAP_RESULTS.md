# Wissenslücken: Messung der Schwelle

Modell: ollama/bge-m3. 44 Fragen, 14 Themen (eval/gap-questions.json). Erzeugt mit `npm run eval:gaps`.
Precision: Anteil der Paare in einer Gruppe, die wirklich dasselbe Thema haben. Recall: Anteil der Paare eines Themas, die in einer Gruppe landen.

| Schwelle | Gruppen | Precision | Recall | F1 |
|---|---|---|---|---|
| 0.5 | 8 | 0.25 | 0.85 | 0.39 |
| 0.55 | 13 | 0.41 | 0.80 | 0.55 |
| 0.6 | 16 | 0.67 | 0.80 | 0.73 |
| 0.62 | 17 | 0.80 | 0.80 | 0.80 |
| 0.63 | 17 | 0.80 | 0.80 | 0.80 |
| 0.64 | 17 | 0.80 | 0.80 | 0.80 |
| 0.66 | 18 | 0.79 | 0.75 | 0.77 |
| 0.7 | 24 | 0.90 | 0.47 | 0.62 |
| 0.75 | 31 | 0.88 | 0.23 | 0.37 |
| 0.8 | 39 | 1.00 | 0.08 | 0.15 |
