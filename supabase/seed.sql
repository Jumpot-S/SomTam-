-- ============ PART 9: SEED DATA ============
insert into public.categories (name, sort_order) values
 ('ส้มตำ',1),('ยำ',2),('ลาบ/น้ำตก',3),('ปิ้งย่าง/ทอด',4),('ต้ม',5),('ข้าว/เส้น',6),('เครื่องดื่ม',7);
insert into public.menu_items (category_id, name, name_en, price, has_spice_level,
sort_order)
select c.id, v.name, v.name_en, v.price, v.spicy, v.ord
from (values
  ('ส้มตำ','ตำไทย','Thai Papaya Salad',50,true,1),
  ('ส้มตำ','ตำไทยไข่เค็ม','Papaya Salad with Salted Egg',60,true,2),
  ('ส้มตำ','ตำปูปลาร้า','Papaya Salad with Crab and Pla Ra',50,true,3),
  ('ส้มตำ','ตำลาว','Lao Style Papaya Salad',50,true,4),
  ('ส้มตำ','ตำซั่ว','Papaya Salad with Rice Noodles',60,true,5),
  ('ส้มตำ','ตำข้าวโพด','Corn Salad',60,true,6),
  ('ส้มตำ','ตำแตง','Cucumber Salad',50,true,7),
  ('ส้มตำ','ตำป่า','Mixed Spicy Salad',70,true,8),
  ('ยำ','ยำวุ้นเส้น','Glass Noodle Salad',70,true,1),
  ('ยำ','ยำหมูยอ','Vietnamese Sausage Salad',70,true,2),
  ('ลาบ/น้ำตก','ลาบหมู','Spicy Minced Pork Salad',80,true,1),
  ('ลาบ/น้ำตก','น้ำตกหมู','Grilled Pork Salad',80,true,2),
  ('ลาบ/น้ำตก','ลาบเป็ด','Spicy Minced Duck Salad',90,true,3),
  ('ปิ้งย่าง/ทอด','ไก่ย่าง (ครึ่งตัว)','Grilled Chicken (Half)',120,false,1),
  ('ปิ้งย่าง/ทอด','คอหมูย่าง','Grilled Pork Neck',100,false,2),
  ('ปิ้งย่าง/ทอด','ไส้กรอกอีสาน','Isan Sausage',60,false,3),
  ('ปิ้งย่าง/ทอด','ปีกไก่ทอด','Fried Chicken Wings',80,false,4),
  ('ต้ม','ต้มแซ่บกระดูกอ่อน','Spicy Pork Rib Soup',90,true,1),
  ('ข้าว/เส้น','ข้าวเหนียว','Sticky Rice',10,false,1),
  ('ข้าว/เส้น','ขนมจีน','Rice Vermicelli',10,false,2),
  ('เครื่องดื่ม','น้ำเปล่า','Water',10,false,1),
  ('เครื่องดื่ม','น้ำแข็ง (ถัง)','Ice Bucket',20,false,2),
  ('เครื่องดื่ม','โค้ก','Coke',20,false,3),
  ('เครื่องดื่ม','ชาไทย','Thai Iced Tea',30,false,4)
) v(cat, name, name_en, price, spicy, ord)
join public.categories c on c.name = v.cat;
insert into public.option_groups (name, min_select, max_select, sort_order) values
 ('ใส่เพิ่ม', 0, 5, 1), ('ไม่ใส่', 0, 5, 2);
insert into public.options (group_id, name, extra_price, sort_order)
select g.id, v.name, v.price, v.ord
from (values
  ('ใส่เพิ่ม','กุ้งสด',20,1), ('ใส่เพิ่ม','ปูดอง',10,2), ('ใส่เพิ่ม','ไข่เค็ม',15,3),
  ('ใส่เพิ่ม','หมูยอ',15,4), ('ใส่เพิ่ม','แคบหมู',10,5),
  ('ไม่ใส่','ไม่ใส่ถั่ว',0,1), ('ไม่ใส่','ไม่ใส่กุ้งแห้ง',0,2),
  ('ไม่ใส่','ไม่ใส่มะเขือเทศ',0,3), ('ไม่ใส่','ไม่ใส่ผงชูรส',0,4), ('ไม่ใส่','ไม่หวาน',0,5)
) v(grp, name, price, ord)
join public.option_groups g on g.name = v.grp;

insert into public.menu_item_option_groups (menu_item_id, group_id)
select m.id, g.id
  from public.menu_items m
  join public.categories c on c.id = m.category_id
 cross join public.option_groups g
 where c.name in ('ส้มตำ','ยำ');

insert into public.dining_tables (name, sort_order)
select 'โต๊ะ ' || n, n from generate_series(1, 10) n;

