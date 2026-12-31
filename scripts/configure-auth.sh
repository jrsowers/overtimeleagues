#!/bin/bash
# Sets return addresses on the hosted project, then (when RESEND_API_KEY is set)
# connects Resend as the sender and loads the branded sign-in email.
#   SUPABASE_ACCESS_TOKEN=... [RESEND_API_KEY=...] scripts/configure-auth.sh https://example.com
# Pass the key only once the domain is verified in Resend: until then every
# sign-in email would fail.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE="${1:?site address}"; REF=ejmatabffvzgcqazhfdg
FALLBACK=https://overtimeleagues.vercel.app
patch() { curl -sS --max-time 30 -X PATCH -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H 'Content-Type: application/json' --data @- "https://api.supabase.com/v1/projects/$REF/config/auth"; }
jq -n --arg site "$SITE" --arg fallback "$FALLBACK" '{site_url: $site, uri_allow_list: (["http://localhost:3100", $site, $fallback] | unique | map(. + "/auth/confirm**") | join(",")), mailer_otp_length: 6}' |
  patch | jq -c '{message, site_url, uri_allow_list, mailer_otp_length}'
[ -n "${RESEND_API_KEY:-}" ] || { echo "no RESEND_API_KEY: sender left as it is"; exit 0; }
export RESEND_API_KEY
# The key is read from the environment so it never shows in a process list.
jq -n '{external_email_enabled: true, smtp_host: "smtp.resend.com", smtp_port: "465", smtp_user: "resend", smtp_pass: env.RESEND_API_KEY, smtp_admin_email: "login@overtimeleagues.com", smtp_sender_name: "Overtime Leagues", rate_limit_email_sent: 60}' |
  patch | jq -c '{message, smtp_host, smtp_admin_email, smtp_sender_name, rate_limit_email_sent}'
# The code in the subject keeps every email separate. With one subject, Gmail stacks them up and people tap an old link.
jq -n --rawfile html supabase/templates/sign-in.html '"{{ .Token }} is your Overtime Leagues sign-in code" as $s | {mailer_subjects_magic_link: $s, mailer_subjects_confirmation: $s, mailer_templates_magic_link_content: $html, mailer_templates_confirmation_content: $html}' |
  patch | jq -c '{message, subject: .mailer_subjects_magic_link}'
