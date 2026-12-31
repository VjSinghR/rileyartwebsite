# Riley Phillips portfolio

A Cloudflare Worker portfolio for Riley Phillips. Artwork files live in R2. Collections, artwork records, and contact inquiries live in D1.

Images and project text come from [rileyphillips.art](https://rileyphillips.art).

## Local development

```bash
npm install
npm run db:local
npm run r2:local
npx wrangler dev
```

Then open the local URL Wrangler prints.

## Cloudflare setup

1. In the Cloudflare dashboard, open **Storage & databases → R2** and complete the R2 checkout. R2 has a free monthly allowance; this step still has to be done in the dashboard.
2. Create the bucket if it does not exist:

```bash
npx wrangler r2 bucket create riley-artwork
```

3. Apply the remote database and upload the artwork:

```bash
npm run db:remote
npm run r2:remote
npm run deploy
```

The D1 database `riley-portfolio` is already created in the connected Cloudflare account.

## What the site includes

- Work collections for professional animation pieces, Solo Joe 3, Willows, and illustration
- Hire page for commissions and client work
- Shop page for print and original inquiries
- Contact form that stores inquiries in D1
