# Evaluationsergebnisse

Eine Zeile pro Lauf. Details in `eval/results/`.

| Datum | Variante | Set | Hit@1 | Hit@k | Antwort korrekt | Fälschlich abgelehnt | Korrekt abgelehnt | Notfall | Ø Zeit |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-04 | baseline | dev | 100 % (12/12) | 100 % (12/12) | 58 % (7/12) | 42 % (5/12) | 100 % (7/7) | 1/1 | 3.9 s |
| 2026-12-04 | feldname | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 17 % (2/12) | 100 % (7/7) | 1/1 | 3.9 s |
| 2026-12-04 | topk-2 | dev | 100 % (12/12) | 100 % (12/12) | 50 % (6/12) | 42 % (5/12) | 100 % (7/7) | 1/1 | 2.3 s |
| 2026-12-04 | topk-8 | dev | 100 % (12/12) | 100 % (12/12) | 58 % (7/12) | 33 % (4/12) | 100 % (7/7) | 1/1 | 5.0 s |
| 2026-12-04 | chunk-400 | dev | 100 % (12/12) | 100 % (12/12) | 58 % (7/12) | 33 % (4/12) | 100 % (7/7) | 1/1 | 3.1 s |
| 2026-12-04 | feldname | test | 83 % (5/6) | 100 % (6/6) | 83 % (5/6) | 17 % (1/6) | 67 % (2/3) | 1/1 | 4.6 s |
| 2026-12-04 | final | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 17 % (2/12) | 100 % (7/7) | 1/1 | 4.3 s |
| 2026-12-04 | final-rezepte | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 17 % (2/12) | 100 % (7/7) | 1/1 | 3.9 s |

## Hinweise zu den Zahlen

- **Judge:** `qwen2.5:7b`, also dasselbe Modell, das antwortet (DECISIONS.md 025). Er übersieht falsche Zusatzaussagen (LEARNINGS.md).
- **Prüfung von Hand** der Spalte „Antwort korrekt“:
  - baseline / dev: 6/12 statt 7/12. d01 überträgt falsche Öffnungszeiten auf Freitag.
  - feldname / dev: 9/12 statt 10/12. Wieder d01.
  - final / dev (Endstand nach Phase 7, gleiche Einstellungen wie feldname): 9/12 statt 10/12. Wieder d01: „montags bis freitags … 15:00 bis 18:00 Uhr“, freitags ist nachmittags aber geschlossen.
  - final-rezepte / dev (Wissensbasis korrigiert: Folgerezepte nicht mehr über Chat oder Formular, LEARNINGS.md): 9/12 statt 10/12. Wieder nur d01. d09 nennt jetzt Telefon und Empfang.
  - feldname / test: 5/6, Übereinstimmung mit dem Judge bei 5/5 Urteilen, vom Autor bestätigt (2026-12-05). t03 ist korrekt, aber unvollständig (die Höchstdauer von fünf Tagen fehlt).
- **Unabhängig vom Judge** sind Hit@1, Hit@k, „fälschlich abgelehnt“, „korrekt abgelehnt“ und „Notfall“. Sie beruhen nur auf der Antwortart.
- **Testset (feldname / test):** Dieser Lauf wurde genau einmal gemacht, nach Abschluss aller Vergleiche. Danach wurde nichts mehr angepasst.
