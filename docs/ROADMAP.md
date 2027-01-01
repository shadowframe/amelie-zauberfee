# Roadmap

## Vorhandene Grundlage

- Statisch auslieferbare geometrische Testwelt ohne Backend und hierarchische Chibi-Figur.
- Kanonische editierbare Blender-Quellen unter `characters/`, `items/` und `world/`, jeweils mit Einzelteilen, UVs und PNG-Farbatlas; Bäume, Büsche, Blumenbeete und Hecken verwenden Weltassets.
- Gemeinsamer versionierter Assetkatalog und lokaler Headless-Export: alle Assets, Auswahl mit `--asset`, Auflistung mit `--list` sowie Katalog-/Hierarchie-/UV-/Atlasprüfung. Aktuell starre Gruppen, ein eingebetteter PNG-Atlas je Asset und mehrere Materialien; Chibi bleibt bei fünf Meshes und einem Material.
- Echter GLTFLoader-Start aller Spielmodelle vor Game, sichtbarer Ladestatus und sichtbare Assetfehler ohne spielbaren Fallback. Chibis Idle-/Walk-/Action-Clips und die texturierte Schatztruhe mit Scharnieranimation, Farbumschaltung, Funken, Collider und Interaktionsradius bleiben erhalten.
- Graue Straße aus editierbaren Blender-Kacheln: Die ASCII-Karte platziert Geraden und eine Vierwegekreuzung.
- Tap-to-move, Hold/Drag, Tastatur, Kollision, Follow-Kamera, drei Animationszustände.
- Kontextuelle Interaktion, HTML-Menü, skalierbare Oberfläche und lokaler Spielstand.
- Vitest und Playwright, statische Vite-Auslieferung.

## Nächste Schritte

1. Reale iOS-/Android-Gerätematrix und GPU-/Draw-Call-Profilierung; Grafikbudgets anhand gemessener Geräte festlegen. Das vorhandene Instancing statischer Geometrie bei wachsender Karte um räumliche Gruppen und Distanz-Culling ergänzen.
2. Export bei gemessenem Bedarf erweitern: CI-`--check` mit Assetbudgets, Texturkompression, inkrementeller Hash-Cache, statische Weltkollektionen und getrennte Skelett-/Clip-Profile. Das sind Vorschläge, keine verfügbaren Exportoptionen; konkrete Ansätze stehen im [Asset-Leitfaden](ASSET_GUIDE.md). Ebenso sind detaillierter Ladefortschritt und ein Laufzeit-Ressourcen-Cache noch nicht vorhanden. Neue fremde Assets nur mit geklärter Herkunft und Lizenz.
3. Austauschbare Leveldaten, NavMesh und Tap-Wegfindung; vertikale Geometrie und optional einfache Physik.
4. Persistente Objektzustände mit Spielstandmigration, Inventar und Gegenstände.
5. NPCs, Dialoge, Quests und getrennte Inhaltsdefinitionen.
6. Optionaler Audio-Dienst mit expliziter Nutzerfreigabe und iOS-Audio-Lebenszyklus.
7. Optionales Backend: Anmeldung, asynchrone Speicherung, WebSocket-Transport.
8. Autoritative Multiplayer-Simulation mit festen Ticks, Eingabesequenzen, Interpolation, Reconciliation und serverseitiger Validierung.

Keine dieser Erweiterungen ist im aktuellen Prototyp vorgetäuscht oder benötigt einen laufenden Server. Die vorhandenen Grenzen (keine Wegfindung, ebener Boden, statische Collider und kein persistenter Kistenzustand) sind bewusste Eigenschaften dieser ersten Ausbaustufe.
