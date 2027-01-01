# Verbindliche Regeln für Coding-Agenten

## Projekt und Zuständigkeit

- Three.js, TypeScript Strict Mode, Vite, natives HTML/CSS. Keine zusätzliche Game Engine und kein UI-Framework ohne begründete Freigabe.
- Verbindlicher Grafikstil: grobe Voxel-Welt und ausschließlich das Chibi-Voxelmädchen mit braunen schulterlangen Haaren, rosa Oberteil und kurzer Denim-Latzhose. Keine Variantenwahl, runden Körperteile oder feinen Haarsträhnen; breite Haar- und Kleidungsquader bevorzugen.
- GUI: kantige Pixel-Panels statt Glas/Blur, lokal eingebundene Pixelify Sans für Titel und Buttons, gut lesbare Systemschrift für Fließtext. Sichtbare Texte mindestens 16 CSS-Pixel, Formularlabels mindestens 18 Pixel und Buttons mindestens 22 Pixel; auf kleinen Geräten Inhalte kürzen, nicht die Schrift unter diese Grenzen verkleinern. Kontrast mindestens 4,5:1 für normale Texte.
- Funktionierende Komponenten erhalten. Änderungen klein, modular und nachvollziehbar halten.
- Eingabe, Simulation und Darstellung getrennt halten. PlayerState darf keine Meshes oder DOM-Elemente enthalten. Keine DOM-Abfragen in Bewegungs- oder Kollisionssystemen.
- Konfiguration in src/core/Config.ts, gemeinsame Verträge in src/types/index.ts. Keine unkontrollierten any-Typen.
- Keine Multiplayer-Server, Audioinhalte oder externen Assets ungefragt ergänzen.
- Kanonische Quellen liegen nach Kategorie unter `assets/blender/characters/amelie-chibi.blend` und `assets/blender/items/treasure-chest.blend`; `assets/blender/world/` ist für spätere Weltquellen reserviert. Nicht TypeScript oder reimportierte GLBs zur Quelle machen. Benannte Einzelteile und UVs dort bearbeiten; Farbatlanten: `public/assets/textures/{amelie-chibi,treasure-chest}-basecolor.png`. Fotovorlage nicht einbetten. Quellen und Ausgaben ausschließlich über den gemeinsamen Katalog `assets/blender/assets.json` zuordnen; öffentliche GLB-/PNG-Pfade bleiben flach.
- `AmelieChibi` → `Body` → `LeftArm`, `RightArm`, `LeftLeg`, `RightLeg` als Empty-Hierarchie einschließlich Ursprüngen und Ruhepose erhalten. Blender: +Z oben, -Y vorne; Spiel: +Y oben, +Z vorne. Keine Armature oder Animationsclips für den bestehenden Pivot-Animator erforderlich.
- Schatztruhen-Vertrag: `TreasureChest` mit direkt darunterliegenden Geschwistern `ChestBody` und `Lid`; lokales Scharnier von `Lid` in Spielkoordinaten `(0, 0.59, -0.4)`. Die grüne Schale heißt als Material `ChestShell`; Beschläge getrennt halten, damit sie beim Öffnen nicht mitgefärbt werden. Collider, Radius, Deckelanimation und Funken gehören weiter zur Laufzeit, nicht zum Export.
- Nach Texture Paint **Image → Save All Images**, danach **File → Save**. Die aktuelle gepackte Blender-Textur gewinnt beim Export; externe PNG-Änderungen zuerst mit **Image → Reload** laden und anschließend Bilder sowie `.blend` speichern.
- Nach Assetänderungen `npm run assets:export` mit lokalem Blender ausführen (`BLENDER_BIN` überschreibt den Programmpfad). `-- --asset treasure-chest` wählt ein Asset, `-- --list` prüft und listet den Katalog ohne Blender. `scripts/export-assets.mjs` / `scripts/export_assets.py` unterstützen derzeit starre Gruppen und einen gemeinsamen PNG-Atlas je Asset, auch mit mehreren Materialien. Chibi: fünf Meshes, ein Material. Beide GLBs enthalten den Atlas. Export gehört nicht zu `npm run build`; Blender-Änderungen sind erst danach im Spiel sichtbar. Keine prozedurale TypeScript-Quelle regenerieren. CI-`--check`, Budgets, Kompression, Hash-Cache, Weltkollektionen und Skelett-/Clip-Profile sind Vorschläge, keine vorhandenen Funktionen.

## Laufzeitinvarianten

- Delta Time in Sekunden, keine bildabhängigen Bewegungen. Suspendierte Zeit nicht nachsimulieren.
- Pointer Events, genau ein primärer Pointer, Pointer Capture. pointercancel, lostpointercapture, blur, Menü und Sichtbarkeitswechsel räumen Zustände und Timer auf.
- GUI darf keine Weltbewegung auslösen. Keine virtuellen Steuerkreuze oder Joysticks.
- Diagonale Geschwindigkeit begrenzen. Kollisionsprüfung immer vor Positionsübernahme. Gespeicherte Positionen gegen die aktuelle Karte prüfen.
- Keine unnötigen Allokationen im Frame-Loop. Geometrien und Materialien teilen, Besitzer eindeutig definieren und beim Entfernen freigeben.
- Listener mit AbortController oder eindeutiger Abmeldung verwalten. Timer, RAF, ResizeObserver und Grafikressourcen in dispose aufräumen.
- Mindestens 44 CSS-Pixel pro Touch-Ziel, iOS Safe Areas, 320px Hochformat und kurzes Querformat berücksichtigen. Menüs per Tastatur und Screenreader zugänglich halten.
- Browserdaten sind nicht vertrauenswürdig; versionieren und validieren. Fehler verständlich melden, ohne das Spiel wegen nicht verfügbarer Speicherung unspielbar zu machen.
- Vor `new Game` muss `GLTFLoader` beide Modelle über `import.meta.env.BASE_URL + 'assets/models/amelie-chibi.glb'` beziehungsweise `'assets/models/treasure-chest.glb'` geladen und ihre Verträge geprüft haben. Währenddessen `.asset-loading[role=status]` mit „Chibi und Schatztruhe werden geladen …“, noch kein Canvas und kein `window.__game`. Bei Assetfehlern sichtbarer `role=alert` mit „Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.“, kein spielbarer Fallback.

## Prüfung vor Abschluss

- npm run check und npm run build für Typen und statisches Deployment.
- npm run test für die kleinen, isolierten Simulationstests.
- npm run test:e2e für Änderungen an Eingaben, Kamera oder UI; zuvor npx playwright install chromium.
- Relevante Randfälle testen: Tap, Hold, Drag, Release, Abbruch, Fokusverlust, WASD, Diagonalen, Hindernisse, Interaktionsradius, Menü, Hoch-/Querformat und kleine Displays. Assettests verwenden echte GLBs samt eingebettetem Atlas; solange eines der Modelle fehlt, bleibt der Start gesperrt. HTTP-Fehler und fehlende Pivots müssen sichtbar und ohne gestartetes Spiel enden. Schatztruhentests prüfen echte Bounds, Scharnier, zeitbasierte Deckelbewegung, getrennte Materialfarben und Reset; Browserinteraktion prüft den tatsächlichen Deckelzustand im Entwicklungssnapshot.
- Sichtbare Änderungen im Browser ansehen. Emulation und echte Hardwareprüfung klar unterscheiden; keine ungemessenen FPS versprechen.
- Neue Tests prüfen beobachtbares Verhalten, keine Quelltextfragmente oder interne Verdrahtung. Keine Tests abschwächen, um Fehler zu verdecken.
- README und passende Dokumente bei veränderten Nutzerverträgen aktualisieren.
