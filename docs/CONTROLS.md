# Steuerung

## Touch, Maus und Stift

- Ein kurzer primärer Kontakt wird erst beim Loslassen zu einem Laufziel. Ein goldener quadratischer Rahmen markiert den gewählten Bodenpunkt kurz.
- Ab 200 ms Haltezeit wird kontinuierlich gesteuert. Eine Verschiebung von mindestens 9 CSS-Pixeln (geteilt durch die gewählte Empfindlichkeit) aktiviert dies sofort.
- Beim Ziehen ändern sich die Bildschirmkoordinaten unmittelbar. Die Weltposition wird auch bei stillstehendem Finger mit der folgenden Kamera neu berechnet.
- Loslassen nach Halten stoppt sofort; es erzeugt kein zusätzliches Tap-Ziel.
- pointercancel, verlorener Pointer Capture und Fokusverlust löschen aktive Gesten einschließlich Halte-Timer. Weitere Finger werden ignoriert. Nach Abbruch ist ein neuer Kontakt erforderlich.
- Es wird nur die Bodenebene getroffen. Ziele außerhalb der aktuellen Karte werden an die begehbaren Grenzen gesetzt.
- Hindernisse werden nicht automatisch umgangen. Bei einem blockierten Weg stoppt das Tap-Ziel; Zwischenpunkte helfen.
- Baumkollisionen berücksichtigen die ausladende Krone: Amélie kann deshalb nicht unter ihr hindurchlaufen. Gespeicherte Positionen innerhalb dieses Bereichs werden beim Laden verworfen.

Die Spielfläche verwendet touch-action: none. Menü und Einstellungen bleiben normal bedienbar und scrollbar. Nur das Canvas startet eine Geste; HUD-Buttons liegen in einer getrennten HTML-Ebene. Es gibt keinen virtuellen Joystick und keine erforderliche Bildschirmtastatur.

## Tastatur

| Taste | Bedeutung |
| --- | --- |
| W / S | -Z / +Z (vorwärts / rückwärts im angezeigten Garten) |
| A / D | -X / +X (links / rechts) |
| Leertaste | Springen |
| E | Aktion, in Reichweite die Kiste umschalten |
| Escape | Menü öffnen oder schließen |

Diagonalen sind normalisiert. Tastaturbewegung hat Vorrang und verwirft ein altes Pointer-Ziel. Ein laufender Hold wird beendet, sobald WASD übernimmt. Gegenläufige Tasten heben sich auf. Wiederholte E-Ereignisse lösen keine Aktionsserie aus; während einer Action werden weitere Aktionen ignoriert. Eingaben in Formularfeldern steuern nicht die Spielfigur.

## Oberfläche und Pause

Menü links oben; Status rechts oben ein-/ausklappbar; Springen und kontextueller Button unten. Springen ist auch per Touch oder Klick möglich. Während eines Sprungs bleiben horizontale Kollisionen mit Hausflächen aktiv. Auf erreichbaren Collider-Oberflächen kann Amélie landen. Bei niedrigen Absätzen bis 0,7 Spieleinheiten über den Füßen hüpft sie beim Anlaufen automatisch hoch, sofern oben Platz ist. Im Menü pausieren Bewegung und Animationen. Das native Dialogelement hält den Tastaturfokus im Menü und gibt ihn beim Schließen zurück. Tabwechsel löscht Eingaben und pausiert das Rendering; der Charakter läuft nach Rückkehr nicht unbeabsichtigt weiter.

Über **Menü → Level auswählen** wechselst du per Klick, Touch oder Tastatur zwischen **Die Lichtung** und **Blumengarten**. Die Seite bleibt geöffnet. Jede Karte merkt sich Amélies Position getrennt, auch beim Neuladen. Fehlt eine begehbare gespeicherte Position, beginnt die Karte am eigenen Startpunkt. Beim Kartenwechsel oder Neuladen ist die Truhe wieder geschlossen.

Einstellungen wirken unmittelbar, gelten für beide Karten und bleiben nach Neuladen erhalten. Lautstärke ist nur vorbereitet; es wird kein Ton abgespielt. **Spiel zurücksetzen** löscht die Positionen aller Karten, stellt die Standardeinstellungen wieder her und bringt Amélie zum Start der Lichtung. Safe Areas, mindestens 44px große Buttons und skalierbare UI berücksichtigen kleine Displays und Geräteorientierung.
