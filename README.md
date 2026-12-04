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
    lib/analyze.js   κανόνες βαθμολογίας και roasts
```

Δεν υπάρχει backend ή βάση δεδομένων. Το μήνυμα δεν φεύγει από τον browser.
Τα αποτελέσματα βγαίνουν από απλούς κανόνες και είναι μόνο για πλάκα.
