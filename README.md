# XOL shop

XOL to kompaktowy prototyp sklepu internetowego zaprojektowany z myślą o prostej sprzedaży wyselekcjonowanych produktów codziennego użytku. Klienci mogą wygodnie przeszukiwać katalog, filtrować go po kategoriach, sortować według ceny lub oceny, sprawdzać szczegóły produktu w oknie modalnym oraz kompletować zamówienie w wysuwanym koszyku
. Po złożeniu zamówienia system nadaje unikalny numer, aktualizuje liczbę dostępnych sztuk i zapisuje dane w lokalnym pliku JSON
. Część administracyjna zapewnia logowanie, podgląd magazynu, szybką edycję stanów oraz obsługę statusów zamówień wraz z dziennikiem zmian
.
Nie trzeba instalować żadnych pakietów.

## Uruchomienie

1. Zainstaluj Node 18 lub nowszy.
2. Umieść pliki `server.js`, `index.html` i `styles.css` w tym samym folderze.
3. W tym folderze uruchom `node server.js`.
4. Otwórz http://localhost:3000 (ustaw `PORT=8080`, aby użyć innego portu).

Przy pierwszym uruchomieniu tworzony jest plik `data.json` z ośmioma przykładowymi produktami. Ten plik jest bazą danych: zawiera produkty, stany magazynowe, zamówienia oraz dane logowania administratora.

## Administrator

Otwórz http://localhost:3000/#admin (link znajduje się także w stopce). Przy pierwszej wizycie w oknie administratora, system poprosi o utworzenie nazwy użytkownika i hasła o długości co najmniej 8 znaków. Później logowanie wygląda normalnie.

- Magazyn: edycja stanów, dodawanie i usuwanie produktów. Stan równy 0 oznacza „brak w magazynie”.
- Zamówienia: wszystkie złożone zamówienia, od najnowszego, wraz z danymi klienta. Równiaż możliwość zmiany stanu zamówienia.

## Jak to działa

- `index.html` zawiera znaczniki strony i JavaScript, a `styles.css` cały wygląd.
- `server.js` obsługuje te pliki oraz prosty interfejs JSON:
  - `GET /api/products` i `POST /api/orders` są publiczne.
  - `/api/admin/*` wymaga tokenu logowania zwróconego przez `/api/admin/login`.
- Zamówienia są sprawdzane po stronie serwera: ceny pochodzą z listy produktów, a zamówienie zostaje odrzucone, jeśli żąda większej liczby sztuk, niż jest w magazynie.
- Hasło administratora jest przechowywane jako hash scrypt z solą. Logowanie jest ograniczone do 5 nieudanych prób na minutę z jednego adresu.
