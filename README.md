# สมุดเงิน

## ขึ้นเว็บ
1. สร้าง repo บน GitHub แล้วอัปโหลดทุกไฟล์ไว้ชั้นนอกสุด
2. Settings > Pages > Deploy from a branch > main / root

## เปิดระบบซิงก์ (Supabase)
1. สร้างโปรเจกต์ที่ supabase.com
2. SQL Editor: รัน supabase.sql
3. ใส่ Project URL และ anon key ใน config.js
4. Authentication > URL Configuration: ตั้ง Site URL เป็นลิงก์ GitHub Pages
5. ถ้าใช้คนเดียว สมัครบัญชีของคุณแล้วปิด Allow new users to sign up

## เปิด AI สรุป (มีค่าใช้จ่าย API)
1. Edge Functions: สร้างฟังก์ชันชื่อ summary วางโค้ดจาก summary-function.ts
2. Secrets: เพิ่ม ANTHROPIC_API_KEY (ห้ามใส่คีย์นี้ใน repo)

## ยังไม่มี
- ราคาทอง
- แจ้งเตือนตอนปิดแอป / LINE

## ราคาหุ้นจาก Google Sheets
1. สร้างชีตใหม่ > ส่วนขยาย > Apps Script วางโค้ดจาก stock-sheet.gs แล้วแก้ TOKEN (ใช้ตัวอังกฤษและตัวเลข)
2. Deploy > New deployment > Web app: Execute as = Me, Who has access = Anyone
3. ในแอปหน้าหุ้น วางลิงก์ต่อท้ายด้วย ?token=รหัสของคุณ
4. อย่าใส่ลิงก์หรือรหัสนี้ใน GitHub
