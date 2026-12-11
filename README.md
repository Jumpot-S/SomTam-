# POS ร้านส้มตำ + QR สั่งอาหารรายโต๊ะ

เว็บแอป (PWA) ติดตั้งได้บน PC และมือถือ ใช้ Supabase เป็นฐานข้อมูล และ GitHub Pages เป็นที่วางเว็บ

| หน้า | URL | ผู้ใช้ |
|---|---|---|
| ลูกค้าสแกนสั่ง | `#/t/<qr_token>` | ไม่ต้องล็อกอิน |
| ขายหน้าร้าน / บิล | `#/pos`, `#/bills` | เจ้าของ, แคชเชียร์ |
| ครัว | `#/kitchen` | ทุกบทบาท |
| ยอดขาย เมนู โต๊ะ/QR พนักงาน ตั้งค่า | `#/owner…` | เจ้าของ |

## 1. ตั้งค่า Supabase
1. supabase.com → New project → Region **Southeast Asia (Singapore)**
2. Database → Extensions → เปิด `pg_cron`
3. SQL Editor รันทีละไฟล์ตามลำดับ
   1. `supabase/schema.sql`
   2. `supabase/migrations/002_app_support.sql`
   3. `supabase/migrations/003_grants.sql` (สิทธิ์ตาราง — ไม่รันจะล็อกอินไม่ได้)
   4. `supabase/seed.sql` (เมนูตัวอย่าง + โต๊ะ 1–10, ข้ามได้)
4. Authentication → Users → **Add user** (ติ๊ก Auto Confirm) แล้วรันโดยแก้อีเมล:
   ```sql
   insert into public.staff_profiles (user_id, display_name, role)
   select id, 'เจ้าของร้าน', 'owner' from auth.users where email = 'owner@example.com';
   ```
5. Authentication → Sign In / Providers → **ปิด** Allow new users to sign up
6. Project Settings → API → คัดลอก Project URL และ anon (publishable) key

> ห้ามใส่ `service_role` key ในเว็บหรือใน repo

### ฟังก์ชันจัดการพนักงาน (ติดตั้งครั้งเดียว)
Supabase → Edge Functions → **Deploy a new function → Via Editor** → ตั้งชื่อ `staff-admin` → วางโค้ดจาก `supabase/functions/staff-admin/index.ts` → **Deploy function**

หลังจากนั้นเจ้าของร้านสร้างชื่อผู้ใช้/รหัสผ่านพนักงานในแอปได้เลย ถ้าเรียกแล้วได้ 401 `Invalid JWT` ให้ปิด **Verify JWT with legacy secret** ของฟังก์ชันนี้ (โค้ดตรวจสิทธิ์เจ้าของร้านเองอยู่แล้ว)

## 2. Deploy บน GitHub Pages
1. repo → Settings → Secrets and variables → Actions → แท็บ **Variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, (ไม่บังคับ) `VITE_SHOP_NAME`
2. Settings → Pages → Source: **GitHub Actions**
3. แท็บ Actions → Deploy to GitHub Pages → Run workflow (หลังจากนั้น push เข้า `main` จะ deploy เอง)
4. Supabase → Authentication → URL Configuration → Site URL = URL ของ Pages

## 3. ติดตั้งเป็นแอป
เปิด URL ของร้าน แล้วกดปุ่ม **ติดตั้งแอป** (หน้าเข้าสู่ระบบ / มุมขวาบน)

| เครื่อง | วิธี |
|---|---|
| Android (Chrome) | ปุ่มติดตั้งแอป หรือเมนู ⋮ → ติดตั้งแอป |
| iPhone / iPad (Safari) | แชร์ → เพิ่มไปยังหน้าจอโฮม |
| Windows / Mac (Chrome, Edge) | ปุ่มติดตั้งแอป หรือไอคอนติดตั้งที่ช่อง URL |

ลูกค้าไม่ต้องติดตั้ง สแกน QR แล้วสั่งได้เลย ต้องมีอินเทอร์เน็ตจึงจะขายได้ (แคชเฉพาะไฟล์หน้าเว็บ)

## 4. เริ่มใช้งาน
- ตั้งค่า: ชื่อร้าน พร้อมเพย์ VAT ค่าบริการ
- โต๊ะ/QR → พิมพ์ QR (A4, 6 ใบ/หน้า)
- พนักงาน: ตั้งชื่อผู้ใช้และรหัสผ่านในหน้า “พนักงาน” (ต้องติดตั้งฟังก์ชัน `staff-admin` ก่อน)
- ทดสอบสั่ง → รับ → ครัว → คิดเงิน → ดูยอด ก่อนติด QR จริง

## ข้อมูลรายเดือน
ทุกคืน 00:10 น. ฐานข้อมูลปิดยอดเดือนที่จบแล้ว **ลบรายละเอียดบิล/ออเดอร์ถาวร** เหลือยอดรายวัน รายเดือน เมนูขายดี และชั่วโมงขายดี
- ดาวน์โหลด Excel ก่อนสิ้นเดือน (แอปมีแถบเตือน) ร้านที่จด VAT/นิติบุคคลต้องเก็บเอกสารตามกฎหมาย
- แนะนำตั้ง "วันผ่อนผัน" 3–7 วัน (ค่าเริ่มต้น 0)
- แพ็กเกจฟรีของ Supabase อาจพักโปรเจกต์เมื่อไม่มีการใช้งาน และไม่มีสำรองข้อมูลอัตโนมัติ

## สิ่งที่เพิ่มจากสเปก (`002_app_support.sql`)
สิทธิ์อัปโหลดรูปเมนู, ปิดโต๊ะที่ไม่มีรายการ (`cancel_session`), ยกเลิกรายการที่เสิร์ฟแล้วเฉพาะเจ้าของ, กันปิดยอดเดือนข้ามลำดับ

## สมมติฐาน
- QR เป็นรหัสคงที่ต่อโต๊ะ ใครถ่ายรูปไว้ก็สั่งได้ จึงควรเปิด "ต้องกดรับออเดอร์" ไว้ (ค่าเริ่มต้น)
- ขนาดกระดาษใบเสร็จ 58/80 มม. จำแยกตามเครื่อง

## พัฒนาในเครื่อง
```bash
cp .env.example .env   # ใส่ URL และ anon key
npm install && npm run dev
```

## Checklist ก่อนเปิดร้าน
- [ ] สแกน QR จากมือถือจริง สั่งได้ และมีเสียงที่จอแคชเชียร์/ครัว
- [ ] อัปโหลดรูปเมนูได้
- [ ] คิดเงินทุกวิธี และสแกนพร้อมเพย์ได้ยอดตรง
- [ ] พิมพ์ใบเสร็จกับเครื่องพิมพ์จริง
- [ ] บัญชีครัวเข้าหน้ายอดขายไม่ได้
- [ ] `select * from cron.job;` เห็น `pos-monthly-close`
