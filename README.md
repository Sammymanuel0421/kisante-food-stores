# Kisante food stores

A public website for finding and ordering from food stores in Kisante, Makilala, North Cotabato. It runs on Cloudflare Workers with a D1 database.

## Put it online

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sammymanuel0421/kisante-food-stores)

1. Create a free Cloudflare account.
2. Press the button above and connect your GitHub account when asked.
3. Replace `change-me` in **ADMIN_PASSWORD** with your own password of at least 12 characters. Admin sign-in stays off until you do.
4. Press deploy. Cloudflare creates the database and gives you the website link.

## Run it

- **Approve stores:** open the website, tap **Site admin** at the bottom, sign in, open a store, then tap **Approve store**. Four stores from public map listings are waiting. Call them first.
- **Store owners:** each new store gets a store code. The owner uses it to change food, prices and hours at once. A new name, number, address or pin needs approval again.
- **Lost store code:** the admin can edit or delete any store.

## For developers

`npm install`, put `ADMIN_PASSWORD=test-password-123` in `.dev.vars`, then `npm run dev` and `npm test`.

Map data © OpenStreetMap contributors, Overture Maps Foundation.
