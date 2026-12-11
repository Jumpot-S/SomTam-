// สร้าง/ตั้งรหัส/ลบบัญชีพนักงาน — คีย์ลับอยู่ฝั่งเซิร์ฟเวอร์เท่านั้น และอนุญาตเฉพาะเจ้าของร้าน
import { createClient } from 'npm:@supabase/supabase-js@2';

const DOMAIN = '@staff.local'; // ต้องตรงกับ STAFF_DOMAIN ในแอป
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });
const fail = (error: string, status = 400) => reply({ error }, status);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const url = Deno.env.get('SUPABASE_URL')!;
  const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

  // ตรวจว่าผู้เรียกเป็นเจ้าของร้านที่ยังใช้งานอยู่ (อ่านด้วยสิทธิ์ของผู้เรียกเอง)
  const caller = createClient(url, req.headers.get('apikey') ?? '', {
    ...noSession, global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user } } = await caller.auth.getUser(token);
  if (!user) return fail('FORBIDDEN', 401);
  const { data: me } = await caller.from('staff_profiles').select('role, active').eq('user_id', user.id).maybeSingle();
  if (!me?.active || me.role !== 'owner') return fail('FORBIDDEN', 403);

  const admin = createClient(url, secret, noSession).auth.admin;
  const body = await req.json().catch(() => ({}));
  const badPassword = typeof body.password !== 'string' || body.password.length < 6 || body.password.length > 72;
  const isStaff = async (id: string) =>
    Boolean((await caller.from('staff_profiles').select('user_id').eq('user_id', id).maybeSingle()).data);

  if (body.action === 'list') {
    const { data, error } = await admin.listUsers({ perPage: 1000 });
    if (error) return fail(error.message, 500);
    return reply({ logins: Object.fromEntries(data.users.map((u) => [u.id, (u.email ?? '').replace(DOMAIN, '')])) });
  }

  if (body.action === 'create') {
    const username = String(body.username ?? '').trim().toLowerCase();
    const name = String(body.name ?? '').trim();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) return fail('BAD_USERNAME');
    if (badPassword) return fail('WEAK_PASSWORD');
    if (!name || !['owner', 'cashier', 'kitchen'].includes(body.role)) return fail('BAD_INPUT');
    const { data, error } = await admin.createUser({ email: username + DOMAIN, password: body.password, email_confirm: true });
    if (error) return fail(/already|exists/i.test(error.message) ? 'USERNAME_TAKEN' : error.message);
    const added = await caller.from('staff_profiles').insert({ user_id: data.user.id, display_name: name, role: body.role });
    if (added.error) {
      await admin.deleteUser(data.user.id); // ไม่ให้เหลือบัญชีค้างที่ไม่มีสิทธิ์
      return fail(added.error.message, 500);
    }
    return reply({ ok: true });
  }

  if (!(await isStaff(String(body.user_id)))) return fail('USER_NOT_FOUND', 404);

  if (body.action === 'password') {
    if (badPassword) return fail('WEAK_PASSWORD');
    const { error } = await admin.updateUserById(body.user_id, { password: body.password });
    return error ? fail(error.message, 500) : reply({ ok: true });
  }

  if (body.action === 'delete') {
    if (body.user_id === user.id) return fail('CANNOT_DELETE_SELF');
    const { error } = await admin.deleteUser(body.user_id);
    return error ? fail(error.message, 500) : reply({ ok: true });
  }

  return fail('BAD_INPUT');
});
