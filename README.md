# Kisante food stores

A public website for finding and ordering from food stores in Kisante, Makilala, North Cotabato. It runs on Cloudflare Workers with a D1 database.

## Put it online

1. Sign in to https://dash.cloudflare.com (a free account is enough) and confirm your email address if asked.
2. Open **Workers & Pages**, select **Create application**, then **GitHub**, and choose this repository.
3. Keep the name `kisante-food-stores` and the deploy command `npx wrangler deploy`. Leave the build command empty. Select **Save and Deploy**.
4. Open the new project, then **Settings** > **Variables and Secrets**. Add a **Secret** named `ADMIN_PASSWORD` with your own password of at least 12 characters, and deploy the change.

## Run it

- **Approve stores:** open the website, tap **Site admin** at the bottom, sign in, open a store, then tap **Approve store**. Four stores from public map listings are waiting. Call them first.
- **Store owners:** each new store gets a store code. The owner uses it to change food, prices and hours at once. A new name, number, address or pin needs approval again.
- **Lost store code:** the admin can edit or delete any store.

## For developers

`npm install`, put `ADMIN_PASSWORD=test-password-123` in `.dev.vars`, then `npm run dev` and `npm test`.

Map data © OpenStreetMap contributors, Overture Maps Foundation.
