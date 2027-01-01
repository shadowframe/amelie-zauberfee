# Blender-, GLB- und Asset-Leitfaden

## Kanonische Quellen und Laufzeitdateien

Chibi und Schatztruhe sind lokale, editierbare Blender-Assets. Der grobe Quaderstil und die bisherige Truhenform bleiben erhalten; die übrige Welt entsteht weiterhin im Code. Keine Fotovorlage ist in `.blend`, Atlas oder GLB eingebettet. Fremde Modelle oder Audioquellen sind nicht nötig.

```text
assets/blender/
  assets.json
  characters/amelie-chibi.blend
  items/treasure-chest.blend
  world/.gitkeep
```

`characters/`, `items/` und `world/` ordnen die **Quellen**, nicht die öffentlichen URLs. `world/` enthält derzeit kein exportiertes Weltasset.

| Asset | Editierbarer PNG-Farbatlas | Laufzeitmodell |
| --- | --- | --- |
| Chibi | `public/assets/textures/amelie-chibi-basecolor.png` | `public/assets/models/amelie-chibi.glb` |
| Schatztruhe | `public/assets/textures/treasure-chest-basecolor.png` | `public/assets/models/treasure-chest.glb` |

Die öffentlichen Pfade bleiben flach; insbesondere ändert sich die bestehende Chibi-URL nicht. Jede GLB enthält ihren PNG-Atlas, das Spiel lädt die editierbaren PNGs nicht separat. Ein GLB-Reimport nach Blender ist **kein vollständig verlustfreier Roundtrip**: Für die Laufzeit zusammengefasste Teile ersetzen die ursprüngliche Bearbeitungsstruktur nicht. Geometrie, UVs und Materialien immer in der kanonischen `.blend` bearbeiten; es gibt keinen TypeScript-Geometriecode zu regenerieren.

## Gemeinsamer Katalog und vorhandener Export

`assets/blender/assets.json` enthält `version: 1` und eine `assets`-Liste. Jeder Eintrag beschreibt `id`, `category`, `source`, `root`, `output`, `texture` sowie `groups` mit `name` und `parent`. Pfade beziehen sich auf die Projektwurzel. Aktuelle IDs sind `amelie-chibi` und `treasure-chest`.

```bash
npm run assets:export                          # Alle Katalogeinträge exportieren
npm run assets:export -- --asset treasure-chest # Nur diese ID exportieren
npm run assets:export -- --list                # Katalog prüfen und ohne Blender auflisten
BLENDER_BIN=/pfad/zu/blender npm run assets:export
```

`scripts/export-assets.mjs` prüft Katalogversion, eindeutige IDs, Kategorien, Pfade, Gruppenhierarchie und vorhandene Quelldateien. Für den eigentlichen Export startet es lokalen Blender im Hintergrund mit Factory-Startup und der registrierten Quelle; die offene Blender-Arbeitsszene wird nicht verändert. `BLENDER_BIN` überschreibt den Programmpfad. `scripts/export_assets.py` prüft die aktuelle Szene: benannte Root-/Gruppen-Empties mit passender Hierarchie, nichtleere Gruppen, direkt zugeordnete Meshes, UVs, Materialbelegung und einen gemeinsamen bearbeitbaren PNG-Atlas.

**Heute unterstützt:** starre Gruppen, zusammengefasste Laufzeitmeshes und genau ein PNG-Atlas pro Asset. Mehrere Materialien sind möglich: Die Truhe trennt `ChestShell` von Messingbeschlägen und weiteren Flächen. Die Atlastextur führt direkt zur Base Color oder wird mit einer konstanten Farbe multipliziert: dafür einen modernen **Mix**-Node im Modus **Color / Multiply**, Faktor 1 und ohne Ergebnis-Clamping verwenden. Der ältere **MixRGB**-Node wird abgelehnt, weil Blender 5.3 dessen Farbfaktor beim glTF-Export verlieren kann. Chibi bleibt bei fünf Meshes und einem Material. Der Export erzeugt keine Armature, Animationsclips, Collider oder Spielregeln und speichert die Quelle nicht neu.

`--list` prüft den Katalog, **nicht** Blender-Geometrie oder Bilder; diese Prüfung erfolgt beim Export. Ein allgemeiner CI-`--check`, Assetbudgets, Texturkompression, inkrementelles Caching und Skelettprofile sind **nicht implementiert**. Vorschläge dafür stehen unten.

`npm run build` führt **keinen** Blender-Export aus. Das eingecheckte Spiel kann ohne Blender gestartet, getestet und gebaut werden. Änderungen an Quellen müssen dagegen ausdrücklich vor dem Build exportiert werden.

## Bearbeiten und Bilder speichern

1. Die passende Quelle öffnen: `assets/blender/characters/amelie-chibi.blend` oder `assets/blender/items/treasure-chest.blend`. Einzelteile, Geometrie, UVs oder Materialfarben bearbeiten, dabei Quaderstil und Pivot-Vertrag erhalten.
2. Den gepackten Farbatlas im Bildeditor beziehungsweise Texture Paint bearbeiten. UV-Inseln bei Farbänderungen berücksichtigen.
3. **Image → Save All Images**, danach **File → Save**. Nur die `.blend` zu speichern reicht für frische Texture-Paint-Änderungen nicht zuverlässig.
4. Die **aktuelle gepackte Blender-Textur gewinnt** beim Export; daraus werden PNG und eingebetteter GLB-Atlas erzeugt. Eine extern bearbeitete PNG daher zuerst mit **Image → Reload** in Blender laden, anschließend **Image → Save All Images** und **File → Save** ausführen. Ein Export lädt externe PNG-Änderungen nicht stillschweigend über die gepackten Bildpixel.
5. Mit `npm run assets:export` oder gezielt mit `-- --asset treasure-chest` exportieren und im Spiel ansehen. Erst dieser Schritt bringt Blender-Änderungen in die Laufzeit. Betroffene `.blend`, PNG und GLB gemeinsam weitergeben.

### Direkt aus der Blender-Python-Konsole

Für die bereits geöffnete **Schatztruhenquelle**:

```python
from pathlib import Path
import bpy
import runpy

# Vom Quellordner assets/blender/items/ drei Ebenen zur Projektwurzel.
# Dasselbe gilt für assets/blender/characters/.
project = Path(bpy.path.abspath('//')).resolve().parents[2]
export_asset = runpy.run_path(str(project / 'scripts/export_assets.py'))['export_asset']
export_asset('treasure-chest', output=None, texture=None)
```

`None` verwendet die im Katalog registrierten Ausgabepfade. `export_asset` arbeitet auf der aktuellen Szene und verlangt deren passenden Root-/Gruppenvertrag; es öffnet oder speichert keine andere `.blend`. Für Chibi zuerst dessen Quelle öffnen und `export_asset('amelie-chibi', output=None, texture=None)` aufrufen. Der npm-Befehl öffnet die registrierten Quellen dagegen selbst in getrenntem Hintergrund-Blender.

## Achsen und Pivot-Verträge

Blender verwendet +Z oben und -Y vorne. Aus Spielkoordinaten wird `(x, y, z) → (x, -z, y)`; glTF-Y-up-Export liefert wieder +Y oben und +Z vorne im Spiel. Eine Three.js-Einheit entspricht etwa einem Meter. Ursprünge nicht auf Geometriemittelpunkte setzen und Pivot-Transformationen nicht unbesehen anwenden.

### Chibi

`AmelieChibi` enthält `Body`; darunter liegen die vier Empties `LeftArm`, `RightArm`, `LeftLeg`, `RightLeg`. Namen, Hierarchie, Ursprünge und Ruhepose erhalten. Das Root behält seine Skalierung 0,92; `Body` liegt in Spielkoordinaten lokal bei Y=1,05, in Blender entsprechend bei Z=1,05. Die Füße stehen in Ruhe am Boden.

CharacterAnimator bewegt diese lokalen X-/Z-Achsen für Idle, Walk und Action. Root-Position und Heading kommen aus PlayerState; Mesh, Pivot-Animation und Collider bleiben von der Bewegungssimulation getrennt. Armature, AnimationMixer und exportierte Clips sind dafür nicht erforderlich; keine zusätzliche Root-Motion anwenden.

### Schatztruhe

`TreasureChest` enthält die **direkten Geschwister** `ChestBody` und `Lid`. Meshes gehören zur jeweiligen starren Gruppe; der Deckel darf nicht unter `ChestBody` umgehängt werden. `Lid` hat in Spielkoordinaten den lokalen Scharnierpunkt `(0, 0.59, -0.4)`, in Blender `(0, 0.4, 0.59)`. Im geschlossenen Zustand ist die lokale X-Rotation null. Die geschlossenen Modellgrenzen sind min `(-0.51, -0.065, -0.425)` und max `(0.51, 0.7605, 0.4635)`.

Das Material der grünen Schale muss `ChestShell` heißen. Beschläge und andere Materialien bleiben getrennt, damit nur die Schale beim Öffnen umgefärbt wird. Die editierbaren Einzelteile werden nur für den Export innerhalb ihrer Gruppen zusammengefasst.

ChestModel besitzt Root, Deckel und Materialzustand; `setOpen`, `update`, `reset` und `dispose` steuern den Lebenszyklus. Der Deckel dämpft zeitbasiert auf −1,12 Radiant beziehungsweise null. Reset schließt sofort und stellt die ursprüngliche Schalenfarbe wieder her. TestWorld behält Position `(2, 0.035, 0)`, Collider 1,04 × 0,86, Interaktionsradius 2, Rückmeldungen und Funken. Nur die bisherige Codegeometrie wurde durch die texturierte GLB ersetzt. Der Öffnungszustand wird weiterhin nicht gespeichert.

## Laden und prüfen

GLTFLoader lädt beide GLBs relativ zu `import.meta.env.BASE_URL` **vor** `new Game`. Das funktioniert auch bei Veröffentlichung in Repository-Unterverzeichnissen. Solange eines der Modelle fehlt, zeigt `.asset-loading[role=status]` genau „Chibi und Schatztruhe werden geladen …“; Canvas und `window.__game` existieren noch nicht. Erst erfolgreiche Lade- und Vertragsprüfung beider Modelle gibt den Start frei.

Ein fehlendes, beschädigtes oder vertragswidriges Modell zeigt einen sichtbaren `role=alert`: „Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.“ Es startet **kein** spielbarer Fallback. Der spätere HUD-Status ist unabhängig vom Ladestatus. Modelle geben ihre besessenen Geometrien, Materialien und Texturen bei `dispose` frei.

`tests/unit/chest.test.ts` verwendet echte GLB-Geometrie für Grenzen, Scharnier, Öffnen/Schließen bei 30/120 Hz, Reset, getrennte Materialfarben und fehlenden Deckel. Der Node-Helfer entfernt ausschließlich Base-Color-Texturverweise beim Parsen; echte PNG-Dekodierung wird im Browser geprüft. `tests/browser/assets.spec.ts` und `tests/browser/chest.spec.ts` verwenden den echten GLTFLoader samt eingebetteten Bildern. Sie prüfen verzögertes Laden, HTTP-Fehler, Pivot-Verträge und Startbereitschaft; E und Action-Button müssen den tatsächlichen Truhenzustand ändern. `window.__game.snapshot().chest` liefert im Entwicklungsmodus `{ open, lidAngle }`, keine separate Testanimation.

## Konkrete Vorschläge für spätere Exportarbeit

Die folgenden Schritte sind **Vorschläge**, keine vorhandenen Optionen oder zugesagten Budgets:

| Erweiterung | Konkreter Ansatz |
| --- | --- |
| CI-Prüfung und Budgets | Eigenen `--check`-Modus ohne Überschreiben der veröffentlichten Dateien ergänzen: in ein temporäres Verzeichnis exportieren, glTF validieren und pro Asset Dreiecke, Draw Calls, Texturabmessungen sowie GLB-/Texturbytes gegen gemessene, im Katalog festgelegte Grenzen prüfen. |
| Texturkompression | Erst bei gemessenem Download-/GPU-Speicherbedarf KTX2/Basis als getrennten Laufzeit-Schritt erzeugen; editierbare PNGs behalten, Decoder selbst hosten und Farbdarstellung auf Mobilgeräten vergleichen. |
| Inkrementeller Export | Hash aus `.blend`, Katalogeintrag, Exportscript und Blender-Version bilden; Ausgaben nur bei unverändertem Schlüssel und vorhandenen Dateien überspringen. Externe Eingaben gegebenenfalls ebenfalls hashen. |
| Statische Weltkollektionen | Eigenes Exportprofil für ausgewählte Blender-Collections und räumliche Gruppen einführen; Instancing/Culling berücksichtigen und Collider als getrennte, einfache Daten definieren, nicht aus visuellen Dreiecken ableiten. |
| Skelett und Animationsclips | Eigenes Profil mit Bone-/Clip-Namen, Ruhepose, Root-Motion-Regel und Laufzeit-AnimationMixer-Adapter ergänzen; den bestehenden starren Chibi-/Truhenvertrag nicht stillschweigend ersetzen. |

Das aktuelle Projekt bleibt ein kleiner gemeinsamer Export für zwei Assets, keine allgemeine Asset-Engine. Neue Katalogeinträge allein erzeugen noch keine Laufzeitintegration oder Interaktion. Vor zusätzlichen Kompressions-/Geometrie-Decodern erst auf realen iOS-/Android-Geräten messen; das DPR-Limit ersetzt keine Assetbudgets. Fremde Assets nur mit geklärter Herkunft und Lizenz ergänzen.

