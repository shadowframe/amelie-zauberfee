# Amélie · Die Lichtung

Ein eigenständiges 3D-Adventure-Grundgerüst im groben Voxel-Stil für Touch, Maus und Tastatur. Figur, Bäume, Steine und Pflanzen bleiben bewusst kantig und schlicht. Chibi, Schatztruhe, Pflanzen, Steine, Hecken und Straßenkacheln werden aus lokalen Blender-Quellen als texturierte GLBs geladen; Boden und weitere Szenenelemente entstehen im Code. Keine fremden Modelle, keine Game Engine, kein Backend und kein Bildschirm-Joystick. Das Spiel ist absichtlich still; der Lautstärkeregler bereitet spätere Audioinhalte vor.

## Start

Voraussetzung: Node.js 22.12+ und npm.

```bash
npm install
npm run dev
# Smartphone im selben WLAN, anschließend die angezeigte Netzwerkadresse öffnen:
npm run dev -- --host 0.0.0.0
```

## Build und Tests

```bash
npm run check
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
npm run preview
```

Vitest prüft Simulation, Gesten, Animationen und Speicherung. Playwright prüft die tatsächliche Oberfläche mit Desktop- und mobilem Chromium einschließlich Touch-Eingaben sowie den echten GLB-Ladeweg, verzögerte Bereitschaft und sichtbare Assetfehler. Mobile Emulation ersetzt keinen Gerätetest mit iOS Safari oder Android Chrome. 60 FPS sind ein Ziel, keine geräteübergreifende Zusage.

## Spielen

| Eingabe | Wirkung |
| --- | --- |
| Kurz tippen / klicken | Zum markierten Bodenpunkt laufen |
| Halten und ziehen | Kontinuierlich zur Berührung laufen; Loslassen stoppt |
| WASD | Weltbezogen laufen, normalisierte Diagonalen |
| E / kontextueller Button | Kiste in Reichweite öffnen oder schließen |
| Escape / Menü links oben | Pausieren und Menü öffnen / schließen |

Über **Menü → Level auswählen** wechselst du zwischen **Die Lichtung** und **Blumengarten**, ohne die Seite neu zu laden. In der Lichtung steht die Kiste rechts vor dem Startpunkt, im Blumengarten geradeaus hinter der Querstraße. Gehe näher heran, bis der Action-Button verfügbar ist. Farbige Würfel und größere Gartenobjekte sind Hindernisse. Amélie läuft direkt zum Ziel, nicht automatisch um Hindernisse herum. Ein blockiertes Tap-Ziel endet am Hindernis; tippe einen Zwischenpunkt daneben an.

Im Menü: Grafikqualität, Kameraabstand, Berührungsempfindlichkeit, Oberflächengröße und vorbereitete Lautstärke. Die Empfindlichkeit beeinflusst die Bewegungsschwelle, ab der eine Berührung als Ziehen gilt. Der Status oben rechts ist einklappbar. Das Spiel merkt sich Amélies Position pro Karte sowie die gemeinsamen Einstellungen lokal. Die Truhe bleibt nicht offen, wenn du die Karte wechselst oder die Seite neu lädst. **Spiel zurücksetzen** stellt die Standardeinstellungen wieder her, verwirft alle Kartenpositionen und startet in der Lichtung.

## Chibi und Pixel-Oberfläche

Amélie ist ein grobes Chibi-Voxelmädchen mit großem Kopf, braunen schulterlangen Haaren, rosa Shirt und kurzer Jeanslatzhose. Sie ist die einzige Spielfigur; Variantenwahl und Figurenstudio sind entfernt. Spielstände der Version 1 übernehmen Position und Einstellungen in die Lichtung, eine alte Figurenauswahl wird ignoriert. Idle-, Walk- und Action-Animationen bleiben erhalten und bewegen die benannten Pivots des geladenen Modells. Die Fotovorlage ist weder in den Assets noch im Spiel eingebunden.

### Spielmodelle in Blender bearbeiten

- `assets/blender/characters/amelie-chibi.blend` ist die maßgebliche Figurenquelle mit benannten Einzelteilen und UVs.
- `assets/blender/items/treasure-chest.blend` enthält die bestehende Schatztruhe als editierbare Einzelteile mit Scharnier-Pivot.
- `assets/blender/world/tree.blend` enthält den editierbaren Baum.
- `assets/blender/world/bush.blend` und `assets/blender/world/flower-patch.blend` enthalten Büsche und Blumenbeete.
- `assets/blender/world/hedge.blend` enthält das Profil für alle vier Seiten der umlaufenden Hecke.
- `assets/blender/world/stone.blend` enthält die editierbare Voxel-Steingruppe für beide Karten.
- `assets/blender/world/road.blend` enthält die graue Straße mit unterbrochenem Mittelstreifen als Gerade und Vierwegekreuzung. Die [ASCII-Levelkarten](docs/levelmaps/README.md) legen fest, wo Straßenkacheln, Bäume, Blumenbeete, Büsche und Steine erscheinen.
- `assets/blender/assets.json` registriert Quellen, Hierarchien und Ausgaben.
- Die editierbaren Farbatlanten liegen unter `public/assets/textures/`, die zugehörigen GLBs unter `public/assets/models/`.

Die gewünschte `.blend` öffnen und Einzelteile, UVs oder den Farbatlas bearbeiten. Nach Texture Paint zuerst **Image → Save All Images**, dann **File → Save** ausführen. Die aktuelle gepackte Blender-Textur ist beim Export maßgeblich; extern bearbeitete PNGs deshalb zuerst in Blender mit **Image → Reload** laden und anschließend Bilder sowie `.blend` speichern. Benannte Empties mit Hierarchie, Ursprung und Ruhepose erhalten. Das Standardprofil exportiert starre Gruppen; ein optionales, separates Skelettprofil für geriggte Figuren wird ausführlich im [Asset-Leitfaden](docs/ASSET_GUIDE.md#optionales-skelett--und-clipprofil) beschrieben. Anschließend mit lokal installiertem Blender exportieren:

```bash
npm run assets:export                         # Alle registrierten Assets
npm run assets:export -- --asset treasure-chest # Nur die Schatztruhe
npm run assets:export -- --asset tree          # Nur den Baum
npm run assets:export -- --asset bush          # Nur den Busch
npm run assets:export -- --asset flower-patch  # Nur das Blumenbeet
npm run assets:export -- --asset hedge         # Nur die Hecke
npm run assets:export -- --asset stone         # Nur die Steine
npm run assets:export -- --asset road          # Nur die Straßenkacheln
npm run assets:export -- --list                # Katalog prüfen und auflisten, ohne Blender
BLENDER_BIN=/pfad/zu/blender npm run assets:export
```

`scripts/export-assets.mjs` und `scripts/export_assets.py` prüfen Katalog und Assetvertrag. Standardmäßig exportieren sie starre Mesh-Gruppen; optional unterstützt der Katalog ein eigenes Skelettprofil mit Armature, Skinning, Ruhepose und benannten Idle-/Walk-/Action-Clips. Beide Profile binden je einen PNG-Atlas ein; mehrere Materialien sind möglich. Die bestehende Chibi-GLB bleibt beim starren Profil mit fünf Laufzeitmeshes und einem Material, die Truhe trennt unter anderem grüne Schale und Messingbeschläge. Der Export ist **nicht** Teil von `npm run build`; ohne erneuten GLB-Export erscheinen Blender-Änderungen nicht im Spiel. Die Truhe behält Collider, Interaktionsradius, Deckelanimation, Farbumschaltung und Funken; nur ihre Darstellung kommt nun aus der GLB.

Die `.blend` bleibt die Quelle für Geometrieänderungen; GLB zurück nach Blender ist kein vollständig verlustfreier Roundtrip. Achsen, Bildspeicherung, starre Pivot-Verträge, Bone-/Clipprofil und Schritt-für-Schritt-Anwendung stehen im [Asset-Leitfaden](docs/ASSET_GUIDE.md).

#### Geriggte Figur mit Bones und Animationsclips verwenden

Das ist ein separates Opt-in-Profil. Die vorhandene Chibi-Quelle hat keine Armature und bleibt unverändert im starren Pivotprofil; die Schatztruhe bleibt ebenfalls starr. Für eine geriggte Figur:

1. Eine **eigene** Blender-Quelle mit Asset-Root anlegen. Armature als Nachfahre des Root-Emptys hinzufügen; jedes skinned Mesh wird direktes Kind der Armature. Für das Skelettprofil `groups: []` im Katalog verwenden.
2. Meshes mit Vertex Groups für die Bones versehen und je einen Armature-Modifier auf genau diese Armature setzen. Die Bone-Namen in `animation.bones` eintragen; `rootBone` ist darin enthalten. Das Skelettprofil lässt Meshes getrennt, damit Skinning erhalten bleibt.
3. Drei Blender-Aktionen an der Armature exakt `Idle`, `Walk` und `Action` nennen. Idle und Walk laufen in Schleife, Action einmalig. Alle Clips verwenden dieselbe Ruhepose und In-Place-Bewegung; der Root-Bone darf nicht animiert verschoben werden.
4. Einen `animation`-Block im neuen Katalogeintrag ergänzen. Schema-Beispiel:
   
   ```json
   "animation": {
     "profile": "skeletal",
     "armature": "AmelieRig",
     "rootBone": "Root",
     "bones": ["Root", "Hips", "Spine", "Head", "Arm.L", "Arm.R", "Leg.L", "Leg.R"],
     "clips": { "Idle": "Idle", "Walk": "Walk", "Action": "Action" },
     "rootMotion": "in-place"
   }
   ```

5. Das Asset exportieren und prüfen: `npm run assets:export -- --asset <asset-id>`. Der Export validiert Armature, Bones, Vertex Groups, Aktionen und Root-Motion-Regel; GLB erhält Skin und Clips. `npm run assets:export -- --list` prüft nur den Katalog und exportiert nichts.
6. Das neue GLB in der Laufzeit explizit in `main.ts`/`Config.ts` registrieren. `CharacterModel` erkennt die drei Clips, prüft Skin und Clipverträge; `CharacterAnimator` steuert sie über `AnimationMixer`. Ein neuer Katalogeintrag allein aktiviert die Figur nicht im Spiel.

Anwendung, vollständiges Katalogbeispiel, Blender-Verträge und Laufzeitverhalten: [Optionales Skelett- und Clipprofil im Asset-Leitfaden](docs/ASSET_GUIDE.md#optionales-skelett--und-clipprofil).

Die Oberfläche verwendet große Pixel-Titel und -Buttons, kantige helle Panels, kräftige Konturen und dunkle Schrift. Fließtext bleibt in einer gut lesbaren Systemschrift. Sichtbare Hilfs- und Statustexte sind mindestens 16 CSS-Pixel groß, Formularbeschriftungen mindestens 18 Pixel, Buttons mindestens 22 Pixel. Die Oberflächengröße bleibt zwischen 85 und 125 % einstellbar, ohne diese Lesbarkeitsuntergrenzen zu unterschreiten.

Die Pixelschrift **Pixelify Sans** (SIL Open Font License 1.1) wird über `@fontsource/pixelify-sans` lokal mitgeliefert; es werden keine Font-CDNs kontaktiert. Auf kleinen Displays entfallen ergänzende Beschreibungen, statt sie in Kleinstschrift darzustellen. Menü und Einstellungen bleiben scrollbar.

## Statisch veröffentlichen

Veröffentlicht wird unter **https://shadowframe.github.io/amelie-zauberfee/**.

`.github/workflows/pages.yml` baut und veröffentlicht die Website bei jedem Push auf `main`; zusätzlich ist ein manueller Start über **Actions → Deploy GitHub Pages → Run workflow** möglich. Unter **Settings → Pages → Source** muss **GitHub Actions** gewählt sein.

Der Workflow installiert die npm-Abhängigkeiten, führt Unit-Tests, Typecheck/Build und Playwright-Browsertests aus und veröffentlicht nur bei Erfolg das Verzeichnis `dist/`. Die Blender-Quellen werden im CI nicht neu exportiert: `.blend`-Änderungen zuvor lokal mit `npm run assets:export` exportieren und die erzeugten GLBs/PNGs mit committen.

Vite verwendet relative Asset-Pfade (`base: './'`), auch für das Repository-Unterverzeichnis. Es gibt keine serverseitigen Routen und keinen Backend-Schlüssel. `dist/` kann alternativ unverändert bei einem anderen statischen Hoster veröffentlicht werden. Nicht direkt über `file://` starten.

## Struktur und Erweiterung

- [Architektur und Datenfluss](docs/ARCHITECTURE.md)
- [Steuerung und Eingabepriorität](docs/CONTROLS.md)
- [Levelkarten bearbeiten und hinzufügen](docs/levelmaps/README.md)
- [GLB-/glTF-Integration](docs/ASSET_GUIDE.md)
- [Roadmap](docs/ROADMAP.md)
- [Verbindliche Entwicklungsregeln](AGENTS.md)

Alle Spielmodelle einschließlich der Straßenkacheln werden vor dem Spielstart lokal geladen. Solange erscheint „Chibi und Schatztruhe werden geladen …“; erst nach erfolgreichem Laden und Prüfen aller Modelle entstehen Spiel und Canvas. Ein fehlendes oder ungültiges Modell zeigt „Die Spielmodelle (Chibi/Schatztruhe) konnten nicht geladen werden. Bitte lade die Seite erneut.“ statt eines spielbaren Fallbacks. Fremdinhalte werden nicht geladen. WebGL2 ist erforderlich. Wenn der Browser die 3D-Darstellung nicht starten kann, erscheint eine verständliche Meldung.
