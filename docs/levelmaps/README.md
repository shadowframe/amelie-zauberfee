# Levelkarten

Jede Welt hat eine eigene `level_map.ts` unter [`src/world/levels/`](../../src/world/levels/). Dort stehen das ASCII-Raster, Startpunkt und Bodenfarben; Truhe und Haus sind optional über Weltkoordinaten platziert. Das Hausmodell kommt aus Blender und wird über den Assetkatalog exportiert.

## Karten im Spiel

**Menü → Level auswählen** und eine Karte wählen. Das Spiel wechselt die Welt im selben Canvas, ohne die Seite neu zu laden.

| Karte (stabile ID) | Spalten × Zeilen | Weltgrenzen X / Z | Start `(X, Z)` | Inhalt |
| --- | --- | --- | --- | --- |
| [Die Lichtung](../../src/world/levels/clearing/level_map.ts) (`clearing`) | 11 × 11 | −14 bis +14 / −14 bis +14 | `(0, 2.5)` | Kreuzung, Würfel, Truhe |
| [Blumengarten](../../src/world/levels/flower-garden/level_map.ts) (`flower-garden`) | 13 × 9 | −16,4 bis +16,4 / −11,6 bis +11,6 | `(0, 7.2)` | Mittiges Haus, freie Grasfläche |

Die Lichtung hat eine mittige Kreuzung, vier farbige Würfel und einen Nordpfeil. Der Blumengarten ist vorerst eine offene, leere Grasfläche mit zwei Häusern bei `(0, 0)` und `(9.2, 0)`; Rasterobjekte, Truhe und umlaufende Hecke fehlen dort.

Jede Karte merkt sich Amélies letzte Position über Wechsel und Neuladen hinweg. Fehlt eine gültige Position oder ist sie außerhalb der begehbaren Grenzen oder durch ein Hindernis blockiert, startet Amélie am Startpunkt der jeweiligen Karte. Ein alter Spielstand (Version 1) übernimmt seine Position in die Lichtung. Einstellungen gelten für alle Karten. Falls eine Karte eine Truhe enthält, ist sie bei jedem Kartenwechsel und nach einem Neuladen wieder geschlossen. **Spiel zurücksetzen** löscht die gespeicherten Positionen aller Karten, stellt die Standardeinstellungen wieder her und bringt Amélie zum Start der Lichtung.

## ASCII-Legende

| Zeichen | Bedeutung | Begehbar? |
| --- | --- | --- |
| `.` | Freie Grasfläche, kein zusätzliches Objekt | Ja |
| `\|` | Gerade Straße entlang Z (Nord–Süd) | Ja |
| `-` | Gerade Straße entlang X (West–Ost) | Ja |
| `+` | Vierwegekreuzung | Ja |
| `T` | Baum in der Kachelmitte | Nein, auch die Krone blockiert |
| `F` | Blumenbeet in der Kachelmitte | Ja |
| `B` | Busch in der Kachelmitte | Nein |
| `S` | Steingruppe in der Kachelmitte | Nein |

`rows` muss nichtleer und rechteckig sein: alle Zeilen gleich lang, keine Leerzeichen und nur die Zeichen der Legende. Das Spiel leitet keine Kurven, Einmündungen oder Übergänge ab. Straßenrichtung und Kreuzungen also explizit einzeichnen. Kollisionskörper blockieren nicht automatisch die gesamte Kachel; Amélie braucht aber auch neben einem Hindernis Platz für ihre eigene Breite. Standardmäßig begrenzt eine umlaufende Hecke die Welt und wird nicht eingezeichnet. `perimeter: 'open'` lässt eine Karte ohne Hecke entstehen. Das Spiel läuft nicht selbstständig um Hindernisse herum.

## Koordinaten und Grenzen

Jedes Zeichen steht für eine Kachel von 2,4 × 2,4 Spieleinheiten. Die Karte ist um `(0, 0)` zentriert: von links nach rechts wächst **X**, von oben nach unten **Z**. Die oberste Zeile zeigt nach Norden (−Z); Y ist die Höhe und steht nicht im Raster. `spalte` und `zeile` zählen beide ab null. Für die Kachelmitte gilt:

```text
x = (spalte - (anzahlSpalten - 1) / 2) * 2.4
z = (zeile  - (anzahlZeilen  - 1) / 2) * 2.4
```

Beispiel Blumengarten: Spalte 3, Zeile 4 ist die westliche Kreuzung, also `((3 − 6) × 2,4, (4 − 4) × 2,4) = (−7,2, 0)`. Spalte 6, Zeile 3 ergibt `(0, −2,4)`, genau die Position der Truhe, obwohl im Raster dort `.` steht. Bei gerader Spalten- oder Zeilenzahl liegt der Ursprung zwischen den mittleren Kacheln der jeweiligen Achse.

`levelBounds` nimmt die halbe Ausdehnung des Rasters und addiert **0,8 Einheiten je Seite**. Der Blumengarten misst im Raster `13 × 2,4 = 31,2` in X und `9 × 2,4 = 21,6` in Z. Mit Rand reicht er in X bis `±(15,6 + 0,8) = ±16,4` und in Z bis `±(10,8 + 0,8) = ±11,6`. Die Weltgrenzen sind nicht die maximal erreichbaren Fußpositionen: Hecke und Figur brauchen Platz. Kachelgröße und Rand sind global in `CONFIG.tiles` festgelegt.

## Start, Truhe und optionale Objekte

- `name` ist der Anzeigename im Menü. Die stabile ID ist separat der Schlüssel in der Kartenregistrierung.
- `spawn` ist eine freie Weltkoordinate `{ x, z }`. `chest`, `house` und `houseTeal` sind optionale Objektpositionen. Die Häuser stammen aus `assets/blender/world/house.blend` und `house-teal.blend` und besitzen jeweils einen Collider. `perimeter: 'open'` schaltet die sonst umlaufende Hecke ab.
- `ground` enthält `grass` für die obere Fläche und `earth` für den sichtbaren Erdsockel, jeweils als Hexfarbe.
- `plinths` ist optional: kollidierende Würfel mit `{ id, x, z, size, color }`. `id` muss innerhalb dieser Karte eindeutig sein; `size` ist die Kantenlänge in Spieleinheiten.
- `northMarker` ist optional: Mittelpunkt `{ x, z }` des begehbaren Nordpfeils.

Start und Objekte mit Abstand zur Hecke und zu anderen Collidern platzieren. Die Truhe muss vom Start aus bis in ihren Interaktionsradius erreichbar sein. Straßen möglichst frei halten, damit sie tatsächlich als Wege dienen. Bei einem bearbeiteten Layout werden alte Spielpositionen erneut gegen die Grenzen und Collider geprüft; zum Testen des exakten Startpunkts die gespeicherten Positionen per Spiel-Reset entfernen.

## Dritte Karte anlegen und prüfen

1. Einen neuen Ordner mit einer eindeutigen, stabilen ID wie `obstgarten` anlegen: `src/world/levels/obstgarten/level_map.ts`. Eine bestehende Karte samt ASCII-Legende als Vorlage verwenden. `LevelMap` per `import type { LevelMap } from '../../../types'` importieren und das Objekt als `export const levelMap = { … } satisfies LevelMap` exportieren. Eigenen Anzeigenamen, rechteckige Zeilen, freien Start und Bodenfarben setzen; Truhe und Haus sind optional.
2. In [`src/world/levels/index.ts`](../../src/world/levels/index.ts) `import { levelMap as orchard } from './obstgarten/level_map'` ergänzen und `obstgarten: orchard` in `LEVELS` eintragen. Das Menü und die Prüfung gespeicherter IDs verwenden diese Liste; keine zusätzliche Route oder Assetregistrierung anlegen. `clearing` bleibt die Standardkarte. IDs aus Kleinbuchstaben, Ziffern und Bindestrichen wählen, nach Veröffentlichung nicht umbenennen oder für eine andere Welt wiederverwenden: gespeicherte Positionen sind über diese ID zugeordnet. Den Menü-Namen darf man unabhängig davon ändern.
3. `npm run check` ausführen und mit `npm run dev` im Browser starten. Die neue Karte per Maus/Touch und Tastatur über **Menü → Level auswählen** öffnen. Startposition, Grenzen und freie Wege prüfen; vorhandene Truhen und Hindernisse testen.
4. Zwei Karten verlassen, nachdem Amélie auf jeder an einer anderen gut erkennbaren Stelle stand; zurückwechseln und neu laden. Die Positionen müssen getrennt erhalten bleiben; vorhandene Truhen müssen wieder geschlossen sein. Eine gespeicherte Position testweise durch eine Karte mit Hindernis an dieser Stelle ungültig machen und den Rückfall zum Start prüfen. Anschließend **Spiel zurücksetzen** wählen: Lichtung und Standardeinstellungen müssen aktiv sein; die übrigen Karten starten beim nächsten Aufruf wieder an ihrem eigenen Startpunkt.
