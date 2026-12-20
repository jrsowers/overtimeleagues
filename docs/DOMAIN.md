# Domain and email

`overtimeleagues.com`, registered and hosted at Namecheap. `www` forwards to the bare name.

## Website records (Vercel)

| Type  | Host  | Value                                  |
| ----- | ----- | -------------------------------------- |
| A     | `@`   | `216.198.79.1`                         |
| CNAME | `www` | `fb9997fb5b5512e1.vercel-dns-017.com.` |

Delete Namecheap's parking records first: the URL redirect on `@` and the CNAME on `www`.

## When the records are live

1. `SUPABASE_ACCESS_TOKEN=... scripts/configure-auth.sh https://overtimeleagues.com`
2. Set `NEXT_PUBLIC_APP_URL` in Vercel to the new address and redeploy.
3. Point `sync_endpoint_url` in the database vault at the new address.

## Sign-in email (Resend, through Supabase SMTP)

Host `smtp.resend.com`, port 465, user `resend`, password: a sending-only key limited to this domain.
