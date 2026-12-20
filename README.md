# Glovia Jewellers

A jewellery storefront with customer login, wishlist, order history, UPI checkout, and a private admin studio. Built with React, Vite, TypeScript, and Supabase.

## Run locally

1. In `.env`, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (the Supabase publishable key), `VITE_UPI_ID`, and `VITE_WHATSAPP_NUMBER` (the shop number with country code, digits only). Never use a Supabase secret/service-role key in the browser app.
2. Install dependencies and start the app:

   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

3. Open the Local URL printed by Vite, usually `http://localhost:5173`.

## Supabase setup

For a **new Supabase project**, run the SQL migrations in `supabase/migrations/` in filename order. This creates customer profiles, categories, products, image storage, private inventory, wishlists, and orders.

If the base tables already exist in your project, **do not rerun the first two migrations**. The Glovia storefront adds wishlists and customer orders; run only `20261218100000_wishlist_orders.sql` once in Supabase SQL Editor to add those features.

Register an account at `/register`. To give your owner account admin access, run this in Supabase SQL Editor (replace the email):

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

The home page uses product photography uploaded from Admin; it does not display a hard-coded product photo. Collection buttons navigate to dedicated pages at `/collections/:slug`, and `/collections/all` shows all available products. Sign in at `/admin/login`. The admin studio lets you maintain product details, photos, collection categories, stock, customer accounts, and order/payment status.

### UPI checkout

The customer checkout creates a pending order, checks current stock, and reserves the ordered units in a database transaction. A UPI QR code and UPI-app link are shown using `VITE_UPI_ID`. Customers submit their UPI transaction reference; the admin must verify the transfer in their bank/UPI app and mark it paid in the admin studio. Cancelling an order releases its reserved stock. This manual UPI flow does not verify payments automatically and does not support card payments.

UPI payments go to the account associated with your UPI ID. Do not collect card details in this app. For automated confirmation or card payments, integrate a payment gateway with a server-side function.

Customer passwords are managed by Supabase Auth and are never visible to the admin.

## Publish

Deploy the Vite app from the `Glovia` project directory with `npm run build`; the output directory is `dist`. Configure the app's `VITE_*` variables in the hosting build environment and configure the deployed URL in Supabase Auth settings. Free host subdomains are available; custom domains may cost extra.

### Cloudflare environment variables

- For **Cloudflare Pages**, open **Workers & Pages → your Pages project → Settings → Variables and Secrets**.
- For a **Worker connected to Workers Builds**, open **Workers & Pages → your Worker → Settings → Build → Build variables and secrets**. These variables are provided to the build command; runtime Worker variables alone are not substituted into the Vite bundle.
- Confirm `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_UPI_ID`, and `VITE_WHATSAPP_NUMBER` are configured for the production build. Set preview values too if you use preview deployments.
- Set `VITE_WHATSAPP_NUMBER` to the shop number with its country code. The app removes spaces and punctuation before building `https://wa.me/<number>`. Do not put the number in source code.
- Vite embeds `VITE_*` values during `npm run build`, so save the variable and run a new deployment/build after adding or changing it.
