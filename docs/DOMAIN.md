# Domain and email

`overtimeleagues.com`, registered and hosted at Namecheap. `www` forwards to the bare name.

## Website records (Vercel)

| Type  | Host  | Value                                  |
| ----- | ----- | -------------------------------------- |
| A     | `@`   | `216.198.79.1`                         |
| CNAME | `www` | `fb9997fb5b5512e1.vercel-dns-017.com.` |

Delete Namecheap's parking records first: the URL redirect on `@` and the CNAME on `www`.

## Changing the address

Done for overtimeleagues.com on December 20, 2026. To move again:

1. `SUPABASE_ACCESS_TOKEN=... scripts/configure-auth.sh https://overtimeleagues.com`
2. Set `NEXT_PUBLIC_APP_URL` in Vercel to the new address and redeploy.
3. Point `sync_endpoint_url` in the database vault at the new address.

## Email records (Resend)

Resend region us-east-1. Enter only the short host name; Namecheap adds the domain.

| Type  | Host                | Value                                                |
| ----- | ------------------- | ---------------------------------------------------- |
| TXT   | `resend._domainkey` | The `p=...` key shown in Resend                      |
| TXT   | `send`              | `v=spf1 include:amazonses.com ~all`                  |
| CNAME | `rsend`             | `send.forge.rmta.net`                                |
| MX    | `send`              | `feedback-smtp.us-east-1.amazonses.com`, priority 10 |
| TXT   | `_dmarc`            | `v=DMARC1; p=none;`                                  |

The MX record goes under Mail Settings, set to Custom MX. That turns off Namecheap's email forwarding for the domain.

## Sign-in email (Resend, through Supabase SMTP)

Once Resend shows the domain as verified, run `SUPABASE_ACCESS_TOKEN=... RESEND_API_KEY=... scripts/configure-auth.sh https://overtimeleagues.com`. Mail comes from `login@overtimeleagues.com`, and recaps from `recaps@overtimeleagues.com`. The key can only send, only from this domain, and lives in `.env.local`, Supabase and Vercel.
