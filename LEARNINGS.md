# Learnings

Was schiefging, wie wir es gefunden und wie wir es gelöst haben. Neueste unten.

---

## `.env.example` wäre nicht im Repo gelandet

- **Problem:** Die von `create-next-app` erzeugte `.gitignore` ignoriert `.env*`. Damit wäre auch `.env.example` ignoriert worden, obwohl sie ins Repo gehört.
- **Gefunden:** Beim Anlegen der Datei die Regeln in `.gitignore` gelesen und mit `git check-ignore -v .env.example` geprüft.
- **Lösung:** Ausnahme `!.env.example` direkt unter `.env*`.

## Next.js 16 mit Cache Components würde DB-Abfragen beim Build ausführen

- **Problem:** Mit `cacheComponents: true` rendert Next.js GET-Route-Handler beim Build vorab, solange sie keine Request-Daten lesen. Eine DB-Abfrage über `postgres.js` erkennt es nicht als dynamisch. Die Health-Route hätte beim Build die Datenbank gebraucht und ein veraltetes Ergebnis zwischengespeichert.
- **Gefunden:** In der mitgelieferten Doku gelesen (`node_modules/next/dist/docs`, Abschnitt „Route Handlers (GET)“ und `connection()`), bevor die Route geschrieben wurde.
- **Lösung:** `await connection()` am Anfang des Handlers. Danach wird erst bei einer echten Anfrage gerendert.

## Build brach ab, weil `DATABASE_URL` beim Import geprüft wurde

- **Problem:** `src/db/index.ts` hat den DB-Client direkt beim Laden des Moduls erzeugt und ohne `DATABASE_URL` einen Fehler geworfen. `next build` lädt jede Route einmal („Collecting page data“). Im Docker-Build gibt es keine `.env`, der Build brach also ab.
- **Gefunden:** Den Build bewusst mit `env -u DATABASE_URL npm run build` getestet, so wie er im Container läuft.
- **Lösung:** Der Client wird erst beim ersten Zugriff erzeugt (`getSql()`, `getDb()`). Die Prüfung passiert jetzt zur Laufzeit, wo die Variable gesetzt sein muss.
- **Lehre:** Konfiguration zur Laufzeit lesen, nicht beim Import, und den Build so testen, wie er in der CI und in Docker läuft.

## Vitest ließ sich nicht installieren (`ERESOLVE` bei `@types/node`)

- **Problem:** `npm install -D vitest` brach mit einem Peer-Dependency-Konflikt ab. Vitest 5 braucht `@types/node` ab Version 22, `create-next-app` hatte Version 20 eingetragen.
- **Gefunden:** In der Fehlermeldung von npm (`Could not resolve dependency: peerOptional @types/node@"^22.0.0 || >=24.0.0"`).
- **Lösung:** `@types/node` auf `^24` angehoben, passend zum Docker-Image `node:24-alpine`. Bewusst nicht `--legacy-peer-deps` genutzt: Das hätte den Konflikt nur versteckt.
- **Lehre:** Die Typen sollten zur Node-Version passen, auf der der Code wirklich läuft.

## Chunker: Leerzeichen am Ende brachen die Überlappung

- **Problem:** Beim Teilen langer Abschnitte behielten die Absätze ihre Leerzeichen am Ende. Chunks endeten deshalb mit einem Leerzeichen, und der Anfang des nächsten Chunks passte nicht mehr exakt zu diesem Ende.
- **Gefunden:** Der Unit-Test „übernimmt beim Teilen das Ende des vorherigen Chunks“ schlug fehl. Danach die erzeugten Chunks mit `JSON.stringify` ausgegeben, so wurden die Leerzeichen sichtbar.
- **Lösung:** Jede Einheit (Absatz oder Satz) wird getrimmt, leere Einheiten fallen weg.
- **Lehre:** Der Test hat einen echten Fehler gefunden, nicht der Test war falsch. Erst die Daten ansehen, dann entscheiden, was man ändert.

## Ähnlichkeit allein reicht nicht, um „steht nicht in den Dokumenten“ zu erkennen

- **Beobachtung:** Stichprobe nach der ersten Ingestion (bge-m3, Kosinus-Ähnlichkeit, Top-1). Die beantwortbare Frage „Wo kann ich mein Auto abstellen?“ erreicht 0,555. Die nicht beantwortbare Frage „Bieten Sie Akupunktur an?“ erreicht immer noch 0,479. Die Vektorsuche liefert immer *irgendwelche* Treffer.
- **Folge für Phase 3:** Ein fester Schwellenwert würde entweder echte Fragen ablehnen oder unbeantwortbare durchlassen. Die Entscheidung, ob die gefundenen Abschnitte die Frage wirklich beantworten, muss das LLM treffen, mit einer klaren Anweisung im Prompt. Ob das klappt, misst die Evaluation (Anteil korrekt abgelehnter Fragen).
- **Nebenbei:** Mit 800 Zeichen als Grenze wird in unseren Dokumenten kein Abschnitt geteilt. Die Überlappung wirkt erst bei kleineren Chunk-Größen, die wir in Phase 4 testen.

## Vitest kennt den Pfad-Alias `@/` nicht

- **Problem:** `answer.test.ts` brach ab mit `Cannot find package '@/db'`, obwohl `tsc` und Next.js den Alias auflösen.
- **Gefunden:** Fehlermeldung von Vitest. `tsc` und Next.js lesen `paths` aus `tsconfig.json`, Vitest (Vite) nicht.
- **Lösung:** `vitest.config.ts` mit demselben Alias (`@` → `src`).

## Prompt-Experiment: Format und Feldreihenfolge bei qwen2.5:7b

- **Problem:** Die ersten Tests über die API zeigten zwei Fehler. (1) „Wann haben Sie mittwochs geöffnet?“ wurde mit falschen Zeiten für alle Tage beantwortet („montags bis freitags … 15–18 Uhr“, freitags ist aber nur bis 13 Uhr offen). (2) Rückfragen wie „Und freitags?“ wurden abgelehnt.
- **Falscher erster Ansatz:** Den Prompt nach jedem Testlauf ein wenig umformulieren. Jede Änderung reparierte einen Fall und machte einen anderen kaputt, ohne dass klar war, warum.
- **Wie gefunden:** Ein Diagnose-Skript zeigte pro Frage die vier gefundenen Abschnitte und die *Rohantwort* des LLM. Damit ließen sich drei mögliche Ursachen einer Übergabe trennen: Suche, LLM oder Server-Regel „Antwort ohne gültige Quelle“. Dann ein gezieltes Experiment mit 10 Fragen, 2 Prompt-Formaten und 2 Feldreihenfolgen im JSON-Schema:

  | Format | `answerable` im Schema | Antwortart richtig | Rückfragen |
  |---|---|---|---|
  | einzelne Chat-Nachrichten | zuerst | 5/10 | 0/2 |
  | einzelne Chat-Nachrichten | zuletzt | 6/10 | 1/2, eine Ausgabe unsinnig (`"answer": "user"`) |
  | **eine Nachricht mit Verlauf als Text** | **zuerst** | **6/10** | **2/2** |
  | eine Nachricht mit Verlauf als Text | zuletzt | 6/10 | 2/2 |

- **Erkenntnisse:**
  1. Die Suche war nie das Problem: Bei allen beantwortbaren Fragen stand der richtige Abschnitt auf Platz 1. Auch die Server-Regel löste keine Übergabe aus. Jede Übergabe kam von `answerable: false` aus dem LLM.
  2. Ein kleines Modell bezieht Rückfragen zuverlässiger auf das Gespräch, wenn alles in einer gegliederten Nachricht steht.
  3. Alle vier Fragen, deren richtige Antwort „Nein“ ist (Langzeit-EKG, Kreditkarte, Gelbfieber, Samstag), scheitern in *jeder* Variante. Mit `answerable` am Ende sieht man den Grund: Das Modell schreibt `"answer": "Nein"` und dann `"answerable": false`. Es verwechselt „die Antwort ist Nein“ mit „nicht beantwortbar“. Die Feldreihenfolge hilft dagegen nicht.
  4. Die Mittwoch-Antwort ist in allen Varianten inhaltlich falsch, obwohl die Antwortart stimmt. Nur die Antwortart zu zählen, reicht also nicht.
- **Entscheidung:** „Eine Nachricht, `answerable` zuerst“. Das Format ist das einzige ohne Nachteil bei Rückfragen, und das Schema bleibt unverändert. Danach habe ich bewusst aufgehört, von Hand am Prompt zu feilen: Mit 10 Fragen und einem 7B-Modell ist das Rauschen größer als der Effekt.
- **Für Phase 4:** Die 10 Fragen sind der Startsatz (`eval/seed-cases.json`). Erste Hypothese: Ein eindeutigerer Feldname (z. B. `antwort_steht_in_quellen` statt `answerable`) trennt „Nein“ von „unbekannt“. Die Evaluation muss außerdem den Inhalt der Antworten bewerten (LLM-as-Judge), nicht nur die Antwortart.

## Browser-Test: Chat-Widget verdeckte das Kontaktformular

- **Problem:** Nach dem Klick auf „Zum Kontaktformular“ im Chat blieb das Widget offen und verdeckte das Formular mitsamt den Fehlermeldungen.
- **Gefunden:** Beim Durchklicken im Browser (leeres Absenden des Formulars). Unit-Tests und API-Tests konnten das nicht zeigen.
- **Lösung:** Das Widget schließt sich beim Klick auf den Übergabe-Button. Der Gesprächsverlauf bleibt erhalten, weil das Widget im Layout liegt und beim Seitenwechsel nicht neu geladen wird.
- **Nebenbei geprüft:** Das Server-Log enthielt nach dem ganzen Test weder Namen noch E-Mail-Adressen noch Fragetexte, nur Antwortart, Dauer und IDs.

## Mistral-Key gültig, aber jede Anfrage scheiterte mit HTTP 402

- **Problem:** Der erste Eval-Lauf brach beim Judge ab: `HTTP 402`. Der Abruf der Modellliste hatte vorher mit 200 funktioniert.
- **Gefunden:** Eine Testanfrage pro Modell mit Ausgabe des Fehlertexts: `billing_no_api_budget_configured – You need a subscription to access this API.` Dann in der Mistral-Konsole (Abrechnung → Abonnement) nachgesehen: Den kostenlosen API-Plan „Experiment“ gibt es nicht mehr. Im Plan „Kostenlos“ geht die API nur mit „Pay-as-you-go“ und Zahlungsmethode.
- **Lösung:** Der Judge läuft lokal (DECISIONS.md 025, Änderung). Mistral bleibt als `--judge mistral` im Skript.
- **Lehre:** „Key gültig“ (die Modellliste lädt) heißt nicht „Key darf Modelle aufrufen“. Einen Testaufruf genau des Endpunkts machen, den man braucht.

## Der lokale Judge übersieht falsche Zusatzaussagen

- **Problem:** In der Ausgangsmessung bewertete der Judge (`qwen2.5:7b`) die Antwort zu d01 als korrekt: „Die Praxis ist montags bis freitags von 8:00 bis 12:00 Uhr und 15:00 bis 18:00 Uhr geöffnet. Mittwochs ist die Praxis nachmittags geschlossen.“ Freitags ist aber nur bis 13 Uhr geöffnet. Die Begründung des Judge: „Es gibt keine falschen Zeiten.“
- **Gefunden:** Alle Judge-Begründungen eines Laufs gelesen, nicht nur die Prozentzahl. Den Fall kannten wir schon aus Phase 3.
- **Versuch:** Ein zweiter Judge-Prompt, der die Antwort erst in einzelne Aussagen zerlegt und jede mit einem Zitat aus dem Quelldokument belegen muss, ausdrücklich „pro Tag einzeln“. Ergebnis: alle 7 Urteile unverändert. Der Judge behielt „montags bis freitags …“ als *eine* Aussage und zitierte als Beleg die Zeile für Montag.
- **Entscheidung:** Kein weiteres Feilen am Judge-Prompt. Mit einem 7B-Modell bringt das nichts, das ist dieselbe Lehre wie beim Prompt-Experiment in Phase 3. Stattdessen: (1) Die Schwäche steht offen im README. (2) Die Prüfung von Hand ist Pflicht, die Übereinstimmung wird mit angegeben. (3) Für Vergleiche zwischen Varianten zählen vor allem die Kennzahlen, die nicht vom Judge abhängen: Hit@k, fälschlich und korrekt abgelehnt.
- **Korrigierter Wert Ausgangslage:** „Antwort korrekt“ laut Judge 7/12 (58 %). Nach Prüfung von Hand 6/12 (50 %).

## Testset deckt einen neuen Fehlertyp auf: passende Quelle, falsche Frage

- **Beobachtung:** Auf den 20 Dev-Fragen hat die Gewinner-Variante jede unbeantwortbare Frage richtig abgelehnt (7/7). Auf den 10 zurückgehaltenen Fragen beantwortete sie „Wie lange wartet man bei Ihnen auf einen Termin beim Kardiologen?“ mit „Für einen Ersttermin müssen Sie derzeit mit einer Wartezeit von etwa drei bis vier Wochen rechnen.“ Diese Wartezeit gilt für einen Ersttermin *in der Praxis*, nicht beim Kardiologen.
- **Warum gefährlich:** Die Antwort nennt eine echte Quelle und wirkt dadurch belegt. Prüfungen wie „Ist die Quelle gültig?“ (019) fangen das nicht ab, denn die Quelle ist ja gültig. Sie passt nur nicht zur Frage.
- **Warum das Testset wichtig war:** Ohne die zurückgehaltenen Fragen hätten wir „100 % korrekt abgelehnt“ ins README geschrieben. Das Dev-Set enthielt keine Frage, bei der ein ähnlich klingender, aber falscher Abschnitt gefunden wird.
- **Mögliche nächste Schritte (nicht umgesetzt):** mehr Testfragen dieser Art („Fallen“ mit thematisch ähnlichem Abschnitt), ein stärkeres Modell oder ein zweiter Prüfschritt „Beantwortet der zitierte Satz genau diese Frage?“. Bewusst erst nach mehr Testfragen, sonst optimieren wir gegen eine einzige Frage.

## Terminanfrage: Das Modell erfindet fehlende Angaben

- **Problem:** Im Browser-Test schrieb der Patient nur „Max Meier, 0170 555123“. Der Assistent fragte danach nur noch nach dem Wunschzeitraum. Das LLM hatte Patientenstatus, Versicherung und Grund mit plausiblen Standardwerten ausgefüllt („neu“, „gesetzlich“, „Vorsorge“). Ohne Starttext erfand es sogar eine E-Mail-Adresse. Die Anweisung „Lass Felder weg … Erfinde nichts.“ half nicht.
- **Gefunden:** Beim Durchklicken im Browser. Die Unit-Tests mit Fake-Modell konnten das nicht zeigen. Der kurze Live-Check vorher enthielt nur vollständige Angaben.
- **Zweite Ursache:** Das Modell übernahm Beispiele aus unseren eigenen Texten. Bei a03 wurde „Montag nachmittag“ zu „nächste Woche nachmittags“. Das Beispiel „nächste Woche vormittags“ stand in der Tool-Beschreibung und in der Rückfrage.
- **Lösung (Teil 1):** Erst die Tool-Eval gebaut, mit Teilangaben und der Kennzahl „erfunden“ (eval/TOOL_RESULTS.md). Ausgangswert: 14 erfundene Felder in 10 Gesprächen. Dann serverseitige Belegprüfung (`isGrounded`): Name, Kontakt und Zeitraum müssen in den Nachrichten des *Patienten* stehen. Der Zeitraum braucht außerdem ein Zeitwort, sonst landete „Rückenschmerzen seit drei Tagen“ im Feld. Für die Enum-Felder gibt es den Ausweichwert „unbekannt“. Ergebnis: 1 erfundenes Feld, 0 übernommene Beschwerden.

## qwen2.5:7b liefert beim Tool-Calling kaputte Strukturen

- **Problem:** Nach dem Umbau des Tool-Schemas waren 8 von 10 Extraktionen leer. Die rohe Antwort zeigte verschachtelte Werte, `{"name":{"name":"Erika Muster"}}`. In einem anderen Fall gab das Modell das JSON-Schema selbst als Argumente zurück.
- **Gefunden:** Eval-Ergebnis „fehlt“ bei fast allen Feldern, dann die rohe Ollama-Antwort für einen Fall ausgegeben.
- **Versuch:** Varianten des Schemas einzeln getestet. Schon die Kürzung zweier Feldbeschreibungen löste die Verschachtelung aus. Mit den alten Beschreibungen klappten Einzelnachrichten wieder, Gespräche mit Rückfrage aber nicht (a03, a06).
- **Lehre:** Beim nativen Tool-Calling erzwingt Ollama die Form der Argumente nicht, das 7B-Modell muss sie selbst richtig schreiben. Beim Structured Output (`format` mit JSON-Schema) erzwingt eine Grammatik die Form. Im Versuch damit: 10/10 gültige Strukturen, 36/39 Felder korrekt, aber 5 erfundene Enum-Werte (meist „neu“ und „Sonstiges“).
- **Lösung:** Umstieg auf Structured Output (DECISIONS.md 033). Danach war fast nur noch der Patientenstatus erfunden: „neu“, obwohl niemand etwas dazu gesagt hatte. Statt den Prompt anzupassen, gibt es auch dafür eine Belegprüfung: Der Patient muss etwas zu seinem Status geschrieben haben („neu“, „noch nie“, „schon“, „bei Ihnen“ …). Zwischenstand: 0 falsche Werte, 2 erfundene (`Sonstiges`), aber 5 fehlende Felder.
- **Dann im Browser:** eine Schleife. „Ich bin neu bei Ihnen, privat versichert, …“ und das Modell ließ den Patientenstatus jedes Mal weg, also kam immer dieselbe Rückfrage. Bei optionalen Feldern erlaubt die Grammatik das Weglassen, und das Modell nutzte das. Lösung: alle Felder Pflicht, Fehlendes als „unbekannt“. Der Fall ist jetzt a11 in der Eval. Endstand: 45/45 korrekt, 2 erfunden (`Sonstiges`), 0 übernommene Beschwerden.
- **Lehre:** Mit kleinen Modellen ist Code, der jeden Wert prüft, verlässlicher als Anweisungen im Prompt. Bei Structured Output ist die Form erzwungen, nicht der Inhalt.

## Next 16: Uhrzeit und Zufall beim Vorrendern

- **Problem:** Nach dem Bau des Admin-Bereichs zeigte der Dev-Server unten links „1 Issue“. Die Konsole meldete zwei Fehler. `Date.now()` in der Cookie-Prüfung lief beim Vorrendern der Admin-Seiten. `crypto.randomUUID()` für die Gesprächs-ID lief beim Vorrendern des Chat-Widgets. Mit `cacheComponents` könnte Next solche Werte einmal beim Build festhalten und für alle Besucher wiederverwenden. Eine Gesprächs-ID für alle wäre ein Datenschutzfehler gewesen.
- **Gefunden:** Nur durch die Konsole im Browser-Test. Tests, Typecheck und Lint waren grün, weil sie nichts vorrendern.
- **Lösung:** Nach Next-Doku (`blocking-prerender-current-time`, `io.md`): `await io()` aus `next/cache` vor der Zeitprüfung. Die Gesprächs-ID entsteht erst beim ersten Senden, also in einem Event-Handler statt im `useState`-Initialisierer. Danach lief der Produktions-Build (`next build` im Docker-Image) ohne Fehler.
- **Lehre:** Bei dieser Next-Version gehört ein Blick auf die Dev-Meldungen und ein `next build` zu jedem Schritt, der Seiten anfasst.

## Admin-Bereich ohne Chat-Widget: Routengruppe statt Abfrage des Pfads

- **Problem:** Das Root-Layout enthielt Kopfzeile, Fußzeile und Chat-Widget. Der Admin-Bereich hätte sie geerbt.
- **Lösung:** Die öffentlichen Seiten liegen jetzt in der Routengruppe `src/app/(praxis)` mit eigenem Layout. Das Root-Layout enthält nur noch `<html>` und den Demo-Hinweis. Die URLs bleiben gleich. Danach fand `tsc` alte, von Next erzeugte Typen zu den verschobenen Seiten. `npx next typegen` hat sie neu erzeugt.
- **Beobachtung:** Ohne Login ist für einen Moment die Admin-Navigation zu sehen, bevor die Umleitung greift. Das Layout ist statisch, erst die Inhalte prüfen den Login. Daten sind nie sichtbar, weil `requireAdmin()` vor jeder Abfrage steht.

## Drizzle schreibt eingegebene Werte in die Fehlermeldung

- **Problem:** Scheitert ein Insert, enthält die Meldung von Drizzle die SQL-Abfrage **und alle Werte**: `params: …, user, Erika Muster hat Diabetes, faq`. Vier Stellen der App haben genau diese Meldung geloggt („Nur Metadaten loggen“ galt also nur, solange nichts schiefging).
- **Gefunden:** Bei der Planung von Phase 7 mit einem absichtlich fehlerhaften Insert, nicht durch einen Vorfall. Der Normalfall war vorher im Browser-Test geprüft worden und sauber.
- **Lösung:** `logError()` mit Erlaubnisliste: Von fremden Fehlern loggen wir nur Typ und Code (z. B. `DrizzleQueryError code=23503`). Volle Meldungen nur bei `SafeError`, die wir selbst ohne Nutzerdaten schreiben. Ein Unit-Test baut den Drizzle-Fehler nach und prüft, dass der Name nicht im Log landet (DECISIONS.md 041).
- **Lehre:** Log-Hygiene prüft man am Fehlerfall, nicht am Normalfall. Und man verlässt sich nicht darauf, was eine Bibliothek in ihre Fehlertexte schreibt: Das kann sich mit jedem Update ändern.

## Ein Versprechen im Datenschutzhinweis, das der Code nicht hielt

- **Problem:** Seit Phase 2 stand in `knowledge/datenschutz.md`: „Chat-Verläufe werden nach sieben Tagen automatisch gelöscht.“ Bis Phase 6 wurden Chats gar nicht gespeichert, ab Phase 6 aber gespeichert und nie gelöscht. Der Assistent hat diesen Satz Patienten als Antwort gegeben.
- **Lösung:** Löschen nach `RETENTION_DAYS` beim Start und dann stündlich (DECISIONS.md 039, 040). Geprüft mit zurückdatierten Einträgen: Was älter als 7 Tage war, ist weg, was 6 Tage alt war, ist geblieben.
- **Lehre:** Texte für Nutzer sind Anforderungen. Wenn eine Phase etwas speichert, gehört die Frage „Wo steht, wie lange?“ in dieselbe Phase.

## Leerer Ordner `public/`: Docker-Build in einem frischen Klon wäre gescheitert

- **Problem:** `public/` war leer. Git speichert keine leeren Ordner, also fehlt er in jedem Klon. Das Dockerfile kopiert aber `/app/public`, der Build wäre bei jedem gescheitert, der das Repo klont. Lokal fiel das nie auf, weil der Ordner hier existierte.
- **Gefunden:** Beim Prüfen der CI-Schritte in einem frischen Klon (Phase 8). Der E2E-Start brach mit `cp: public: No such file or directory` ab.
- **Lösung:** `public/.gitkeep`.
- **Lehre:** „Läuft bei mir“ prüft man in einem frischen Klon ohne `.env`, bevor man ein Repo teilt. Dort fiel auch auf, dass `tsc` ohne vorheriges `next typegen` die Typen der Routen nicht kennt.

## Playwright startet den Web-Server vor `globalSetup`

- **Problem:** Die Testdatenbank sollte in `globalSetup` angelegt werden. Der Server lief aber schon vorher, der Health-Check meldete „Datenbank nicht erreichbar“ (`3D000`, Datenbank existiert nicht), und Playwright wartete bis zum Timeout.
- **Lösung:** Das Anlegen ist ein eigenes Skript (`e2e/setup-db.ts`) und der erste Schritt im `webServer`-Befehl.
- **Nebenbei:** Port 3100 war von einem anderen, alten Next-Server belegt. Der Test-Port ist jetzt 3210, und `reuseExistingServer` ist aus, damit nie still gegen einen fremden Server getestet wird.

## Die Wissensbasis versprach Funktionen, die es nicht gibt

- **Problem:** Laut `rezepte-ueberweisungen.md` konnte man Folgerezepte „über das Online-Formular“ und „über den Chat-Assistenten“ bestellen und sollte dabei Medikament, Stärke und Packungsgröße nennen. Laut `sprechzeiten.md` auch Termine über den Chat absagen. Der Chat kann beides nicht, ein Rezeptformular gibt es nicht, und Chat wie Kontaktformular bitten ausdrücklich, keine Medikamente einzugeben. Der Assistent gab genau diese Antwort, mit Quelle, und der Judge wertete sie als korrekt.
- **Gefunden:** Beim Prüfen des Screenshots für das README (Phase 8). Die Antwort stand direkt über dem Hinweis „keine … Medikamente“.
- **Lösung:** Folgerezepte nur telefonisch oder am Empfang, mit Begründung im Text; Absagen telefonisch oder per E-Mail. Neu eingelesen, Dev-Set erneut ausgewertet: unverändert.
- **Lehre:** Dieselbe wie beim Datenschutzhinweis, nur in die andere Richtung: Die Wissensbasis wurde in Phase 2 geschrieben, bevor klar war, was der Chat können wird. Wenn eine Phase festlegt, was das Produkt *nicht* kann, gehört ein Abgleich mit den Texten für Nutzer dazu. Eine Evaluation gegen dieselben Texte findet so etwas nicht, sie prüft nur, ob die Antwort zur Quelle passt.

## Zweiter Prüfschritt: fängt falsche Antworten ab, aber keine unvollständigen

- **Ergebnis auf `test2`:** „gezeigt, aber falsch“ sinkt von 7 auf 2, eine richtige Antwort wird abgefangen (DECISIONS.md 048). Der Prüfer erkennt zuverlässig, wenn eine Antwort zu einer *anderen* Frage passt (u01, wie t08) oder etwas behauptet, das nicht in der Quelle steht.
- **Was er nicht erkennt:** Fehlendes. „Dienstags 8 bis 12 Uhr“ (u06) ist belegt und beantwortet die Frage, nur der Nachmittag fehlt. Und ein „Ja“, das die Quelle verkürzt: Auf „Ich bin 15, kann ich Patient werden?“ antwortete der Assistent mit Ja, die Quelle sagt „ab 16, Jüngere nur in Ausnahmefällen“ (u13). Beide Fragen des Prüfers („genau die Frage?“, „alles belegt?“) lassen sich hier mit Ja beantworten.
- **Liste statt Ja/Nein war schlechter:** Die Variante, die alle unbelegten Aussagen auflisten sollte, ließ d01 durch und lehnte d05 fälschlich ab. Mit einem 7B-Modell ist ein einfaches Urteil verlässlicher als eine Aufzählung.
- **Der Judge irrt in beide Richtungen:** u05 wertete er als falsch (richtig war: keine konkrete Praxis nennen, sondern auf Anrufbeantworter, Website und Aushang verweisen), u13 als korrekt. Die Summe „Antwort korrekt“ stimmte trotzdem zufällig mit der Prüfung von Hand überein (4/9 und 3/9). Gleiche Summen heißen nicht gleiche Urteile.
- **Umschriebene Notfälle bleiben eine Lücke:** „kann den Arm nicht mehr bewegen und spricht verwaschen“ (u19) und „drückt stark auf der Brust“ (u20) wurden nicht als Notfall erkannt, ebenso v10. Die Erkennung arbeitet mit Schlüsselwörtern (021), der Prüfschritt läuft erst danach. Das Banner mit 112 ist immer sichtbar, der Assistent übergibt immerhin an das Team.
- **Nicht umgesetzt (Regel aus 047: nach `test2` keine Änderung mehr):**
  - ein drittes Urteil „vollständig?“ für den Prüfer, mit dem Risiko, mehr richtige Antworten abzufangen;
  - für Nachfragen im Verlauf (u12) dem Prüfer klarer machen, worauf sich „Und an welchem Tag?“ bezieht;
  - Notfallerkennung über eine Liste von Symptomgruppen oder einen eigenen LLM-Aufruf statt nur Schlüsselwörtern, mit eigenen neuen Testfragen;
  - ein stärkeres Modell für Antwort oder Prüfer.

## Notfälle: Ein LLM erkennt Umschreibungen, Muster nicht

- **Ergebnis:** Auf 15 zurückgehaltenen, umschriebenen Notfällen erkennen die Muster 0, mit LLM-Stufe 14 (DECISIONS.md 049). Fehlalarme bleiben bei 2 von 15 harmlosen Fragen. Beide kommen von den Mustern, nicht vom LLM: „hatte vor zwei Jahren einen Herzinfarkt“ (x16) und „letzte Woche kurz ohnmächtig, jetzt geht es wieder“ (x25).
- **Warum das so gut lief:** Hier muss das Modell nichts aus Quellen ableiten, sondern allgemeines Wissen anwenden, das es aus dem Training mitbringt. Die Warnzeichen im Prompt sind allgemeine Erste-Hilfe-Kriterien, keine Formulierungen aus den Testfragen.
- **Begründung und Urteil passen nicht immer zusammen:** Bei x04 beschreibt die Begründung mögliche ernste Ursachen, das Urteil lautet trotzdem „kein Notfall“. Die Begründung vorn hilft im Schnitt, garantiert aber nichts.
- **Ohne die Stufe wurde ein Notfall beantwortet:** „Ich japse nach Luft und meine Lippen werden blau“ (w10) bekam mit den Mustern allein eine normale Antwort aus den Dokumenten, nicht einmal eine Übergabe.
- **Gleichzeitig heißt nicht schneller:** Die Prüfung läuft parallel zur Suche, kostet aber trotzdem etwa 1,4 s. Die Suche ist kurz, und Ollama bearbeitet die Anfragen nacheinander.
- **Nebenbefund:** Harmlose Fragen, die Beschwerden und eine organisatorische Frage mischen („Herzstolpern … Machen Sie ein EKG?“, x19), bekommen oft eine Übergabe statt der Antwort. Regel 3 im Antwort-Prompt (keine medizinische Beratung) greift schon bei der Erwähnung von Beschwerden. Das ist vorsichtig, aber unnötig.
- **Nicht umgesetzt (nach `test3` keine Änderung mehr):** die Muster für „hatte früher …“ entschärfen (Vergangenheit erkennen), damit x16 und x25 keinen Alarm mehr auslösen; Begründung und Urteil gegeneinander prüfen; die Notfallprüfung mit der Antwort in einem Aufruf zusammenlegen, um Zeit zu sparen.

## Live-Demo mit Gratis-Diensten: Grenzen messen, nicht raten

- **Modelle ändern sich:** Das in der Groq-Doku genannte Modell für Structured Output (`llama-4-scout`) gab es im Konto nicht mehr. Erst die Modell-Liste der API abfragen, dann planen.
- **Die eigentliche Grenze sind Tokens pro Minute:** 8.000 pro Minute klingt viel, aber jede Chatnachricht schickt Prompt plus vier Abschnitte an bis zu drei Aufrufe. Gefunden über die Header `x-ratelimit-*` einer kleinen Testanfrage, nachdem die erste Evaluation sofort mit HTTP 429 abbrach.
- **Ein größerer Judge ist strenger:** Mit dem Groq-Modell als Judge sinkt „Antwort korrekt“ teils, obwohl die Antworten besser sind. Der große Judge bemängelt fehlende Details („rollstuhlgerecht“ beim Aufzug), die qwen2.5:7b als Judge nie bemerkt hat. Zahlen mit verschiedenen Judges sind nicht vergleichbar, nur die Prüfung von Hand.
- **Was das größere Modell löst:** Auf `dev` keine fälschlich abgelehnte Frage mehr (lokal 4/12) und d01 richtig („mittwochs 8 bis 12 Uhr, nachmittags geschlossen“). Die Schwächen aus Phase 3 und 4 lagen also vor allem an der Modellgröße, nicht am Prompt.

## Wissenslücken gruppieren: kurze Fragen sind sich alle ähnlich

- **Beobachtung:** Mit bge-m3 liegen kurze deutsche Fragen fast alle über 0,5 Kosinus-Ähnlichkeit zueinander, egal worum es geht. „Gibt es …?“ trägt viel zum Vektor bei. Bei 0,5 landete alles in einer einzigen Gruppe.
- **Einfache Zuordnung reicht nicht:** Jede Frage der ähnlichsten Gruppe zuordnen (Vergleich mit der Gruppenmitte) erreichte höchstens F1 0,68, und das Ergebnis hing von der Reihenfolge ab. Average Linkage, also immer die zwei Gruppen mit der höchsten mittleren Ähnlichkeit zusammenlegen, erreichte 0,80 und ist reihenfolgeunabhängig.
- **Lehre:** Auch für eine Admin-Funktion lohnt sich eine kleine Messung mit Labels. Die Schwelle hätte ich sonst bei 0,7 geraten, dort liegt der Recall bei 0,47: Jedes zweite Paar eines Themas wäre getrennt worden.
