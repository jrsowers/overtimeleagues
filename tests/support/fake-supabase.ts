/**
 * A local stand-in for Supabase, for end-to-end tests only. It speaks the small
 * part of the Auth and REST APIs this app uses, over the real migration in an
 * embedded Postgres, so tests never touch the hosted project or send email.
 */
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { testDb } from './db'

export const PORT = 54399,
  SECRET = 'e2e-secret',
  PUBLISHABLE = 'e2e-publishable',
  CODE = '246810'
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url'),
  id = (s: string) => `"${s.replace(/[^a-z_0-9]/gi, '')}"`

async function main() {
  const { db } = await testDb(),
    tokens = new Map<string, string>(),
    asked = new Set<string>()
  const user = async (email: string) => {
    const r = await db.query<{ id: string; email: string }>(
      'insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id, email',
      [email],
    )
    return {
      ...r.rows[0],
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: {},
      user_metadata: {},
      created_at: new Date().toISOString(),
    }
  }
  const session = async (email: string) => {
    const u = await user(email),
      exp = Math.floor(Date.now() / 1000) + 3600,
      t = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, email, exp, role: 'authenticated', jti: randomUUID() })}.${b64('x')}`
    tokens.set(t, email)
    return {
      access_token: t,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: exp,
      refresh_token: randomUUID(),
      user: u,
    }
  }

  async function rest(method: string, url: URL, h: Record<string, string | string[] | undefined>, body: string) {
    const name = url.pathname.replace('/rest/v1/', ''),
      prefer = String(h.prefer ?? ''),
      args: unknown[] = [],
      arg = (v: unknown) => `$${args.push(v)}`
    if (name.startsWith('rpc/')) {
      const p = JSON.parse(body || '{}'),
        keys = Object.keys(p)
      const r = await db.query<{ r: unknown }>(
        `select to_json(public.${id(name.slice(4))}(${keys.map((k) => `${id(k)} => ${arg(typeof p[k] === 'object' && p[k] !== null ? JSON.stringify(p[k]) : p[k])}`).join(', ')})) r`,
        args,
      )
      return { body: r.rows[0]?.r ?? null }
    }
    const table = `public.${id(name)}`,
      where: string[] = [],
      order: string[] = []
    for (const [k, raw] of url.searchParams) {
      if (['select', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue
      if (k === 'order') {
        order.push(
          ...raw.split(',').map((o) => {
            const [c, d] = o.split('.')
            return `${id(c)} ${d === 'desc' ? 'desc' : 'asc'}`
          }),
        )
        continue
      }
      const not = raw.startsWith('not.'),
        v = not ? raw.slice(4) : raw,
        op = v.slice(0, v.indexOf('.')),
        val = v.slice(v.indexOf('.') + 1)
      const sql =
        op === 'eq'
          ? `${id(k)}::text = ${arg(val)}`
          : op === 'gte'
            ? `${id(k)} >= ${arg(val)}`
            : op === 'is'
              ? `${id(k)} is ${val === 'null' ? 'null' : val === 'true'}`
              : op === 'in'
                ? `${id(k)}::text = any(${arg(
                    val
                      .slice(1, -1)
                      .split(',')
                      .map((x) => x.replace(/^"|"$/g, '')),
                  )})`
                : null
      if (!sql) throw new Error(`stand-in does not support ${raw}`)
      where.push(not ? `not (${sql})` : sql)
    }
    const w = where.length ? ` where ${where.join(' and ')}` : '',
      sel = url.searchParams.get('select') ?? '*'
    const cols = (sel.match(/[^,(]+(\([^)]*\))?/g) ?? ['*'])
      .map((c) => {
        const m = c.trim().match(/^(\w+)\((.*)\)$/)
        return m
          ? `(select row_to_json(x) from (select ${m[2].split(',').map(id).join(',')} from public.${id(m[1])} e where e.id = t.league_id) x) as ${id(m[1])}`
          : c.trim() === '*'
            ? 't.*'
            : `t.${id(c.trim())}`
      })
      .join(', ')
    const rows = async (sql: string) => (await db.query<{ j: unknown[] }>(sql, args)).rows[0].j
    if (method === 'GET' || method === 'HEAD') {
      const count = prefer.includes('count=exact')
        ? (await db.query<{ n: number }>(`select count(*)::int n from ${table} t${w}`, args)).rows[0].n
        : null
      const lim = url.searchParams.get('limit'),
        off = url.searchParams.get('offset')
      const out = await rows(
        `select coalesce(json_agg(q), '[]') j from (select ${cols} from ${table} t${w}${order.length ? ` order by ${order.join(', ')}` : ''}${lim ? ` limit ${Number(lim)}` : ''}${off ? ` offset ${Number(off)}` : ''}) q`,
      )
      return { body: out, count }
    }
    if (method === 'DELETE')
      return {
        body: await rows(
          `with t as (delete from ${table}${w} returning *) select coalesce(json_agg(t), '[]') j from t`,
        ),
      }
    const data = JSON.parse(body),
      list = Array.isArray(data) ? data : [data],
      keys = [...new Set(list.flatMap((r) => Object.keys(r)))].map(id)
    if (method === 'PATCH') {
      const src = arg(JSON.stringify(data))
      return {
        body: await rows(
          `with t as (update ${table} set ${keys.map((k) => `${k} = (select ${k} from jsonb_populate_record(null::${table}, ${src}))`).join(', ')}${w} returning *) select coalesce(json_agg(q), '[]') j from (select ${cols} from t) q`,
        ),
      }
    }
    const pk = (
      await db.query<{ c: string }>(
        `select string_agg(quote_ident(a.attname), ',') c from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey) where i.indrelid = '${table}'::regclass and i.indisprimary`,
      )
    ).rows[0].c
    const on = url.searchParams.get('on_conflict')?.split(',').map(id).join(',') ?? pk,
      conflict = prefer.includes('merge-duplicates')
        ? ` on conflict (${on}) do update set ${keys.map((k) => `${k} = excluded.${k}`).join(', ')}`
        : prefer.includes('ignore-duplicates')
          ? ` on conflict (${on}) do nothing`
          : ''
    return {
      status: 201,
      body: await rows(
        `with t as (insert into ${table} (${keys.join(', ')}) select ${keys.join(', ')} from jsonb_populate_recordset(null::${table}, ${arg(JSON.stringify(list))})${conflict} returning *) select coalesce(json_agg(q), '[]') j from (select ${cols} from t) q`,
      ),
    }
  }

  createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    const url = new URL(req.url!, `http://localhost:${PORT}`),
      key = String(req.headers.apikey ?? ''),
      send = (s: number, o: unknown, head = {}) => {
        res.writeHead(s, { 'content-type': 'application/json', ...head })
        res.end(req.method === 'HEAD' ? '' : JSON.stringify(o))
      }
    try {
      if (url.pathname === '/__sql') return send(200, body ? (await db.query(body)).rows : 'ready')
      if (url.pathname === '/auth/v1/otp') {
        // One email a minute to each address, as the real one does. Kept to this address so other tests can hurry.
        const to = JSON.parse(body).email
        if (to === 'hurry@example.test' && asked.has(to))
          return send(429, {
            code: 429,
            error_code: 'over_email_send_rate_limit',
            msg: 'For security purposes, you can only request this after 39 seconds.',
          })
        asked.add(to)
        return send(200, {})
      }
      if (url.pathname === '/auth/v1/verify') {
        const p = JSON.parse(body),
          email = p.token_hash
            ? p.token_hash.startsWith('valid-token-hash-for:')
              ? p.token_hash.slice(21)
              : null
            : p.token === CODE
              ? p.email
              : null
        return email
          ? send(200, await session(email))
          : send(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' })
      }
      if (url.pathname === '/auth/v1/token') {
        const p = JSON.parse(body),
          code = String(p.auth_code ?? '')
        return p.code_verifier && code.startsWith('valid-code-for:')
          ? send(200, await session(code.slice(15)))
          : send(403, { code: 403, error_code: 'bad_code_verifier', msg: 'invalid' })
      }
      if (url.pathname === '/auth/v1/user') {
        const e = tokens.get(String(req.headers.authorization ?? '').replace('Bearer ', ''))
        return e ? send(200, await user(e)) : send(403, { code: 403, error_code: 'bad_jwt', msg: 'bad token' })
      }
      if (url.pathname === '/auth/v1/logout') {
        res.writeHead(204)
        return res.end()
      }
      if (url.pathname.startsWith('/rest/v1/')) {
        if (key !== SECRET) return send(403, { code: '42501', message: 'permission denied' })
        const r = await rest(req.method!, url, req.headers, body),
          one = String(req.headers.accept).includes('vnd.pgrst.object')
        if (one) {
          const a = r.body as unknown[]
          return a.length === 1 ? send(200, a[0]) : send(406, { code: 'PGRST116', message: `${a.length} rows` })
        }
        return send(r.status ?? 200, r.body, r.count != null ? { 'content-range': `0-0/${r.count}` } : {})
      }
      send(404, { message: url.pathname })
    } catch (e) {
      const x = e as { code?: string; message: string; detail?: string }
      send(x.code === '23505' ? 409 : 400, { code: x.code ?? 'XX000', message: x.message, details: x.detail ?? null })
    }
  }).listen(PORT, '127.0.0.1', () => console.log('stand-in ready'))
}
main()
