# Verbindliche Regeln für Coding-Agenten

## Projektumfang und Stil

- Three.js, TypeScript im Strict-Modus, Vite sowie natives HTML/CSS. Keine Game-Engine, kein UI-Framework und keine Backend-/Multiplayer-Infrastruktur ergänzen.
- Die Welt bleibt eine grobe Voxel-Lichtung; die einzige Spielfigur ist Amélie: Chibi-Voxelmädchen mit braunen schulterlangen Haaren, rosa Oberteil und kurzer Denim-Latzhose. Keine Figurenvarianten, runden Körperteile oder feinen Haarsträhnen; breite Quader bevorzugen.
- Keine Audioinhalte oder externen Assets ungefragt ergänzen. Die Lautstärkeeinstellung ist vorbereitet, es wird derzeit kein Ton abgespielt.
- Funktionierende Komponenten erhalten. Änderungen klein, modular und nachvollziehbar halten; keine Vorschläge oder geplanten Funktionen als implementiert behandeln.

## Architektur und Laufzeit

- Zuständigkeiten der bestehenden Module erhalten: `main` lädt und prüft Assets; `Game` setzt das Spiel zusammen und verwaltet Lebenszyklus/Pause; Eingabe (`InputManager`, `TouchInput`, `KeyboardInput`), Simulation (`MovementSystem`, `CollisionSystem`, `InteractionSystem`) und Darstellung (`CharacterModel`, `CharacterAnimator`, `Renderer`, `SceneManager`, UI) getrennt halten.
- `PlayerState` enthält Simulationsdaten, keine Meshes oder DOM-Elemente. Keine DOM-Abfragen in Bewegungs- oder Kollisionssystemen. Zentrale Parameter nach `src/core/Config.ts`, gemeinsame Verträge nach `src/types/index.ts`; keine unkontrollierten `any`-Typen.
- Delta Time in Sekunden verwenden und begrenzen; suspendierte Zeit nicht nachsimulieren. Diagonale Bewegung normalisieren. Kollision vor Übernahme einer Position prüfen; gespeicherte Positionen gegen die aktuelle Karte validieren.
- Eingaben dürfen bei Menü, Fokusverlust, `pointercancel`, verlorenem Pointer Capture und Sichtbarkeitswechsel nicht aktiv bleiben. Einen primären Pointer verwenden; keine virtuellen Joysticks oder Steuerkreuze. GUI-Bedienung darf keine Weltbewegung auslösen.
- Im Frame-Loop unnötige Allokationen vermeiden. Geometrien und Materialien teilen, Ressourcenbesitz klar halten und besessene Ressourcen beim Entfernen freigeben. Listener, Timer, RAF, ResizeObserver und Grafikressourcen beim Dispose zuverlässig aufräumen.
- Browserdaten als nicht vertrauenswürdig behandeln: Speicherformat versionieren und validieren. Nicht verfügbaren Speicher verständlich melden, ohne das Spiel unspielbar zu machen.

## Oberfläche und Barrierefreiheit

- Kantige, deckende Pixel-Panels statt Glas-/Blur-Effekten. `Pixelify Sans` lokal für Titel und Buttons; gut lesbare Systemschrift für längere Texte.
- Sichtbare Texte mindestens 16 CSS-Pixel, Formularlabels mindestens 18 Pixel, Buttons mindestens 22 Pixel; Kontrast normaler Texte mindestens 4,5:1. Auf kleinen Displays sekundäre Inhalte kürzen oder weglassen, nicht diese Schriftgrößen unterschreiten.
- Touch-Ziele mindestens 44 CSS-Pixel. Safe Areas, 320px-Hochformat und kurzes Querformat berücksichtigen. Menüs per Tastatur und Screenreader bedienbar halten; Dialogfokus und Scrollbarkeit erhalten.

## Kanonische Blender-Assets

- Maßgebliche Quellen: `assets/blender/characters/amelie-chibi.blend` und `assets/blender/items/treasure-chest.blend`. `assets/blender/world/` ist für spätere Weltquellen reserviert; derzeit wird daraus kein Asset exportiert. Geometrie und UVs in den `.blend`-Quellen bearbeiten, nicht in TypeScript oder durch GLB-Reimport. Keine Fotovorlage einbetten.
- `assets/blender/assets.json` ist der gemeinsame Katalog. Quellen sind nach Kategorie organisiert; öffentliche Laufzeitpfade bleiben flach: `public/assets/models/{amelie-chibi,treasure-chest}.glb` und `public/assets/textures/{amelie-chibi,treasure-chest}-basecolor.png`. Beide GLBs enthalten ihren Atlas.
- Das bestehende Chibi-Pivotprofil erhält `AmelieChibi` → `Body` → `LeftArm`, `RightArm`, `LeftLeg`, `RightLeg`, einschließlich Namen, Ursprüngen und Ruhepose. Blender: +Z oben, -Y vorne; Spiel: +Y oben, +Z vorne. Das optionale Skelettprofil ist ein eigener Export-/Runtime-Vertrag; es darf den bestehenden Chibi-/Truhenvertrag nicht ersetzen.
- Schatztruhe: `TreasureChest` mit direkten Geschwistern `ChestBody` und `Lid`; lokales Scharnier von `Lid` in Spielkoordinaten `(0, 0.59, -0.4)`. Das Material der grünen Schale heißt `ChestShell`; Beschläge bleiben getrennt. Collider, Interaktionsradius, Deckelanimation, Rückmeldungen und Funken gehören zur Laufzeit, nicht zum Export.
- Nach Texture Paint zuerst **Image → Save All Images**, danach **File → Save**. Die aktuelle gepackte Blender-Textur ist beim Export maßgeblich. Extern bearbeitete PNGs zuerst in Blender mit **Image → Reload** laden, dann Bilder und `.blend` speichern.
- Nach Blender-Änderungen `npm run assets:export` ausführen; `BLENDER_BIN` überschreibt den Blender-Pfad. `npm run assets:export -- --asset treasure-chest` exportiert ein Asset, `npm run assets:export -- --list` prüft/listet den Katalog ohne Blender.
- Der Export unterstützt standardmäßig starre Gruppen und optional `animation.profile: "skeletal"` mit Armature, Skins sowie `Idle`-/`Walk`-/`Action`-Clips. Beide Profile verwenden einen PNG-Atlas je Asset und mehrere Materialien. Der Export ist nicht Teil von `npm run build`; GLB-Änderungen werden erst nach Export im Spiel sichtbar.
- Keine nicht implementierten Exportfunktionen voraussetzen: insbesondere keine CI-`--check`-Option, Budgets, Kompression, Hash-Caches oder Weltkollektionen.

## Start- und Assetvertrag

- Vor `new Game` muss `GLTFLoader` beide Modelle laden: `import.meta.env.BASE_URL + 'assets/models/amelie-chibi.glb'` und `import.meta.env.BASE_URL + 'assets/models/treasure-chest.glb'`. Beide Modellverträge vor Spielstart prüfen; bei fehlendem oder ungültigem Modell keinen spielbaren Fallback starten.
- Während des Ladens `.asset-loading[role=status]` mit „Chibi und Schatztruhe werden geladen …“ anzeigen; noch kein Canvas und kein `window.__game`. Bei Assetfehlern einen sichtbaren `role=alert` mit „Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.“ anzeigen.

## Prüfungen und Dokumentation

- `npm run check`: TypeScript-Prüfung. `npm run build`: TypeScript-Prüfung und Vite-Build. `npm run test`: Vitest-Tests. `npm run test:e2e`: Playwright-Browserprüfungen; falls Chromium lokal fehlt, `npx playwright install chromium` ausführen.
- Vor Abschluss mindestens `npm run check` und `npm run build` ausführen. Zusätzlich die betroffenen Unit-Tests bei Simulations-/Modell-/Speicheränderungen und betroffene E2E-Tests bei Eingabe-, Kamera- oder UI-Änderungen. Tests nicht abschwächen, um Fehler zu verdecken.
- Relevante Eingaberandfälle berücksichtigen: Tap, Hold, Drag, Release, Abbruch, Fokusverlust, WASD, Diagonalen, Hindernisse, Interaktionsradius, Menü, Hoch-/Querformat und kleine Displays. Assettests verwenden echte GLBs samt eingebettetem Atlas; Ladefehler und fehlende Pivots müssen sichtbar bleiben und den Start verhindern. Truhentests decken Bounds, Scharnier, zeitbasierte Deckelbewegung, getrennte Materialfarben und Reset ab.
- Sichtbare Browseränderungen im Browser prüfen. Mobile Emulation nicht als Test auf echter iOS-/Android-Hardware ausgeben; keine ungemessenen FPS versprechen.
- Neue Tests nur für angeforderte Fälle oder relevante Fehler-/Randfälle; sie prüfen beobachtbares Verhalten, nicht Quelltextfragmente oder reine Verdrahtung.
- README und passende Dokumente aktualisieren, wenn sich Nutzerverträge oder dokumentierte Abläufe ändern. Architektur-, Steuerungs- und Assetdetails gehören in `docs/ARCHITECTURE.md`, `docs/CONTROLS.md` beziehungsweise `docs/ASSET_GUIDE.md`.
