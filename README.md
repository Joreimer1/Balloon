# Bellas ballongfärd 🐶🎈

Ett sidscrollande arkadspel i virkad filt- och kritstil där yorkshireterriern **Bella** ger sig ut på luftballongsfärd — med boss-strider, undervattensfärd i ubåt, uppgraderingar och gemensam familjetopplista via Cloudflare Workers & D1.

## Spela direkt
Spelet kan spelas direkt via GitHub Pages:
👉 **https://joreimer1.github.io/Balloon/**

Skapa ett konto med valfritt användarnamn och lösenord på startsidan för att spara dina uppgraderingar i molnet och tävla på topplistan!

## Kontroller
| Tangent / Kontroll | Funktion |
| --- | --- |
| `↑` / `W` / `Space` | Tänd brännaren (stig) / Styr uppåt i ubåt |
| `↓` / `S` | Släpp ut luft (sjunk) / Styr nedåt i ubåt |
| `←` `→` / `A` `D` | Styr i sidled över hela skärmen |
| 🎮 Handkontroll / Joystick | Stöds automatiskt via webbläsarens Gamepad API |

## Spelupplägg
- **Samla garnknappar & bränsledunkar:** Knapparna ger både garnmynt (med combo-multiplikator) och en liten skvätt bränsle.
- **Akta faror:** Fåglar med vassa näbbar, dykande hökar, tistlar, hagel, regn, blixtåskmoln, heta gnistor, istappar och klibbiga garnnät. Iskalla uppvindar får ballongen att stiga snabbt!
- **Bossar var 500:e meter:** Scrollningen stannar upp — besegra *Kung Kråka*, *Stormjätten* och *Tistelkungen* genom att hoppa ovanpå dem (Mario-stil) eller knuffa undan dem.
- **Ubåtsfärd efter varje boss:** Landa mjukt på bryggan i hamnviken, dyk ner i ubåten genom en slingrande undervattensgrotta med hajar och sjunkbomber, och skjut sedan upp Bella tillbaka till ballongkorgen!
- **Verkstad:** Uppgradera bland 8 olika kategorier (totalt 1 000 nivåer) för garnmynten du tjänar.

## Kör spelet lokalt
Eftersom spelet använder ES-moduler behöver det köras via en lokal webbserver (inte direkt som `file://`).

```bash
# Med Python (inbyggt)
python -m http.server 8765

# Eller med Node.js
npx serve .
```

Öppna sedan `http://localhost:8765` i webbläsaren.

## Projektstruktur
- `index.html`, `style.css` — Gränssnitt, startskärm, topplista, inloggning och verkstad.
- `src/game.js` — Spelmotor, fysik, kamerastyrning och faser (`intro`, `flight`, `landing`, `underwater`, `launch`).
- `src/entities.js` — Ballong, Bella (`drawYorkie`), faror och samlarobjekt.
- `src/bosses.js` — Eskalerande bossar med tramp- och knuffmekanik.
- `src/submarine.js` — Ubåt, hajar, sjunkbomber och undervattensgrotta.
- `src/upgrades.js` — 8 uppgraderingar och löpande uppdrag.
- `src/api.js` & `worker/` — Cloudflare Worker API + D1-databas för inloggning, anti-fusk-kontroller och topplista.
