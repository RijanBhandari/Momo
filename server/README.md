# Momo server

The Momo server is an Express API backed by MongoDB. It handles accounts, sessions, and journal entry storage for the [Momo client](../client/README.md).

For the project overview and self-hosting notes, see the [project README](../README.md).

## Requirements

- Node.js and npm
- MongoDB, either local or reachable through a MongoDB connection string

## Run locally

From the repository root, create the server environment file and edit its values:

```sh
cp server/.env.example server/.env
```

Set `JWT_SECRET` to a long, random secret. Set `MONGO_URI` to your MongoDB connection string. Set `ALLOW_REGISTRATION=true` to allow people to create accounts; the example disables registration by default.

Then install dependencies and start the API:

```sh
cd server
npm install
npx nodemon index.js
```

The server connects to MongoDB and listens on `PORT` (4000 by default). Check that it is responding at [http://localhost:4000/health](http://localhost:4000/health), which returns `{"ok":true}` when the process is running.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | Port for the Express API. Defaults to `4000` in `.env.example`. |
| `MONGO_URI` | MongoDB connection string. |
| `JWT_SECRET` | Secret used to sign and verify session tokens. Replace the example value. |
| `ALLOW_REGISTRATION` | Set to `true` to enable account registration. |

Keep `.env` private and never commit production secrets.

## API overview

Authentication routes are mounted at `/api/auth`:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/auth/registration-status` | Check whether registration is enabled. |
| `POST` | `/api/auth/register` | Create an account when registration is enabled. |
| `POST` | `/api/auth/login` | Sign in and start an encryption session. |
| `GET` | `/api/auth/me` | Check the current authenticated session. |
| `POST` | `/api/auth/logout` | End the current encryption session. |

Journal routes are mounted at `/api/entries`. They require a bearer token from login:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/entries` | List the current user's entries. |
| `GET` | `/api/entries/dates` | List entry dates. |
| `GET` | `/api/entries/range` | Fetch entries for a date range or selected dates. |
| `GET` | `/api/entries/search?q=...` | Search the current user's decrypted journal text. |
| `POST` | `/api/entries` | Create an entry. |
| `GET` | `/api/entries/:id` | Fetch one entry. |
| `PUT` | `/api/entries/:id` | Update an entry. |
| `DELETE` | `/api/entries/:id` | Delete an entry. |

## Encryption and sessions

On login, the server derives an AES-256 key from the user's password and stored per-user salt. It holds that key in server memory for the session. Titles, excerpts, and bodies are encrypted field by field with AES-256-GCM before MongoDB storage; dates remain plaintext. The derived key is not put in the JWT or saved to disk.

Sessions are temporary. A server restart clears keys from memory, so users need to sign in again. Back up MongoDB data and keep `.env` secure. Momo does not currently provide password reset.

## Production

The root Docker setup builds the client and serves it from the Express process in production. Use `docker compose up --build` from the repository root; see the [main README](../README.md) for details. When exposing a self-hosted instance, use HTTPS and keep registration disabled unless you intend to accept new accounts.
