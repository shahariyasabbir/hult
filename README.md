# Hult Prize at BAIUST

A responsive campus-program landing page for the Hult Prize at BAIUST, including a team registration form and a Node.js API backed by SQLite.

## Run locally

```sh
npm install
npm run dev
```

Use Node.js 22.12 or newer, then open the Vite URL shown in the terminal. The Vite development server also hosts the registration API. SQLite is the primary store at `data/registrations.sqlite`; `data/registrations.json` is refreshed as a readable copy, and `data/registrations.csv` as a spreadsheet-ready export, after registrations are saved. The team lead and each other team member's name, email, and phone number are stored.

To run the API by itself:

```sh
npm run server
```

The standalone API listens on `http://127.0.0.1:3001` by default. Configure `PORT` and `HOST` to change the listening address, or set `REGISTRATION_DATABASE_PATH` to choose a different SQLite database file. Existing JSON entries are imported into SQLite at startup, then the JSON file is refreshed from SQLite so it includes both old and new registrations.

## API

- `POST /api/registrations` validates and saves a team registration. Duplicate email addresses return `409`.
- `GET /api/registrations/count` returns the number of saved registrations without exposing registration details.

The API limits request bodies, validates fields on the server, rejects duplicate team-lead email addresses, and stores the submitted team contacts, team information, idea, and submission time. The count endpoint does not expose registration details. Keep the generated database and export files private and backed up appropriately.

## Registration confirmation emails

After a successful registration, the team lead receives a confirmation email. Each additional team member receives a confirmation that includes the team name and team leader. Emails are sent through [Resend](https://resend.com/) and are sent only when both of these environment variables are configured:

- `RESEND_API_KEY`: a Resend API key.
- `REGISTRATION_EMAIL_FROM`: a sender address verified with Resend, for example `Hult Prize at BAIUST <registration@your-verified-domain>`.

Set these variables for the local API process and in Netlify's site environment variables for production. The Netlify production form is still saved through Netlify Forms; if email delivery fails, the registration remains received and the confirmation message will ask the contestant to contact the organizers.

## Deploy on Netlify

The production frontend submits registrations through Netlify Forms. The local development server uses the local API and SQLite database; local database and CSV exports are not synchronized to Netlify automatically.

1. Connect the repository to Netlify and deploy with the included `netlify.toml` settings.
2. In the Netlify site dashboard, enable form detection under **Forms** and deploy again so Netlify can detect the registration form.
3. After a successful deployment, find submissions in **Site dashboard → Forms → registration → Submissions**.

Existing registrations in local SQLite/JSON files are not uploaded to Netlify automatically. Keep those files private; do not commit them. Configure an appropriate retention policy before collecting real participant data.

## Checks

```sh
npm run lint
npm test
npm run build
```
