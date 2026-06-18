SpVgg Hebertshausen Teamshop V19 CSS-Fix

Fix:
- CSS bekommt jetzt ebenfalls Cache-Buster: styles.css?v=19
- Alte CSS-Regeln für "selbst auswählen" wurden entfernt.
- "selbst auswählen" sollte nun endgültig verschwunden sein.

Keine Änderung an:
- Bestelllogik
- Apps Script
- Google Sheet

Wichtig beim Test:
Falls noch sichtbar:
1. Strg + F5 auf PC
2. Auf Handy Browser-Tab schließen und neu öffnen
3. Oder URL mit ?test=19 öffnen

Start:
python -m http.server 8000 --bind 0.0.0.0
