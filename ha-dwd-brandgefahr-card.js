/**
 * DWD Brandgefahr Card
 * Waldbrandgefahrenindex (WBI) und Graslandfeuerindex (GLFI) mit DWD-Karte.
 * Datenquelle der Sensoren: Integration FL550/dwd_weather
 * Lizenz: MIT
 */
const VERSION = "0.1.2";

const INDIZES = {
  wbi: { titel: "Wald", icon: "mdi:forest", pfad: "wbx", muster: /waldbrand|woodland_fire/ },
  glfi: { titel: "Grasland", icon: "mdi:grass", pfad: "glfi", muster: /grasland|grassland_fire/ },
};
// Farben aus der Legende der DWD-Karte (Index = Stufe, 0 = keine Daten)
const FARBEN = ["var(--disabled-color, #9e9e9e)", "#ffffcd", "#ffd879", "#ff8c39", "#e9161d", "#7f0126"];
const TEXTE = ["keine Daten", "sehr gering", "gering", "mittel", "hoch", "sehr hoch"];
const KARTEN_URL = "https://www.wettergefahren.de/DWD/warnungen/agrar";
const KARTEN_URL_GROSS = "https://www.dwd.de/DWD/warnungen/agrar"; // Folgetage in voller Auflösung

const AUSSCHNITT = 400; // Höhe des Zoom-Fensters bezogen auf 392 Pixel Breite
// Einmessung der Deutschlandkarte, ermittelt an einem Bild mit 392 x 564 Pixeln
const BILD = { breite: 392, hoehe: 564, xa: 39.248, xb: -216.764, ya: -58.171, yb: 3249.405 };

/** Position (0..1) eines Ortes auf der Karte, null wenn außerhalb */
function pinPosition(lat, lon) {
  const x = (BILD.xa * lon + BILD.xb) / BILD.breite;
  const y = (BILD.ya * lat + BILD.yb) / BILD.hoehe;
  // Nur der Bereich mit der Landkarte (ohne Titel und Legende)
  return x >= 0 && x <= 1 && y >= 0.07 && y <= 0.89 ? { x, y } : null;
}

const berlinDatum = (d) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
const tageDazwischen = (von, bis) => Math.round((Date.parse(bis) - Date.parse(von)) / 86400000);

/** Datum, für das die Datei ohne Nummer gilt: Der DWD aktualisiert gegen 05:00 UTC */
function kartenBasis(jetzt = new Date()) {
  return new Date(jetzt.getTime() - 5 * 3600000).toISOString().slice(0, 10);
}

/** Adressen der Karte in der Reihenfolge, in der sie probiert werden */
function kartenUrls(index, datum, jetzt = new Date()) {
  const basis = kartenBasis(jetzt);
  const n = tageDazwischen(basis, datum);
  if (n < 0 || n > 4) return null;
  const p = INDIZES[index].pfad;
  // Zeitstempel je Stunde, damit der Browser keine alte Karte zeigt
  const stempel = jetzt.toISOString().slice(0, 13);
  const url = (server, datei) => `${server}/${p}/${p}_stationen${datei}.png?t=${stempel}`;
  if (n === 0) return [url(KARTEN_URL, "")];
  // Folgetage: erst das große Bild, ersatzweise das kleine
  return [url(KARTEN_URL_GROSS, n), url(KARTEN_URL, `${n}kl`)];
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const findeSensor = (hass, index) =>
  Object.keys(hass.states).find((id) => id.startsWith("sensor.") && INDIZES[index].muster.test(id));

class DwdBrandgefahrCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement("dwd-brandgefahr-card-editor");
  }

  static getStubConfig(hass) {
    return {
      entity_wbi: findeSensor(hass, "wbi") || "",
      entity_glfi: findeSensor(hass, "glfi") || "",
    };
  }

  setConfig(config) {
    if (!config.entity_wbi && !config.entity_glfi) {
      throw new Error("Bitte entity_wbi und/oder entity_glfi angeben");
    }
    const alterFaktor = this._config?.zoom_factor;
    this._config = {
      title: "Brandgefahr",
      zone: "zone.home",
      show_map: true,
      show_pin: true,
      zoom: "deutschland",
      zoom_factor: 2.5,
      map_width: 300,
      ...config,
    };
    this._index = this._config.entity_wbi ? "wbi" : "glfi";
    // Wird im Editor der Zoomfaktor verstellt, zeigt die Vorschau direkt den Standort
    const faktorGeaendert = alterFaktor !== undefined && alterFaktor !== this._config.zoom_factor;
    this._zoom = faktorGeaendert || this._config.zoom === "standort";
    this._datum = null; // null = heute
    this._stand = null;
    this._fehlt = new Set(); // Bildadressen, die sich nicht laden ließen
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const c = this._config;
    // Nur neu zeichnen, wenn sich etwas Relevantes geändert hat
    const stand = [hass.states[c.entity_wbi], hass.states[c.entity_glfi], hass.states[c.zone],
      new Date().toISOString().slice(0, 13)];
    if (this._stand && stand.every((v, i) => v === this._stand[i])) return;
    this._stand = stand;
    this._render();
  }

  getCardSize() {
    return this._config?.show_map ? 9 : 3;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  _render() {
    // Offene Großansicht nicht durch ein Update schließen
    if (this.shadowRoot.querySelector("dialog[open]")) {
      this._stand = null;
      return;
    }
    const c = this._config;
    const entity = c[`entity_${this._index}`];
    const state = this._hass.states[entity];
    const heute = berlinDatum(new Date());
    const tage = (state?.attributes?.data ?? [])
      .map((d) => ({ datum: String(d.datetime).slice(0, 10), wert: Number(d.value) || 0 }))
      .filter((d) => d.datum >= heute)
      .slice(0, 5);
    const gewaehlt = tage.find((t) => t.datum === this._datum) || tage[0];
    const jetzt = Number(state?.state) || 0;

    const tabs = Object.entries(INDIZES)
      .filter(([k]) => c[`entity_${k}`])
      .map(([k, i]) => {
        const w = Number(this._hass.states[c[`entity_${k}`]]?.state) || 0;
        return `<button class="tab ${k === this._index ? "aktiv" : ""}" data-index="${k}" aria-pressed="${k === this._index}">
            <ha-icon icon="${i.icon}"></ha-icon>
            <span>${i.titel}<small>${TEXTE[w] ?? TEXTE[0]}</small></span>
          </button>`;
      }).join("");

    const kacheln = tage.map((t) => {
      const label = t.datum === heute ? "Heute"
        : new Date(`${t.datum}T12:00:00Z`).toLocaleDateString("de-DE", { weekday: "short", timeZone: "UTC" });
      const hell = t.wert >= 1 && t.wert <= 3;
      return `<button class="tag ${t === gewaehlt ? "aktiv" : ""}" data-datum="${t.datum}"
          style="background:${FARBEN[t.wert] ?? FARBEN[0]};color:${hell ? "#1b1b1b" : "#fff"}"
          aria-label="${label}: Stufe ${t.wert || "unbekannt"}">
          <span>${label}</span><b>${t.wert || "–"}</b>
        </button>`;
    }).join("");

    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <ha-card>
        <div class="kopf">
          <span class="titel">${esc(c.title)}</span>
          <span class="stufe">${state ? `Heute Stufe ${jetzt || "–"} / 5` : ""}</span>
        </div>
        <div class="tabs">${tabs}</div>
        ${!state ? `<div class="hinweis">Sensor nicht gefunden: ${esc(entity)}</div>`
          : tage.length ? `<div class="tage">${kacheln}</div>`
          : `<div class="hinweis">Keine Vorhersagedaten</div>`}
        ${c.show_map && gewaehlt ? this._karte(gewaehlt) : ""}
        <div class="quelle">Quelle: Deutscher Wetterdienst${c.show_map ? " · Geobasisdaten © BKG" : ""}</div>
      </ha-card>`;
    this._ereignisse();
  }

  _karte(tag) {
    const urls = kartenUrls(this._index, tag.datum);
    if (!urls) return `<div class="hinweis">Für diesen Tag gibt es noch keine Karte.</div>`;
    const url = urls.find((u) => !this._fehlt.has(u));
    if (!url) return `<div class="hinweis">DWD-Karte zurzeit nicht abrufbar.</div>`;
    this._urls = urls;
    const zone = this._config.show_pin ? this._hass.states[this._config.zone] : null;
    const pin = zone ? pinPosition(zone.attributes.latitude, zone.attributes.longitude) : null;
    const zoom = this._zoom && pin;
    const f = Math.min(Math.max(Number(this._config.zoom_factor) || 2.5, 1.5), 6);
    // Ausschnitt um den Pin zentrieren, ohne über den Bildrand hinaus zu schieben
    // r = Bildgröße im Verhältnis zum Ausschnitt (quer: f, hoch: abweichend, da anderes Format)
    const versatz = (p, r) => Math.min(0, Math.max(1 - r, 0.5 - p * r)) * 100;
    const stil = zoom
      ? `width:${f * 100}%;left:${versatz(pin.x, f)}%;top:${versatz(pin.y, (f * BILD.hoehe) / AUSSCHNITT)}%`
      : "";
    const breite = Math.min(Math.max(Number(this._config.map_width) || 300, 200), BILD.breite);
    return `
      <div class="karte ${zoom ? "zoom" : ""}" style="max-width:${breite}px">
        <div class="flaeche" style="${stil}">
          <img src="${url}" alt="DWD-Karte ${INDIZES[this._index].titel}" referrerpolicy="no-referrer">
          ${pin ? `<ha-icon class="pin" icon="mdi:map-marker" style="left:${pin.x * 100}%;top:${pin.y * 100}%"></ha-icon>` : ""}
        </div>
        ${pin ? `<button class="umschalter">${zoom ? "Deutschland" : "Mein Standort"}</button>` : ""}
      </div>
      <dialog><img src="${url}" alt="DWD-Karte groß"></dialog>`;
  }

  _ereignisse() {
    const r = this.shadowRoot;
    const neu = () => this._render();
    r.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => {
      this._index = b.dataset.index;
      neu();
    }));
    r.querySelectorAll(".tag").forEach((b) => b.addEventListener("click", () => {
      this._datum = b.dataset.datum;
      neu();
    }));
    r.querySelector(".umschalter")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this._zoom = !this._zoom;
      neu();
    });
    const dialog = r.querySelector("dialog");
    const flaeche = r.querySelector(".flaeche");
    flaeche?.addEventListener("click", () => dialog.showModal());
    dialog?.addEventListener("click", () => dialog.close());
    const bild = flaeche?.querySelector("img");
    bild?.addEventListener("error", () => {
      this._fehlt.add(bild.getAttribute("src"));
      const ersatz = this._urls.find((u) => !this._fehlt.has(u));
      if (ersatz) {
        bild.src = ersatz;
        dialog.querySelector("img").src = ersatz;
      } else {
        r.querySelector(".karte").innerHTML = `<div class="hinweis">DWD-Karte zurzeit nicht abrufbar.</div>`;
      }
    });
    // Weicht das Seitenverhältnis ab, wäre der Pin falsch: dann ausblenden
    bild?.addEventListener("load", () => {
      const soll = BILD.breite / BILD.hoehe;
      if (Math.abs(bild.naturalWidth / bild.naturalHeight - soll) / soll > 0.02) {
        r.querySelector(".pin")?.remove();
        r.querySelector(".umschalter")?.remove();
        flaeche.removeAttribute("style");
        r.querySelector(".karte").classList.remove("zoom");
      }
    });
  }
}

const STYLE = `
  ha-card { padding: 14px; }
  button { font: inherit; cursor: pointer; border: none; }
  .kopf { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 10px; }
  .titel { font-size: 16px; font-weight: 500; }
  .stufe, .quelle { color: var(--secondary-text-color); font-size: 12px; }
  .tabs { display: flex; gap: 6px; margin-bottom: 8px; }
  .tab { flex: 1; display: flex; gap: 8px; align-items: center; justify-content: center; padding: 6px;
    border-radius: 10px; background: transparent; color: var(--primary-text-color);
    box-shadow: inset 0 0 0 1px var(--divider-color); }
  .tab.aktiv { box-shadow: inset 0 0 0 2px var(--primary-color); }
  .tab span { display: flex; flex-direction: column; text-align: left; line-height: 1.2; }
  .tab small { color: var(--secondary-text-color); }
  .tage { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
  .tag { display: flex; flex-direction: column; align-items: center; padding: 6px 0; border-radius: 8px;
    font-size: 11px; opacity: .75; }
  .tag b { font-size: 18px; }
  .tag.aktiv { opacity: 1; outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .karte { position: relative; margin: 10px auto 0; overflow: hidden;
    border-radius: 10px; background: #fff; }
  .karte.zoom { aspect-ratio: 392 / ${AUSSCHNITT}; }
  .flaeche { position: relative; width: 100%; cursor: zoom-in; }
  .karte.zoom .flaeche { position: absolute; }
  .flaeche img { display: block; width: 100%; height: auto; }
  .pin { position: absolute; transform: translate(-50%, -92%); color: #1565c0; --mdc-icon-size: 28px;
    filter: drop-shadow(0 0 2px #fff); pointer-events: none; }
  .umschalter { position: absolute; top: 8px; right: 8px; padding: 5px 10px; border-radius: 14px;
    background: rgba(0,0,0,.65); color: #fff; font-size: 12px; }
  .hinweis { padding: 12px 0; text-align: center; color: var(--secondary-text-color); }
  .karte .hinweis { color: #555; }
  .quelle { margin-top: 8px; text-align: right; }
  dialog { padding: 0; border: none; border-radius: 10px; background: #fff; cursor: zoom-out; }
  dialog img { display: block; width: min(94vw, calc(90vh * 392 / 564)); height: auto; }
  dialog::backdrop { background: rgba(0,0,0,.75); }
`;

const FELDER = {
  title: "Titel",
  entity_wbi: "Sensor Waldbrandgefahrenindex",
  entity_glfi: "Sensor Graslandfeuerindex",
  show_map: "DWD-Karte anzeigen",
  show_pin: "Standort-Pin anzeigen",
  zone: "Zone für den Pin",
  zoom: "Startansicht der Karte",
  zoom_factor: "Zoomfaktor (Ansicht „Mein Standort“)",
  map_width: "Maximale Kartenbreite in Pixeln",
};

class DwdBrandgefahrCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = config;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => FELDER[s.name] ?? s.name;
      this._form.addEventListener("value-changed", (e) => {
        this.dispatchEvent(new CustomEvent("config-changed", {
          detail: { config: e.detail.value }, bubbles: true, composed: true,
        }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.data = { show_map: true, show_pin: true, zone: "zone.home", zoom: "deutschland",
      zoom_factor: 2.5, map_width: 300, ...this._config };
    this._form.schema = [
      { name: "title", selector: { text: {} } },
      { name: "entity_wbi", selector: { entity: { domain: "sensor" } } },
      { name: "entity_glfi", selector: { entity: { domain: "sensor" } } },
      { name: "show_map", selector: { boolean: {} } },
      { name: "show_pin", selector: { boolean: {} } },
      { name: "map_width", selector: { number: { min: 200, max: 392, step: 4, mode: "slider" } } },
      { name: "zone", selector: { entity: { domain: "zone" } } },
      { name: "zoom", selector: { select: { mode: "dropdown", options: [
        { value: "deutschland", label: "Deutschland" },
        { value: "standort", label: "Standort" },
      ] } } },
      { name: "zoom_factor", selector: { number: { min: 1.5, max: 6, step: 0.5, mode: "slider" } } },
    ];
  }
}

customElements.define("dwd-brandgefahr-card", DwdBrandgefahrCard);
customElements.define("dwd-brandgefahr-card-editor", DwdBrandgefahrCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "dwd-brandgefahr-card",
  name: "DWD Brandgefahr Card",
  description: "Waldbrand- und Graslandfeuerindex des DWD mit Karte",
  documentationURL: "https://github.com/teddybaerd/ha-dwd-brandgefahr-card",
});
console.info(`DWD-BRANDGEFAHR-CARD ${VERSION}`);
