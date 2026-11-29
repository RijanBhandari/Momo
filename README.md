# Momo

**A quiet, self-hosted place to keep a journal.**

I built Momo because I wanted a good place to write a journal and could not find one that felt right. So I made one: a simple, continuous page for writing by day, with old entries close at hand and your words encrypted before they are stored.

Momo is open source and runs on my home server. You can use my instance at **[momo.rijanbhandari.com.np](https://momo.rijanbhandari.com.np)** or run your own.

## Screenshots

![Momo journal](docs/screenshots/journal.png)

The public instance is available at [momo.rijanbhandari.com.np](https://momo.rijanbhandari.com.np).

## What it does

- Keeps entries together in one scrollable journal, organized by date.
- Groups dates in the navigation pane by year and month.
- Lets you search your journal and jump to matching text.
- Saves edits as you write and shows when an entry has been saved.
- Encrypts each entry field independently with AES-256-GCM.
- Supports optional account registration, controlled by the server owner.

## Built with

- React, Vite, and plain JavaScript
- Node.js and Express
- MongoDB with Mongoose
- bcrypt, JSON Web Tokens, and Node.js crypto
- Docker Compose for self-hosting

## Run locally

You will need Node.js with npm and either a local MongoDB instance or Docker with Docker Compose.

### Option A: Docker Compose

1. Create `server/.env` from the example:

   ```sh
   cp server/.env.example server/.env
   ```

2. Set `JWT_SECRET` in `server/.env` to a long, random secret. Set `ALLOW_REGISTRATION=true` if you want the registration page available; otherwise leave it `false`.

3. Start Momo and MongoDB:

   ```sh
   docker compose up --build
   ```

4. Open [http://localhost:3100](http://localhost:3100).

Compose keeps MongoDB on its private container network and stores its data in a named volume.

### Option B: Run the app and database separately

1. Start MongoDB and create `server/.env` from the example:

   ```sh
   cp server/.env.example server/.env
   ```

2. Set `JWT_SECRET` to a long, random secret. Set `MONGO_URI` to your MongoDB connection string, such as `mongodb://localhost:27017/momo_journal`. Set `ALLOW_REGISTRATION=true` to allow account creation.

3. In one terminal, install the server dependencies and start the API:

   ```sh
   cd server
   npm install
   npx nodemon index.js
   ```

   The API listens on the port in `server/.env` (4000 in the example).

4. In another terminal, install the client dependencies and start Vite:

   ```sh
   cd client
   npm install
   npm run dev
   ```

5. Open the local URL printed by Vite, usually [http://localhost:5173](http://localhost:5173). Vite forwards `/api` requests to `http://localhost:4000` by default.

## Configuration

| Variable | Purpose |
| --- | --- |
| `PORT` | Express server port. The example uses `4000`. |
| `MONGO_URI` | MongoDB connection string. |
| `JWT_SECRET` | Secret used to sign login tokens. Replace the example value. |
| `ALLOW_REGISTRATION` | Set to `true` to enable account registration; otherwise registration is disabled. |

Keep `server/.env` private. Do not commit secrets or production credentials.

## Encryption and data

The server encrypts each title, excerpt, and body separately with AES-256-GCM. The encryption key is derived from the account password and a per-user salt when the user logs in. The server keeps that key in memory for the session; it is not stored in the JWT or on disk. Entry dates and the account metadata needed to run the app are not encrypted.

This design means a server restart clears active encryption sessions, so users need to log in again. Back up your MongoDB data and protect your deployment and secrets. Momo does not currently include a password reset flow.

## Self-hosting

The Docker Compose setup is a starting point for running Momo on your own server. Put it behind HTTPS using your preferred reverse proxy, keep registration disabled when you do not need it, and make regular backups of the MongoDB volume. The public instance linked above is hosted on my home server; availability depends on that server and my home internet connection.

## Contributing

Issues and pull requests are welcome. Please keep changes focused and avoid committing personal journal data, credentials, or generated build files.

The repository's [`AGENTS.md`](AGENTS.md) documents project-specific guidance for coding agents working on Momo, including the app's design goals and conventions for making changes. Contributors using an AI coding agent can point it to that file before asking it to work on the project.

## License

Momo is released under the [MIT License](LICENSE).
