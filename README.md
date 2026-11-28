# <img src="https://raw.githubusercontent.com/teddybaerd/ha-dwd-brandgefahr-card/main/images/icon.svg" alt="" width="40" align="top"> DWD Brandgefahr Card

Dashboard-Karte für Home Assistant: **Waldbrandgefahrenindex (WBI)** und **Graslandfeuerindex (GLFI)** des Deutschen Wetterdienstes mit 5-Tage-Vorschau, Deutschlandkarte und Standort-Pin.

> Entwickelt von [teddybaerd](https://github.com/teddybaerd) mit Unterstützung von **Claude** (KI-Assistent von Anthropic).

[English version below](#english)

![Vorschau der Karte mit Beispielwerten](https://raw.githubusercontent.com/teddybaerd/ha-dwd-brandgefahr-card/main/images/vorschau.png)

*Vorschau mit Beispielwerten, Standort Berlin. Quelle: Deutscher Wetterdienst, Geobasisdaten © BKG.*

## Funktionen

- Umschalter Wald / Grasland mit heutiger Gefahrenstufe
- 5-Tage-Leiste in den Farben der DWD-Legende, antippen wechselt die Karte
- DWD-Deutschlandkarte, antippen öffnet die Großansicht
- Standort-Pin aus einer Zone, Ansicht „Deutschland“ oder „Mein Standort“
- Grafischer Editor, kein Build-Schritt, keine weiteren Karten nötig

## Voraussetzung

Die Integration [Deutscher Wetterdienst (FL550/dwd_weather)](https://github.com/FL550/dwd_weather) in einer Version mit den Sensoren für Waldbrandgefahrenindex und Graslandfeuerindex.

## Installation

**Marketplace bzw. HACS (benutzerdefiniertes Repository)**

1. Marketplace → *Add from link* (HACS: *Benutzerdefinierte Repositories*, Typ *Dashboard*)
2. `https://github.com/teddybaerd/ha-dwd-brandgefahr-card` eintragen und installieren
3. Browser bzw. App neu laden

**Manuell**

1. `ha-dwd-brandgefahr-card.js` nach `/config/www/` kopieren
2. Unter Einstellungen → Dashboards → Ressourcen `/local/ha-dwd-brandgefahr-card.js` als *JavaScript-Modul* hinzufügen

## Konfiguration

Alle Optionen lassen sich im grafischen Editor einstellen:

![Grafischer Editor mit Vorschau](https://raw.githubusercontent.com/teddybaerd/ha-dwd-brandgefahr-card/main/images/einstellungen.png)

*Beispiel mit Standort Berlin. Quelle: Deutscher Wetterdienst, Geobasisdaten © BKG.*

```yaml
type: custom:dwd-brandgefahr-card
title: Brandgefahr                     # optional
entity_wbi: sensor.meine_station_waldbrandgefahrenindex   # eigenen Sensor eintragen
entity_glfi: sensor.meine_station_graslandfeuerindex      # eigenen Sensor eintragen
show_map: true                         # DWD-Karte anzeigen
show_pin: true                         # Standort markieren
zone: zone.home                        # Zone für den Pin
zoom: deutschland                      # Startansicht: deutschland | standort
zoom_factor: 2.5                       # 1.5 bis 6, wirkt in der Ansicht „Mein Standort“
map_width: 300                         # maximale Kartenbreite in Pixeln, 200 bis 392
```

| Option | Standard | Beschreibung |
|---|---|---|
| `entity_wbi` | – | Sensor Waldbrandgefahrenindex (mindestens einer der beiden Sensoren) |
| `entity_glfi` | – | Sensor Graslandfeuerindex |
| `title` | `Brandgefahr` | Überschrift |
| `show_map` | `true` | Karte anzeigen |
| `show_pin` | `true` | Pin anzeigen |
| `zone` | `zone.home` | Position des Pins |
| `zoom` | `deutschland` | Startansicht |
| `zoom_factor` | `2.5` | Vergrößerung in der Ansicht „Mein Standort“ (1.5 bis 6) |
| `map_width` | `300` | Maximale Kartenbreite in Pixeln (200 bis 392) |

## Hinweise

- Die Kartenbilder lädt dein Browser bzw. deine App direkt von `www.wettergefahren.de` und `www.dwd.de`. Die Server sehen dabei deine IP-Adresse. Die Zonen-Koordinaten werden nicht übertragen, der Pin wird lokal berechnet. Mit `show_map: false` wird nichts nachgeladen.
- Der DWD aktualisiert die Karten einmal täglich gegen 05:00 UTC. Außerhalb der Saison (in der Regel März bis Oktober) können Daten oder Karten fehlen.
- Die Kartenbilder haben 392 × 564 Pixel, eine kleinere `map_width` wirkt schärfer. Lässt sich die große Karte eines Folgetags nicht laden, zeigt die Karte ersatzweise das halb so große Bild.
- Der Pin ist eine Näherung. Weicht das Seitenverhältnis eines Kartenbildes ab, wird er ausgeblendet.
- Inoffizielles Projekt, kein Angebot des DWD. Für Warnungen und Verbote gelten die Angaben der zuständigen Behörden.

## Quellen und Lizenz

- Daten und Karten: **Quelle: Deutscher Wetterdienst** ([Copyright-Hinweise](https://www.dwd.de/copyright))
- Geobasisdaten der Karten: © Bundesamt für Kartographie und Geodäsie ([bkg.bund.de](https://www.bkg.bund.de))
- Die Kartenbilder werden nicht mitgeliefert. Nur die Bildschirmfotos zeigen eine DWD-Karte (innerhalb der Kartenansicht, mit Beispielstandort).
- Idee der Kartendarstellung angeregt durch die [lovelace-nina-dwd-card](https://github.com/timmaurice/lovelace-nina-dwd-card) (eigenständiger Code)
- Code: [MIT-Lizenz](LICENSE)

---

## English

Home Assistant dashboard card for the German Weather Service (DWD) **forest fire danger index** and **grassland fire index**: 5-day forecast, map of Germany and a location pin. The card UI is in German.

> Developed by [teddybaerd](https://github.com/teddybaerd) with the help of **Claude** (AI assistant by Anthropic).

**Requirements:** the [FL550/dwd_weather](https://github.com/FL550/dwd_weather) integration including the fire index sensors.

**Installation:** add `https://github.com/teddybaerd/ha-dwd-brandgefahr-card` as a custom repository (type *Dashboard*) in the Marketplace/HACS, then reload your browser. Configuration options are listed above.

**Privacy:** map images are loaded directly from `www.wettergefahren.de` and `www.dwd.de`; your zone coordinates stay local. Set `show_map: false` to disable external requests.

**Data:** Source: Deutscher Wetterdienst. Map base data © BKG. Unofficial project. Code: MIT.
