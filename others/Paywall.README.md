# Paywall-Userscript lokal installieren und aktualisieren

Das Userscript liegt in [`Paywall redirect to Archive.today.user.js`](<Paywall redirect to Archive.today.user.js>). Mit dem lokalen Server lässt es sich direkt aus diesem Verzeichnis in Tampermonkey installieren oder aktualisieren. Kopieren in den Tampermonkey-Editor entfällt.

## Server starten

Voraussetzung: Python 3 und ein Browser mit Tampermonkey.

Im Terminal ausführen; das aktuelle Arbeitsverzeichnis ist dabei egal:

```sh
'/Users/muescha/Work/github.com/muescha/cvzi-Userscripts/others/paywall-server.sh'
```

Oder aus diesem Verzeichnis:

```sh
./paywall-server.sh
```

Das Startscript öffnet die Userscript-Adresse im Standardbrowser. Tampermonkey sollte dort die Installation beziehungsweise die Aktualisierung anbieten. Bei mehreren Browsern muss die URL gegebenenfalls im Browser mit Tampermonkey geöffnet werden.

Der Server bleibt im Terminal aktiv. Mit **Ctrl+C** beenden. Er bindet ausschließlich an `127.0.0.1`; das Verzeichnis ist damit über diesen Server nur lokal erreichbar. Die Antworten enthalten `Cache-Control: no-store`, damit der Server keine veralteten Kopien zur Wiederverwendung anbietet.

Standardadresse:

<http://127.0.0.1:8765/Paywall%20redirect%20to%20Archive.today.user.js>

## Nach einer Änderung aktualisieren

1. Die lokale `.user.js`-Datei speichern.
2. Bei laufendem Server die obige Installationsadresse erneut öffnen beziehungsweise neu laden.
3. Die Aktualisierung in Tampermonkey bestätigen.
4. Anschließend die betroffene Webseite neu laden, damit die neue Script-Version ausgeführt wird.

Das Startscript kann nach Ctrl+C erneut gestartet werden; es öffnet die Installationsadresse wieder. Es lädt weder bestehende Artikeltabs automatisch neu noch übernimmt es Änderungen bei jedem Speichern automatisch in Tampermonkey.

## Anderer Port und weitere Optionen

Wenn Port 8765 belegt ist:

```sh
./paywall-server.sh 8766
```

Ohne automatisches Öffnen des Browsers, beispielsweise für einen länger laufenden Server:

```sh
./paywall-server.sh --no-open
```

Beides lässt sich kombinieren:

```sh
./paywall-server.sh 8766 --no-open
```

Hilfe:

```sh
./paywall-server.sh --help
```

Ist der Port belegt, bricht das Script ab und öffnet keinen Browser. Es beendet keine anderen Serverprozesse.

## Optional: Tampermonkey-Updateprüfung

Für regelmäßige beziehungsweise manuell ausgelöste Updateprüfungen können diese Zeilen innerhalb des Metadatenblocks der installierten Version und der lokalen Quelldatei ergänzt werden:

```js
// @updateURL   http://127.0.0.1:8765/Paywall%20redirect%20to%20Archive.today.user.js
// @downloadURL http://127.0.0.1:8765/Paywall%20redirect%20to%20Archive.today.user.js
```

Für diesen Weg die `@version` bei Änderungen erhöhen. Der Server muss während der Updateprüfung laufen. Bei einem anderen Port beide URLs entsprechend anpassen. Die beiden Felder sind nicht automatisch im gemeinsam genutzten Userscript hinterlegt, weil sie nur auf diesem Rechner funktionieren.

Die lokale Updatequelle anschließend in den Einstellungen des Scripts in Tampermonkey prüfen. Eine regelmäßige Updateprüfung ist kein sofortiges Neuladen nach dem Speichern.

Offizielle Dokumentation: [@updateURL und @downloadURL](https://www.tampermonkey.net/documentation.php?q=update_url).

## Ohne Startscript

Der einfache Python-Server funktioniert weiterhin:

```sh
python3 -m http.server 8765 \
  --bind 127.0.0.1 \
  --directory '/Users/muescha/Work/github.com/muescha/cvzi-Userscripts/others'
```

Bei dieser Variante die Installationsadresse selbst im Browser öffnen. Der zusätzliche Cache-Control-Header des Startscripts wird dabei nicht gesetzt.
