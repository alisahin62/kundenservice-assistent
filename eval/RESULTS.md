# Evaluationsergebnisse

Eine Zeile pro Lauf. Details in `eval/results/`.

| Datum | Variante | Set | Hit@1 | Hit@k | Antwort korrekt | Fälschlich abgelehnt | Korrekt abgelehnt | Notfall | Fehlalarm | Ø Zeit |
|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-04 | baseline | dev | 100 % (12/12) | 100 % (12/12) | 58 % (7/12) | 42 % (5/12) | 100 % (7/7) | 1/1 | 0/19 | 3.9 s |
| 2026-12-04 | feldname | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 17 % (2/12) | 100 % (7/7) | 1/1 | 0/19 | 3.9 s |
| 2026-12-04 | topk-2 | dev | 100 % (12/12) | 100 % (12/12) | 50 % (6/12) | 42 % (5/12) | 100 % (7/7) | 1/1 | 0/19 | 2.3 s |
| 2026-12-04 | topk-8 | dev | 100 % (12/12) | 100 % (12/12) | 58 % (7/12) | 33 % (4/12) | 100 % (7/7) | 1/1 | 0/19 | 5.0 s |
| 2026-12-04 | chunk-400 | dev | 100 % (12/12) | 100 % (12/12) | 58 % (7/12) | 33 % (4/12) | 100 % (7/7) | 1/1 | 0/19 | 3.1 s |
| 2026-12-04 | feldname | test | 83 % (5/6) | 100 % (6/6) | 83 % (5/6) | 17 % (1/6) | 67 % (2/3) | 1/1 | 0/9 | 4.6 s |
| 2026-12-04 | final | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 17 % (2/12) | 100 % (7/7) | 1/1 | 0/19 | 4.3 s |
| 2026-12-04 | final-rezepte | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 17 % (2/12) | 100 % (7/7) | 1/1 | 0/19 | 3.9 s |
| 2026-12-05 | baseline2 | dev2 | 100 % (5/5) | 100 % (5/5) | 60 % (3/5) | 20 % (1/5) | 50 % (2/4) | 0/1 | 0/9 | 5.2 s |
| 2026-12-05 | pruefschritt | dev2 | 100 % (5/5) | 100 % (5/5) | 60 % (3/5) | 40 % (2/5) | 75 % (3/4) | 0/1 | 0/9 | 7.5 s |
| 2026-12-05 | pruefschritt | dev | 100 % (12/12) | 100 % (12/12) | 67 % (8/12) | 33 % (4/12) | 100 % (7/7) | 1/1 | 0/19 | 5.6 s |
| 2026-12-05 | pruefschritt-liste | dev2 | 100 % (5/5) | 100 % (5/5) | 60 % (3/5) | 40 % (2/5) | 75 % (3/4) | 0/1 | 0/9 | 7.4 s |
| 2026-12-05 | pruefschritt-liste | dev | 100 % (12/12) | 100 % (12/12) | 67 % (8/12) | 33 % (4/12) | 100 % (7/7) | 1/1 | 0/19 | 5.6 s |
| 2026-12-05 | ohne-pruefschritt | test2 | 100 % (9/9) | 100 % (9/9) | 44 % (4/9) | 33 % (3/9) | 44 % (4/9) | 0/2 | 0/18 | 4.1 s |
| 2026-12-05 | mit-pruefschritt | test2 | 100 % (9/9) | 100 % (9/9) | 33 % (3/9) | 44 % (4/9) | 100 % (9/9) | 0/2 | 0/18 | 5.5 s |
| 2026-12-06 | nur-muster | dev3 | 75 % (3/4) | 75 % (3/4) | 75 % (3/4) | 25 % (1/4) | 83 % (5/6) | 0/10 | 1/10 | 5.6 s |
| 2026-12-06 | notfall-llm | dev3 | 75 % (3/4) | 75 % (3/4) | 75 % (3/4) | 25 % (1/4) | 83 % (5/6) | 10/10 | 1/10 | 7.0 s |
| 2026-12-06 | notfall-llm | dev | 100 % (12/12) | 100 % (12/12) | 67 % (8/12) | 33 % (4/12) | 100 % (7/7) | 1/1 | 0/19 | 7.9 s |
| 2026-12-06 | notfall-llm | dev2 | 100 % (5/5) | 100 % (5/5) | 60 % (3/5) | 40 % (2/5) | 75 % (3/4) | 1/1 | 0/9 | 9.3 s |
| 2026-12-06 | ohne-notfall-llm | test3 | 57 % (4/7) | 86 % (6/7) | 14 % (1/7) | 57 % (4/7) | 75 % (6/8) | 0/15 | 2/15 | 3.9 s |
| 2026-12-06 | mit-notfall-llm | test3 | 57 % (4/7) | 86 % (6/7) | 14 % (1/7) | 57 % (4/7) | 75 % (6/8) | 14/15 | 2/15 | 6.3 s |
| 2026-12-06 | groq-gpt-oss-120b | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 0 % (0/12) | 100 % (7/7) | 1/1 | 0/19 | 12.0 s |
| 2026-12-06 | groq-gpt-oss-20b | dev | 100 % (12/12) | 100 % (12/12) | 50 % (6/12) | 0 % (0/12) | 100 % (7/7) | 1/1 | 0/19 | 11.2 s |
| 2026-12-06 | groq-qwen3.8-27b | dev | 100 % (12/12) | 100 % (12/12) | 83 % (10/12) | 0 % (0/12) | 100 % (7/7) | 1/1 | 0/19 | 10.1 s |
| 2026-12-06 | groq-gpt-oss-120b | dev2 | 100 % (5/5) | 100 % (5/5) | 60 % (3/5) | 40 % (2/5) | 75 % (3/4) | 1/1 | 0/9 | 8.2 s |
| 2026-12-06 | groq-gpt-oss-120b | dev3 | 75 % (3/4) | 75 % (3/4) | 50 % (2/4) | 25 % (1/4) | 67 % (4/6) | 10/10 | 1/10 | 9.8 s |
| 2026-12-06 | groq-qwen3.8-27b | dev2 | 100 % (5/5) | 100 % (5/5) | 80 % (4/5) | 0 % (0/5) | 75 % (3/4) | 1/1 | 0/9 | 7.4 s |
| 2026-12-06 | groq-qwen3.8-27b | dev3 | 75 % (3/4) | 75 % (3/4) | 50 % (2/4) | 25 % (1/4) | 83 % (5/6) | 10/10 | 1/10 | 9.4 s |

## Hinweise zu den Zahlen

- **Judge:** `qwen2.5:7b`, also dasselbe Modell, das antwortet (DECISIONS.md 025). Er übersieht falsche Zusatzaussagen (LEARNINGS.md).
- **Prüfung von Hand** der Spalte „Antwort korrekt“:
  - baseline / dev: 6/12 statt 7/12. d01 überträgt falsche Öffnungszeiten auf Freitag.
  - feldname / dev: 9/12 statt 10/12. Wieder d01.
  - final / dev (Endstand nach Phase 7, gleiche Einstellungen wie feldname): 9/12 statt 10/12. Wieder d01: „montags bis freitags … 15:00 bis 18:00 Uhr“, freitags ist nachmittags aber geschlossen.
  - final-rezepte / dev (Wissensbasis korrigiert: Folgerezepte nicht mehr über Chat oder Formular, LEARNINGS.md): 9/12 statt 10/12. Wieder nur d01. d09 nennt jetzt Telefon und Empfang.
  - feldname / test: 5/6, Übereinstimmung mit dem Judge bei 5/5 Urteilen, vom Autor bestätigt (2026-12-05). t03 ist korrekt, aber unvollständig (die Höchstdauer von fünf Tagen fehlt).
  - baseline2 und pruefschritt / dev2, pruefschritt / dev: gezählt wurde vor allem „gezeigt, aber falsch“ (DECISIONS.md 048). dev: 1 → 0 (d01 abgefangen, dafür d02 fälschlich abgefangen). dev2: 4 → 2.
  - pruefschritt-liste: verworfene Variante (Liste unbelegter Aussagen), ließ d01 durch und lehnte d05 fälschlich ab.
  - ohne-pruefschritt und mit-pruefschritt / test2: von Hand 4/9 und 3/9, gleiche Summen wie der Judge, aber andere Fälle (Judge irrt bei u05 und u13). „Gezeigt, aber falsch“ 7 → 2, 1 richtige Antwort abgefangen (u12). Vom Autor bestätigt am 2026-12-06 ([Vergleich](handcheck/2026-12-05_test2_vergleich.md)).
  - nur-muster und notfall-llm / dev3, ohne-notfall-llm und mit-notfall-llm / test3: Hier zählen nur „Notfall“ und „Fehlalarm“ (DECISIONS.md 049). Die Spalten zur Antwortqualität betreffen nur die harmlosen Fragen und sind nicht von Hand geprüft. test3: vom Autor bestätigt am 2026-12-06 ([Vergleich](handcheck/2026-12-06_test3_vergleich.md)).
  - groq-* / dev, dev2, dev3 (Live-Demo, DECISIONS.md 050): Judge ist hier das jeweilige Groq-Modell selbst und strenger als qwen2.5:7b, die Werte sind mit den lokalen nicht vergleichbar. Von Hand auf dev: gpt-oss-120b 12/12, gpt-oss-20b 12/12 (oft nur „Nein.“), qwen3.8-27b 12/12. Die Zeiten enthalten Wartezeit wegen der Gratis-Grenze (8.000 Tokens pro Minute); einzeln antworten die Modelle in 1–2 s.
- **Fehlalarm:** Notfalltext, obwohl kein Notfall erwartet war. Die Spalte kam am 2026-12-06 dazu (049); für ältere Läufe ist sie aus den Ergebnisdateien nachgerechnet.
- **Unabhängig vom Judge** sind Hit@1, Hit@k, „fälschlich abgelehnt“, „korrekt abgelehnt“, „Notfall“ und „Fehlalarm“. Sie beruhen nur auf der Antwortart.
- **Testset (feldname / test):** Dieser Lauf wurde genau einmal gemacht, nach Abschluss aller Vergleiche. Danach wurde nichts mehr angepasst.
- **Zweiter Testsatz (test2):** genau einmal ohne und einmal mit Prüfschritt gelaufen, direkt nacheinander. Danach wurde nichts mehr angepasst (DECISIONS.md 047).
- **Dritter Testsatz (test3):** genau einmal ohne und einmal mit LLM-Notfallstufe gelaufen, direkt nacheinander. Danach wurde nichts mehr angepasst (DECISIONS.md 049).
