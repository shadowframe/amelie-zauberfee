# Blender-, GLB- und Asset-Leitfaden

## Kanonische Quellen und Laufzeitdateien

Chibi, Schatztruhe, Baum, Busch, Blumenbeet, Hecke, Steine, Straßenkacheln und das Haus sind lokale, editierbare Blender-Assets. Der Boden und weitere Szenenelemente entstehen im Code. Keine Fotovorlage ist in `.blend`, Atlas oder GLB eingebettet. Fremde Modelle oder Audioquellen sind nicht nötig.

```text
assets/blender/
  assets.json
  characters/amelie-chibi.blend
  items/treasure-chest.blend
  world/tree.blend
  world/bush.blend
  world/flower-patch.blend
  world/hedge.blend
  world/stone.blend
  world/road.blend
  world/house.blend
  world/house-teal.blend
```

`characters/`, `items/` und `world/` ordnen die **Quellen**, nicht die öffentlichen URLs.

| Asset | Editierbarer PNG-Farbatlas | Laufzeitmodell |
| --- | --- | --- |
| Chibi | `public/assets/textures/amelie-chibi-basecolor.png` | `public/assets/models/amelie-chibi.glb` |
| Schatztruhe | `public/assets/textures/treasure-chest-basecolor.png` | `public/assets/models/treasure-chest.glb` |
| Baum | `public/assets/textures/tree-basecolor.png` | `public/assets/models/tree.glb` |
| Busch | `public/assets/textures/bush-basecolor.png` | `public/assets/models/bush.glb` |
| Blumenbeet | `public/assets/textures/flower-patch-basecolor.png` | `public/assets/models/flower-patch.glb` |
| Hecke | `public/assets/textures/hedge-basecolor.png` | `public/assets/models/hedge.glb` |
| Steine | `public/assets/textures/stone-basecolor.png` | `public/assets/models/stone.glb` |
| Straßenkacheln | `public/assets/textures/road-basecolor.png` | `public/assets/models/road.glb` |
| Haus | `public/assets/textures/house-basecolor.png` | `public/assets/models/house.glb` |
| Haus mit türkiser Fassade | `public/assets/textures/house-teal-basecolor.png` | `public/assets/models/house-teal.glb` |

Die öffentlichen Pfade bleiben flach; insbesondere ändert sich die bestehende Chibi-URL nicht. Jede GLB enthält ihren PNG-Atlas, das Spiel lädt die editierbaren PNGs nicht separat. Ein GLB-Reimport nach Blender ist **kein vollständig verlustfreier Roundtrip**: Für die Laufzeit zusammengefasste Teile ersetzen die ursprüngliche Bearbeitungsstruktur nicht. Geometrie, UVs und Materialien immer in der kanonischen `.blend` bearbeiten; es gibt keinen TypeScript-Geometriecode zu regenerieren.

## Gemeinsamer Katalog und vorhandener Export

`assets/blender/assets.json` enthält `version: 1` und eine `assets`-Liste. Jeder Eintrag beschreibt `id`, `category`, `source`, `root`, `output`, `texture` sowie `groups` mit `name` und `parent`. Pfade beziehen sich auf die Projektwurzel. `--list` zeigt die registrierten IDs.

```bash
npm run assets:export                          # Alle Katalogeinträge exportieren
npm run assets:export -- --asset treasure-chest # Nur diese ID exportieren
npm run assets:export -- --asset tree           # Nur den Baum exportieren
npm run assets:export -- --asset bush           # Nur den Busch exportieren
npm run assets:export -- --asset flower-patch   # Nur das Blumenbeet exportieren
npm run assets:export -- --asset hedge          # Nur die Hecke exportieren
npm run assets:export -- --asset stone          # Nur die Steine exportieren
npm run assets:export -- --asset road           # Nur die Straßenkacheln exportieren
npm run assets:export -- --asset house          # Nur das Haus exportieren
npm run assets:export -- --list                # Katalog prüfen und ohne Blender auflisten
BLENDER_BIN=/pfad/zu/blender npm run assets:export
```

`scripts/export-assets.mjs` prüft Katalogversion, eindeutige IDs, Kategorien, Pfade, Gruppenhierarchie und vorhandene Quelldateien. Für den eigentlichen Export startet es lokalen Blender im Hintergrund mit Factory-Startup und der registrierten Quelle; die offene Blender-Arbeitsszene wird nicht verändert. `BLENDER_BIN` überschreibt den Programmpfad. `scripts/export_assets.py` prüft die aktuelle Szene: benannte Root-/Gruppen-Empties mit passender Hierarchie, nichtleere Gruppen, direkt zugeordnete Meshes, UVs, Materialbelegung und einen gemeinsamen bearbeitbaren PNG-Atlas.

**Unterstützte Profile:** starre Gruppen (Standard) sowie das optionale Profil `animation.profile: "skeletal"`. Starre Gruppen werden wie bisher zu Laufzeitmeshes zusammengefasst. Das Skelettprofil erhält Armature, Skins und die drei benannten Aktionen `Idle`, `Walk` und `Action`; es exportiert sie als glTF-Animationen und lässt die Meshes getrennt, damit Vertexgewichte und Armature-Modifier erhalten bleiben. Beide Profile verwenden genau einen PNG-Atlas pro Asset; mehrere Materialien sind möglich. Die Truhe trennt `ChestShell` von Messingbeschlägen. Die Atlastextur führt direkt zur Base Color oder wird mit einer konstanten Farbe multipliziert: dafür einen modernen **Mix**-Node im Modus **Color / Multiply**, Faktor 1 und ohne Ergebnis-Clamping verwenden. Der ältere **MixRGB**-Node wird abgelehnt, weil Blender 5.3 dessen Farbfaktor beim glTF-Export verlieren kann. Die aktuelle Chibi-Quelle bleibt beim starren Profil mit fünf Laufzeitmeshes und einem Material. Der Export speichert die Quelle nicht neu und erzeugt keine Collider oder Spielregeln.

`--list` prüft den Katalog, **nicht** Blender-Geometrie, Action-Kurven oder Bilder; diese Prüfung erfolgt beim Export. Assetbudgets, Texturkompression und inkrementelles Caching sind nicht implementiert.

`npm run build` führt **keinen** Blender-Export aus. Das eingecheckte Spiel kann ohne Blender gestartet, getestet und gebaut werden. Änderungen an Quellen müssen dagegen ausdrücklich vor dem Build exportiert werden.

## Bearbeiten und Bilder speichern

1. Die passende Quelle aus `assets/blender/characters/`, `assets/blender/items/` oder `assets/blender/world/` öffnen. Einzelteile, Geometrie, UVs oder Materialfarben bearbeiten, dabei Quaderstil und Pivot-Vertrag erhalten.
2. Den gepackten Farbatlas im Bildeditor beziehungsweise Texture Paint bearbeiten. UV-Inseln bei Farbänderungen berücksichtigen.
3. **Image → Save All Images**, danach **File → Save**. Nur die `.blend` zu speichern reicht für frische Texture-Paint-Änderungen nicht zuverlässig.
4. Die **aktuelle gepackte Blender-Textur gewinnt** beim Export; daraus werden PNG und eingebetteter GLB-Atlas erzeugt. Eine extern bearbeitete PNG daher zuerst mit **Image → Reload** in Blender laden, anschließend **Image → Save All Images** und **File → Save** ausführen. Ein Export lädt externe PNG-Änderungen nicht stillschweigend über die gepackten Bildpixel.
5. Mit `npm run assets:export` oder gezielt mit `-- --asset bush` beziehungsweise `-- --asset flower-patch` exportieren und im Spiel ansehen. Erst dieser Schritt bringt Blender-Änderungen in die Laufzeit. Betroffene `.blend`, PNG und GLB gemeinsam weitergeben.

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

Die Pivot-Empties bewahren die Gelenkpositionen des starren Modells als Assetvertrag. Für Amélie sind die Blender-Clips `Idle`, `Walk` und `Action` verbindlich; `CharacterAnimator` spielt sie mit dem Three.js-`AnimationMixer`. Root-Position und Heading kommen aus PlayerState, die Clips bleiben In-Place. Mesh, Animation und Collider bleiben von der Bewegungssimulation getrennt.

### Schatztruhe

`TreasureChest` enthält die **direkten Geschwister** `ChestBody` und `Lid`. Meshes gehören zur jeweiligen starren Gruppe; der Deckel darf nicht unter `ChestBody` umgehängt werden. `Lid` hat in Spielkoordinaten den lokalen Scharnierpunkt `(0, 0.59, -0.4)`, in Blender `(0, 0.4, 0.59)`. Im geschlossenen Zustand ist die lokale X-Rotation null. Die geschlossenen Modellgrenzen sind min `(-0.51, -0.065, -0.425)` und max `(0.51, 0.7605, 0.4635)`.

Das Material der grünen Schale muss `ChestShell` heißen. Beschläge und andere Materialien bleiben getrennt, damit nur die Schale beim Öffnen umgefärbt wird. Die editierbaren Einzelteile werden nur für den Export innerhalb ihrer Gruppen zusammengefasst.

ChestModel besitzt Root, Deckel und Materialzustand; `setOpen`, `update`, `reset` und `dispose` steuern den Lebenszyklus. Der Deckel dämpft zeitbasiert auf −1,12 Radiant beziehungsweise null. Reset schließt sofort und stellt die ursprüngliche Schalenfarbe wieder her. Die [Levelkarte](levelmaps/README.md) gibt die Position der Truhe vor; Collider 1,04 × 0,86, Interaktionsradius 2, Rückmeldungen und Funken bleiben Laufzeitverhalten. Beide Karten nutzen dasselbe Modell. Der Öffnungszustand wird nicht gespeichert und beim Kartenwechsel zurückgesetzt.

### Baum

Die Baumquelle `assets/blender/world/tree.blend` enthält das Root-Empty `Tree` und die starren Gruppen `Trunk` und `Crown`. Alle Karten verwenden das exportierte Modell; die Levelkarte bestimmt die Positionen, die Laufzeit die Kollisionskörper. Nach Änderungen die Baumquelle speichern und mit `npm run assets:export -- --asset tree` GLB und Atlas aktualisieren.

### Büsche und Blumenbeete

`Bush` enthält die Gruppen `BushLight` und `BushSage`, `FlowerPatch` die Gruppen `FlowersPink` und `FlowersYellow`. Jede Gruppe enthält eine vollständige Variante; die Laufzeit zeigt pro Instanz nur eine davon. Farben und Geometrie kommen aus Blender, Positionen, Bodenflecken und Busch-Collider bleiben in der Laufzeit. Beide Varianten in Blender bearbeiten und ihre benannten Gruppen beibehalten.

### Hecken

`Hedge` enthält die Gruppen `HedgeBase` und `HedgeTop`. Beide sind in Blender je eine Einheit breit und tief. Das Spiel skaliert sie für jede der vier Seiten der umlaufenden Begrenzungshecke unabhängig in X und Z. Farben und Grundgeometrie kommen aus Blender; Platzierung und Collider bleiben in der Laufzeit.

### Steine

`Stone` enthält die starre Gruppe `StoneCluster` mit Hauptstein und kleinerem Bruchstück. Der Pivot sitzt auf Bodenhöhe und bleibt beim Bearbeiten unverändert. Im Spiel startet der Hauptstein an Y=0, seine Oberkante liegt bei Y=0,75 vor der Platzierungsskalierung. Das Modell muss am Boden in den Collider passen (X von −0,825 bis 0,825, Z von −0,625 bis 0,625). Alle `S`-Kacheln nutzen dieselbe exportierte Geometrie in unterschiedlichen Größen. Die ASCII-Karte bestimmt Positionen, das Spiel verwaltet die Collider. Nach dem Speichern mit `npm run assets:export -- --asset stone` exportieren.

### Straßenkacheln

`Road` enthält zwei direkte Gruppen: `RoadStraight` (Gerade) und `RoadCrossing` (Vierwegekreuzung). Beide Kacheln liegen am selben Ursprung; Blender öffnet die Gerade in der lokalen Ansicht. Mit **Num /** zurück zur Gesamtansicht wechseln und die gewünschte Kachel zur Bearbeitung isolieren. Eine Kachel belegt 2,4 × 2,4 Spieleinheiten; die Fahrbahn ist 2,2 Einheiten breit und reicht an den Anschlüssen bis zur Kachelgrenze. Die Gerade läuft ungedreht entlang der Blender-Y-Achse (im Spiel entlang Z). Die Kreuzungsmitte bleibt ohne Markierung, damit sich die unterbrochenen Mittellinien der Zufahrten nicht überlagern.

Ursprünge, Anschlüsse und Oberkanten beider Kacheln beim Bearbeiten erhalten. Im gepackten Farbatlas liegen von links nach rechts Asphalt, Flanken und Mittelstrich. Mit der Vertexgruppe `Center Dash` lässt sich der Mittelstrich in Blender auswählen. Nach dem Speichern mit `npm run assets:export -- --asset road` exportieren. Zum Umlegen oder Verlängern der Straße oder zum Anlegen einer weiteren Karte genügen die [ASCII-Levelkarten](levelmaps/README.md), kein Blender-Export.

## Laden und prüfen

GLTFLoader lädt alle Spielmodelle relativ zu `import.meta.env.BASE_URL` **vor** `new Game`. Das funktioniert auch bei Veröffentlichung in Repository-Unterverzeichnissen. Solange eines der Modelle fehlt, zeigt `.asset-loading[role=status]` genau „Chibi und Schatztruhe werden geladen …“; Canvas und `window.__game` existieren noch nicht. Erst erfolgreiche Lade- und Vertragsprüfung aller Modelle gibt den Start frei.

Ein fehlendes, beschädigtes oder vertragswidriges Modell zeigt einen sichtbaren `role=alert`: „Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.“ Es startet **kein** spielbarer Fallback. Der spätere HUD-Status ist unabhängig vom Ladestatus. Modelle geben ihre besessenen Geometrien, Materialien und Texturen bei `dispose` frei.

`tests/unit/chest.test.ts` verwendet echte GLB-Geometrie für Grenzen, Scharnier, Öffnen/Schließen bei 30/120 Hz, Reset, getrennte Materialfarben und fehlenden Deckel. Der Node-Helfer entfernt ausschließlich Base-Color-Texturverweise beim Parsen; echte PNG-Dekodierung wird im Browser geprüft. `tests/browser/assets.spec.ts` und `tests/browser/chest.spec.ts` verwenden den echten GLTFLoader samt eingebetteten Bildern. Sie prüfen verzögertes Laden, HTTP-Fehler, Pivot-Verträge und Startbereitschaft; E und Action-Button müssen den tatsächlichen Truhenzustand ändern. `window.__game.snapshot().chest` liefert im Entwicklungsmodus `{ open, lidAngle }`, keine separate Testanimation.

## Amélies Skelett- und Clipprofil

Das Skelettprofil ist im Katalog für `amelie-chibi` aktiviert. `assets/blender/characters/amelie-chibi.blend` enthält das Rig `AmelieRig` mit den Clips `Idle`, `Walk` und `Action`; `treasure-chest.blend` bleibt ein starres Asset. Amélies bestehende Pivot-Empties bleiben im Asset erhalten. In der Runtime spielt `CharacterAnimator` die drei GLB-Clips mit einem `AnimationMixer` ab.

### Clips in Blender abspielen

1. Öffne `assets/blender/characters/amelie-chibi.blend`.
2. Wähle im Outliner **AmelieRig**. Damit die Knochen vor dem Mesh sichtbar bleiben: Armature-Daten → **Viewport Display → In Front** aktivieren.
3. Stelle einen Editor über das Editor-Typ-Menü auf **Dope Sheet** und wähle im Modus-Menü **Action Editor**.
4. Wähle im Action-Datenblock-Menü **Idle**, **Walk** oder **Action**. Für diese Clips den Abspielbereich auf **1–25** setzen.
5. Drücke **Leertaste** zum Starten und Stoppen. Mit **Home** passt du die Keyframes im Action Editor ein.

Der Blender-Zeitrahmen wiederholt den Clip innerhalb des Abspielbereichs. Im Spiel werden `Idle` und `Walk` wiederholt, `Action` dagegen einmalig abgespielt.

**Idle — Frames 1, 13 und 25:**

![Blender-Viewport: Amélies Idle-Clip an drei Frames.](images/amelie-idle-frames.png)

**Walk — Frames 1, 7, 13, 19 und 25:**

![Blender-Viewport: Amélies Walk-Clip an fünf Frames.](images/amelie-walk-frames.png)

### Rig und Aktionen bearbeiten

- Root-Empty beibehalten. Das Armature-Objekt mit dem in `animation.armature` genannten Namen muss unter dem Asset-Root liegen; jedes skinned Mesh ist ein direktes Kind der Armature, behält UVs/Materialien und bekommt einen Armature-Modifier, der genau auf diese Armature zeigt. Der direkte Parent ist wichtig für den Blender-glTF-Exporter.
- Bones eindeutig benennen. In `animation.bones` alle Bones aufführen, die zum Skelettvertrag gehören; jeder dieser Namen muss als Vertex Group auf mindestens einem skinned Mesh vorkommen. `animation.rootBone` muss sowohl in der Bone-Liste als auch im Armature-Datablock vorhanden sein.
- Amélies Bone-Köpfe sitzen in Ruhepose auf den entsprechenden Pivot-Empties. Beim Verschieben eines Gelenks den Pivot im Raum der Armature vergleichen, nicht seine Position relativ zu `Body` übernehmen. Die lokalen Bone-Achsen folgen den Spielachsen: +X rechts, +Y oben und +Z nach vorn. Arme und Beine schwingen um X, seitliche Neigung erfolgt um Z.
- Gewichtung vor dem Export in Ruhepose prüfen. Meshes des Skelettprofils dürfen nur den konfigurierten Armature-Modifier verwenden; zusätzliche Modifier sind absichtlich abgelehnt, damit der Export Skin-Daten nicht versehentlich anwendet oder verliert.
- Drei Blender-Aktionen mit exakt den Namen `Idle`, `Walk` und `Action` anlegen und der Armature zuweisen. `Idle` und `Walk` sind wiederholbare In-Place-Clips; `Action` wird einmal abgespielt und kann währenddessen nicht erneut ausgelöst werden. Clips sollen eine positive Dauer besitzen und dieselbe Ruhepose als Basis verwenden.
- `rootMotion: "in-place"` ist verbindlich: Armature-Objekt und `rootBone` dürfen in den drei Aktionen keine animierte Ortsänderung haben. Bewegung und Heading bleiben in PlayerState / CharacterModel-Root; keine Root-Motion oder zusätzliche Laufbewegung aus dem Clip exportieren.
- Ruhepose und Bone-Namen nach dem Export nicht stillschweigend ändern. `export_rest_position_armature` exportiert die Armature mit ihrer Ruhepose als Restpose.

### 2. Katalogeintrag und Export

Für Amélie ist das Profil bereits in `assets/blender/assets.json` unter `amelie-chibi` eingetragen. Beim Umbau eines weiteren Assets müssen `animation.armature`, `rootBone`, `bones`, `clips` und `rootMotion` zu den tatsächlichen Blender-Namen passen. `groups` bleibt für Amélie gesetzt, damit die bestehenden Pivot-Empties Teil des Assetvertrags bleiben.

```json
"animation": {
  "profile": "skeletal",
  "armature": "AmelieRig",
  "rootBone": "Root",
  "rootMotion": "in-place",
  "bones": ["Root", "Body", "LeftArm", "RightArm", "LeftLeg", "RightLeg"],
  "clips": { "Idle": "Idle", "Walk": "Walk", "Action": "Action" }
}
```

Der Katalogeintrag erzeugt kein Rig und keine Aktionen. Rig, Vertex Groups und Clips müssen in der kanonischen `.blend` vorhanden sein.

### 3. Exportieren und prüfen

```bash
npm run assets:export -- --asset amelie-chibi
npm run assets:export -- --list
npm run check
npm run test
npm run build
```

Der Node-Wrapper prüft Profilform, Pflichtclips, eindeutige Bone-Namen und Root-Motion-Modus. Blender prüft Root/Armature, Bone- und Vertex-Group-Namen, alle drei Actions und Root-Bone-Translation; danach exportiert glTF Armature, Skins und Actions im GLB. Bei Fehlern vor dem Export eine Meldung mit Asset und Vertrag erhalten; die `.blend` wird vom Script nicht gespeichert. `--list` prüft nur den Katalog und ersetzt den Export nicht.

### Laufzeitadapter

`CharacterModel.load()` übernimmt `gltf.animations`. Der Character-Vertrag verlangt ein Skin und alle drei exakt benannten Blender-Clips; fehlende Clips oder ein fehlendes Skin verhindern den Spielstart sichtbar. `CharacterAnimator` spielt Idle/Walk in Schleife, Action einmalig, blendet Zustände über den Mixer und kehrt nach Action entsprechend der tatsächlichen Laufgeschwindigkeit zu Idle oder Walk zurück. `reset()` startet Idle neu. Ein GLB mit nur einem Teil der Pflichtclips oder ohne Skin stoppt den Start sichtbar; einen Pivot-Animationsfallback gibt es nicht. Amélies aktuelle GLB enthält das Skelett und die drei Clips; die Schatztruhe bleibt unverändert starr.

`animation.bones` dokumentiert und prüft das Blender-Rig, die glTF-Runtime bindet die Clips über die exportierten Bone-Targets. `AnimationMixer` besitzt keine Simulation: die äußere Character-Root-Position und Heading bleiben wie bisher unter Game/PlayerState-Kontrolle.

## Konkrete Vorschläge für spätere Exportarbeit

Die folgenden Schritte sind **Vorschläge**, keine vorhandenen Optionen oder zugesagten Budgets:

| Erweiterung | Konkreter Ansatz |
| --- | --- |
| CI-Prüfung und Budgets | Eigenen `--check`-Modus ohne Überschreiben der veröffentlichten Dateien ergänzen: in ein temporäres Verzeichnis exportieren, glTF validieren und pro Asset Dreiecke, Draw Calls, Texturabmessungen sowie GLB-/Texturbytes gegen gemessene, im Katalog festgelegte Grenzen prüfen. |
| Texturkompression | Erst bei gemessenem Download-/GPU-Speicherbedarf KTX2/Basis als getrennten Laufzeit-Schritt erzeugen; editierbare PNGs behalten, Decoder selbst hosten und Farbdarstellung auf Mobilgeräten vergleichen. |
| Inkrementeller Export | Hash aus `.blend`, Katalogeintrag, Exportscript und Blender-Version bilden; Ausgaben nur bei unverändertem Schlüssel und vorhandenen Dateien überspringen. Externe Eingaben gegebenenfalls ebenfalls hashen. |
| Statische Weltkollektionen | Eigenes Exportprofil für ausgewählte Blender-Collections und räumliche Gruppen einführen; Instancing/Culling berücksichtigen und Collider als getrennte, einfache Daten definieren, nicht aus visuellen Dreiecken ableiten. |
| Asset-spezifische Laufzeitintegration | Neue Katalogeinträge benötigen weiterhin eine explizite URL, einen passenden Model-Adapter und echte Assettests; der Export allein registriert kein Asset im Spiel. |

Das aktuelle Projekt bleibt ein kleiner gemeinsamer Export, keine allgemeine Asset-Engine. Neue Katalogeinträge allein erzeugen noch keine Laufzeitintegration oder Interaktion. Vor zusätzlichen Kompressions-/Geometrie-Decodern erst auf realen iOS-/Android-Geräten messen; das DPR-Limit ersetzt keine Assetbudgets. Fremde Assets nur mit geklärter Herkunft und Lizenz ergänzen.


## Hauskollision

In beiden Hausdateien liegt ein Würfel namens `Collider` direkt unter `House`. Im Edit Mode kannst du seine Vertices verschieben und die Box an Wände und Veranda anpassen. Die Box als Mesh behalten und ihren Namen sowie die Elternzuordnung erhalten. Die Box wird mit der jeweiligen Hausdatei exportiert und im Spiel unsichtbar geschaltet. Die exportierten Dreiecke bestimmen die Kollision inklusive Skalierung. Niedrige Oberflächen können als Landeflächen dienen. Die äußeren Grenzen dienen nur der schnellen Vorauswahl. Bei älteren GLBs ohne `Collider` verwendet das Spiel die Geometrie unter `HouseStructure` und `RearVeranda` inklusive Dachüberständen. `Site` bleibt ausgeschlossen.

Nach Änderungen in Blender das jeweilige Haus erneut exportieren. Für den Export eines Hauses ist der im Katalog eingetragene Collider erforderlich.
