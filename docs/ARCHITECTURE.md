# Architektur

## Komponenten

| Bereich | Verantwortung |
| --- | --- |
| main | asynchroner GLB-Start, Ladestatus und sichtbare Startfehler |
| Game | Composition Root nach Assetbereitschaft, Lebenszyklus, Verbindungen und Pausen |
| GameLoop | requestAnimationFrame, Delta-Begrenzung und Suspendieren |
| Config / EventBus | zentrale Parameter / typisierte Benachrichtigungen |
| Player / PlayerState | Position, tatsächliche Geschwindigkeit, Blickrichtung und Animationszustand |
| InputManager | Eingaben zu einer wiederverwendeten Bewegungsabsicht zusammenführen |
| TouchInput / KeyboardInput | Gestenerkennung und Tastenzustände, keine Spielsimulation |
| MovementSystem | normalisierte Bewegung, Beschleunigung, Bremsung und Richtung |
| CollisionSystem | begrenzte Welt und statische, konservative AABB-Kollision |
| InteractionSystem | nächstes Objekt innerhalb seines Radius auswählen und Aktion ausführen |
| StorageSystem | versionierter, validierter Spielstand über austauschbaren StorageBackend |
| CharacterModel / CharacterAnimator | geladene Chibi-GLB und Pivot-Vertrag / weiche prozedurale Animation |
| ChestModel | geladene Schatztruhen-GLB, Scharnier, Öffnungszustand und Schalenfarbe |
| Renderer / SceneManager | WebGL, Qualität und Ressourcen / Licht und Szene |
| CameraController | geglättetes Follow-Ziel und formatabhängige Perspektive |
| TestWorld | Geometrien, Hindernisse, Interaktionen und Zielmarkierung |
| HUD / Menu / Settings | HTML-Overlay, modaler Fokus und Einstellungskopie |

## Datenfluss

```mermaid
flowchart TD
  Asset[Lokale Chibi- und Schatztruhen-GLBs mit eingebetteten Atlanten] --> Loader[GLTFLoader und Vertragsprüfung beider Modelle]
  Loader --> Start[Game starten]
  Pointer[Pointer Events] --> Touch[TouchInput]
  Keys[Tastatur] --> Keyboard[KeyboardInput]
  Touch --> Input[InputManager]
  Keyboard --> Input
  Input --> Movement[MovementSystem]
  Collision[CollisionSystem] --> Movement
  Movement --> State[PlayerState]
  State --> Animator[CharacterAnimator und CharacterModel]
  State --> Camera[CameraController]
  State --> Interaction[InteractionSystem]
  Interaction --> HUD[HTML HUD]
  HUD --> Action[Aktion über Game]
  Action --> Interaction
  State --> Storage[StorageSystem]
  Animator --> Render[Renderer]
  Camera --> Render
```

## Entscheidungen und Grenzen

Die Kamera schaut von +Z zum Charakter; W entspricht -Z, D +X. Es ist keine manuelle Kameradrehung vorhanden. Pointer-Ziele entstehen aus einem Raycast gegen die mathematische Bodenebene, nicht gegen Dekoration. Gehaltene Bildschirmkoordinaten werden während des Kamerafolgens erneut projiziert. So kann der Finger liegen bleiben, während die Welt folgt.

Die Simulation verwendet Delta Time in Sekunden und maximal 50 ms pro Frame. Velocity ist die tatsächlich kollisionsbereinigte Bewegung; Animationen laufen nicht weiter, wenn der Charakter gegen eine Wand drückt. Das Fußvolumen ist ein konservatives Quadrat. Achsweise Sweeps verhindern Tunneln und ermöglichen Gleiten, ohne Physik-Engine. Tap-Ziele innerhalb oder hinter Hindernissen werden beim Blockieren beendet. Es gibt noch keine Pfadsuche, Schwerkraft, Treppen oder dynamische Kollision.

Vor der Konstruktion von Game lädt GLTFLoader `import.meta.env.BASE_URL + 'assets/models/amelie-chibi.glb'` und `'assets/models/treasure-chest.glb'`. Beide PNG-Farbatlanten sind eingebettet; separate Texturabrufe sind nicht nötig. Währenddessen zeigt `.asset-loading[role=status]` „Chibi und Schatztruhe werden geladen …“; Canvas und die Entwicklungsdiagnose `window.__game` existieren noch nicht. Erst nach erfolgreichem Laden und Prüfen beider Assetverträge verschwindet der Ladestatus und Game startet. HTTP-, Parse- oder Vertragsfehler zeigen „Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.“ als sichtbaren Alert; es gibt keinen spielbaren Fallback. Ein späterer HUD-Status ist unabhängig vom Ladestatus.

Der Charakter behält die Empty-Hierarchie `AmelieChibi` → `Body` → `LeftArm`, `RightArm`, `LeftLeg`, `RightLeg`. Heading kommt aus der Simulation, lokale Pivot-Rotationen um X und Z aus dem bestehenden CharacterAnimator. Action überlagert die aktuelle Fortbewegung und kehrt danach automatisch in Idle oder Walk zurück. Eine Armature, AnimationMixer oder exportierte Animationsclips werden dafür nicht benötigt. Das gespeicherte PlayerState.animation ist die beobachtbare Animationsabsicht; Netzwerktransport ist nicht implementiert.

Kanonische Quellen sind `assets/blender/characters/amelie-chibi.blend` und `assets/blender/items/treasure-chest.blend`; `world/` ist für spätere Quellen reserviert. `assets/blender/assets.json` (Version 1) ordnet IDs, Kategorien, Quellen, Roots, Gruppenhierarchien und flache GLB-/PNG-Ausgaben zu. `npm run assets:export` verwendet lokalen Blender über `scripts/export-assets.mjs` / `scripts/export_assets.py`; `-- --asset treasure-chest` exportiert gezielt, `-- --list` prüft und listet den Katalog ohne Blender, `BLENDER_BIN` überschreibt den Programmpfad. Der Export unterstützt starre Gruppen mit einem PNG-Atlas je Asset und mehreren Materialien; Chibi bleibt bei fünf Meshes und einem Material. Er läuft nicht bei `npm run build`. Nach Texture Paint zuerst **Image → Save All Images**, dann **File → Save**; gepackte Blender-Pixel gewinnen, externe PNG-Änderungen zuvor in Blender neu laden. Blender-Änderungen erscheinen erst nach Export im Spiel; TypeScript-Geometrie wird nicht erzeugt. GLB-Reimport ersetzt die `.blend` nicht verlustfrei. Blender: +Z oben, -Y vorne; glTF-Y-up ergibt +Y oben und +Z vorne im Spiel. Die Fotovorlage wird nicht eingebettet.

ChestModel prüft `TreasureChest` mit den direkten Geschwistern `ChestBody` und `Lid` sowie dem Schalenmaterial `ChestShell`. Der Deckel dreht am lokalen Scharnier `(0, 0.59, -0.4)` zeitbasiert um X; nur die Schale wird beim Öffnen umgefärbt. TestWorld platziert das Modell wie zuvor bei `(2, 0.035, 0)`, verwaltet den unveränderten Collider (1,04 × 0,86), den Interaktionsradius 2 und die Funken. Öffnen/Schließen sowie Reset bleiben Spielverhalten; exportierte Animationen oder ein neues Physiksystem sind nicht beteiligt. Der Kistenzustand wird nicht gespeichert.

GameLoop läuft während eines Menüs für die Darstellung weiter, die Spielsimulation pausiert. Bei verborgenem Tab stoppt RAF vollständig. Beim Zurückkehren wird die Zeitbasis neu gesetzt. Eingaben werden bei Menü, Fokusverlust, Sichtbarkeitswechsel und Seitenwechsel gelöscht. WebGL-Kontextverlust pausiert das Spiel bis zur Wiederherstellung.

Grafikqualität begrenzt DPR (1 / 1,5 / 1,75) und Schatten (aus / 1024 / 2048). Geometrien und Materialien werden innerhalb ihrer Besitzer geteilt; wiederholte statische Weltgeometrie wird pro Geometrie-/Materialpaar instanziert. TestWorld, CharacterModel und ChestModel entfernen ihre Roots und entsorgen ihre besessenen Ressourcen; SceneManager entsorgt verbleibende Szenenressourcen und Shadow Maps. HUD-Updates sind auf zehn pro Sekunde begrenzt, Speicherung auf geänderte Positionen etwa einmal pro Sekunde sowie Einstellungs- und Lebenszyklusereignisse. Im Hot Path werden Vektoren und Eingabeobjekte wiederverwendet.

## Erweiterungen

**Neue Karte:** TestWorld durch eine Klasse mit denselben Lebenszyklus-, Hindernis-, Interaktions- und Marker-Verträgen ersetzen; Weltgrenzen und Startpunkt in Config anpassen. Karte und Collider müssen dieselben Weltkoordinaten verwenden. Gespeicherte Positionen werden gegen die neue Karte geprüft.

**Neue Interaktion:** InteractiveObject mit eindeutiger ID, Namen, Weltposition, Radius, Beschreibung und action registrieren. Die Aktion liefert einen deutschen Rückmeldungstext. Türen können Colliderzustände ändern; NPCs später einen Dialogdienst ansprechen. Die Auswahl ist entfernungsbasiert und berücksichtigt noch keine Sichtlinie.

**Neue Animation / Figur:** CharacterModel verwendet ausschließlich die exportierte Chibi-GLB mit den benannten Schulter-/Hüftpivots. Geometrie und Materialien gehören dem Modell; die Animation bleibt unabhängig von der Bewegung. Geometrie und Farben in der kanonischen `.blend` beziehungsweise im Atlas ändern, anschließend GLB exportieren und den Pivot-Vertrag erhalten. Es gibt keine Variantenwahl und keinen zusätzlichen Vorschau-Renderer. Alte Figurenauswahlen im gespeicherten Einstellungsobjekt werden wie unbekannte Felder ignoriert, Position und übrige Einstellungen bleiben erhalten. Für völlig andere Darstellungen Adapter und Animator gemeinsam austauschen; MovementSystem und PlayerState bleiben erhalten. Siehe ASSET_GUIDE. Neue Zustände im AnimationState-Vertrag und HUD lokalisieren.

**Pixel-GUI:** Das HTML-Overlay verwendet deckende helle Panels, kantige 3px-Konturen und harte versetzte Schatten. Pixelify Sans 600 wird als lokaler Latin-Font gebündelt, Systemschrift bleibt für längere Texte erhalten. CSS-Untergrenzen sichern 16px Text, 18px Formularlabels und 22px Buttons auch bei 85 % GUI-Größe. Kleine Ansichten lassen sekundäre Beschreibungen weg; native Dialoge bleiben scrollbar. Die GUI verändert weder Canvas-Touch-Verhalten noch Simulation.

**Backend / Multiplayer:** Eingabeabsichten serialisieren, Serverzustand getrennt von interpolierter Darstellung halten. StorageBackend ist synchron und eignet sich für lokalen Cache; ein asynchrones Backend erhält einen eigenen Dienst und Ladeablauf, keine versteckten Netzwerkzugriffe im Frame-Loop. Vor autoritativem Multiplayer feste Simulationsschritte, Sequenznummern und Snapshots ergänzen. EventBus dient nur lokalen Meldungen, nicht als Netzwerkprotokoll.

**Diagnose:** Im Vite-Entwicklungsmodus stellt window.__game.snapshot() eine schreibgeschützte Momentaufnahme bereit, einschließlich `chest: { open, lidAngle }` für den tatsächlichen Öffnungszustand und Deckelwinkel. Der Produktionsbuild enthält diese globale Schnittstelle nicht.
