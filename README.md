# XOL shop

A small shopping site: storefront, cart, checkout form, and an admin panel.
No packages to install.

## Run it

1. Install Node 18 or newer.
2. Put `server.js`, `index.html` and `styles.css` in the same folder.
3. In that folder, run `node server.js`.
4. Open http://localhost:3000 (set `PORT=8080` to use another port).

The first run creates `data.json` with eight sample products. That file is the
database: products, stock, orders and the admin login.

## Admin

Open http://localhost:3000/#admin (also linked in the footer). The first visit
asks you to create a username and a password of at least 8 characters. After
that it is a normal login.

- Inventory: edit stock counts, add products, delete products. Stock of 0 shows as sold out.
- Orders: every order placed, newest first, with customer details.

## How it works

- `index.html` holds the page markup and JavaScript. `styles.css` holds all the styling.
- `server.js` serves it and a small JSON API:
  - `GET /api/products` and `POST /api/orders` are public.
  - `/api/admin/*` needs the login token returned by `/api/admin/login`.
- Orders are checked on the server: prices come from the product list, and an
  order is refused if it asks for more than is in stock.
- The admin password is stored as a salted scrypt hash. Login is limited to
  5 failed attempts per minute per address.

## Before using it for real

- Serve it over HTTPS (for example behind Caddy or nginx).
- `data.json` is fine for a prototype. For real traffic, move to a database
  such as SQLite or Postgres.
- There is no payment step or email sending yet.
- Back up `data.json`. It holds customer names, emails, phones and addresses.
