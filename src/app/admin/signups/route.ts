import { csv } from '@/lib/csv'
import { readSignups, requireSuperAdmin } from '@/lib/data/admin'

/** The homepage list as a spreadsheet. Super Admin only. */
export async function GET() {
  await requireSuperAdmin()
  const rows = await readSignups()
  return new Response(
    '\uFEFF' + csv([['Name', 'Email', 'Signed up'], ...rows.map((r) => [r.name, r.email, r.created_at])]),
    {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="overtime-signups.csv"',
        'Cache-Control': 'private, no-store',
      },
    },
  )
}
