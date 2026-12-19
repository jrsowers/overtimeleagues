#!/bin/bash
# Sets return addresses on the hosted project, then the branded sign-in email.
#   SUPABASE_ACCESS_TOKEN=... scripts/configure-auth.sh https://example.com
# Supabase refuses the second step until a custom SMTP sender is connected.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE="${1:?site address}"; REF=ejmatabffvzgcqazhfdg
patch() { curl -sS --max-time 30 -X PATCH -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H 'Content-Type: application/json' --data @- "https://api.supabase.com/v1/projects/$REF/config/auth"; }
jq -n --arg site "$SITE" '{site_url: $site, uri_allow_list: ("http://localhost:3100/auth/confirm**," + $site + "/auth/confirm**"), mailer_otp_length: 6}' |
  patch | jq -c '{message, site_url, uri_allow_list, mailer_otp_length}'
jq -n --rawfile html supabase/templates/sign-in.html '"Your Overtime Leagues sign-in link" as $s | {mailer_subjects_magic_link: $s, mailer_subjects_confirmation: $s, mailer_templates_magic_link_content: $html, mailer_templates_confirmation_content: $html}' |
  patch | jq -c '{message, subject: .mailer_subjects_magic_link}'
