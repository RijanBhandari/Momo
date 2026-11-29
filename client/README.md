# Momo client

The Momo client is the React interface for a personal journal. It presents entries as one continuous page, with a date navigation pane, search, and writing that saves as you go.

For the full project overview, self-hosting options, and encryption details, see the [project README](../README.md).

## Run the client locally

Start the [server](../server/README.md) first, then from this directory run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite, usually [http://localhost:5173](http://localhost:5173). The Vite development server forwards requests under `/api` to `http://localhost:4000`; set the server's `PORT` accordingly or update the proxy in `vite.config.js` if you use a different port.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server with hot reload. |
| `npm run build` | Create a production build in `dist/`. |
| `npm run preview` | Serve the production build locally for review. |
| `npm run lint` | Run ESLint on the client source. |

## How the client works

- Sign-in and registration use the server's `/api/auth` endpoints. Registration appears only when the server enables it.
- The login token is kept in browser `sessionStorage` and sent with API requests.
- Journal entries are loaded from and saved through the server's `/api/entries` endpoints.
- Journal text is encrypted by the server; the client does not manage encryption keys.

## Screenshots



![Momo journal](../docs/screenshots/journal.png)
