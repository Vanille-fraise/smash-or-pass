This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Environment Variables

Vercel Blob uses `BLOB_READ_WRITE_TOKEN` on the server for upload token generation and blob deletion. Keep this variable server-only and mark it as **Sensitive** in Vercel. If Vercel reports that the value is visible to anyone with project access, rotate the token from the Blob store, replace the project environment variable, save it as Sensitive, and redeploy.

Mark all server-side credentials as Sensitive in Vercel:

- `BLOB_READ_WRITE_TOKEN`
- `DATABASE_URL`
- `DATABASE_URL_UNPOOLED`
- `PROD_DATABASE_URL`
- `FIREBASE_ADMIN_PRIVATE_KEY`
- `FIREBASE_ADMIN_CLIENT_EMAIL`
- `FIREBASE_ADMIN_PROJECT_ID`
- `GEMINI_API_KEY`
- `SMTP_PASS`
- `SMTP_USER`
- `CARD_IMAGE_MODAL_URL`
- `CARD_IMAGE_MODAL_SECRET`

Variables prefixed with `NEXT_PUBLIC_` are bundled for browser access by design. Do not put secrets in `NEXT_PUBLIC_*` variables.

The card-image pipeline runs on Modal serverless GPU. The Next.js server only needs `CARD_IMAGE_MODAL_URL` (the deployed endpoint) and `CARD_IMAGE_MODAL_SECRET` (its bearer token, which must equal the Modal secret `PROCESS_ENDPOINT_SECRET`). `MODAL_TOKEN_ID`/`MODAL_TOKEN_SECRET` are local-only credentials for `modal deploy` and must not be added to Vercel. See `AGENTS.md` → "Image pipeline (Modal)".

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
