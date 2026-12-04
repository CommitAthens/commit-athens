# OopSend 💀

Γράφεις το μήνυμα που πας να στείλεις στον/στην πρώην και βλέπεις πόσο θα το μετανιώσεις.

## Εκτέλεση

```powershell
cd web
npm install
npm run dev
```

Άνοιξε το http://localhost:5173

## Δομή

```
web/
  index.html
  src/
    App.jsx          ροή: φόρμα → loading → αποτελέσματα
    index.css        Tailwind και θέμα
    components/      οι οθόνες
    lib/analyze.js   κανόνες βαθμολογίας
    lib/i18n.js      κείμενα και roasts (ΕΛ / EN)
    lib/extras.js    memes και τραγούδια
```

Δεν υπάρχει backend ή βάση δεδομένων. Το μήνυμα δεν φεύγει από τον browser.
Οι εικόνες των memes φορτώνουν από το imgflip και το τραγούδι και οι στίχοι του ανοίγουν ως αναζήτηση (YouTube, Google).
Το τραγούδι παίζει μέσα από τον ενσωματωμένο player του Apple Music.
Τα αποτελέσματα βγαίνουν από απλούς κανόνες και είναι μόνο για πλάκα.
