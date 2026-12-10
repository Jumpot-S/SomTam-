export default function Setup() {
  return (
    <main className="mx-auto max-w-lg p-6">
      <h1 className="mb-3 text-2xl font-bold text-chili">ยังไม่ได้ตั้งค่าฐานข้อมูล</h1>
      <ol className="card list-decimal space-y-2 pl-8">
        <li>สร้างโปรเจกต์ที่ supabase.com แล้วรัน SQL ในโฟลเดอร์ <code>supabase/</code></li>
        <li>GitHub → Settings → Secrets and variables → Actions → Variables เพิ่ม <code>VITE_SUPABASE_URL</code> และ <code>VITE_SUPABASE_ANON_KEY</code></li>
        <li>แท็บ Actions → Deploy to GitHub Pages → Run workflow</li>
      </ol>
      <p className="mt-3 text-stone-600">รันในเครื่อง: คัดลอก <code>.env.example</code> เป็น <code>.env</code> แล้วใส่ค่า — ดูรายละเอียดใน README</p>
    </main>
  );
}
