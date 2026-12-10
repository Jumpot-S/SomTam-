import { useLayoutEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { dateTime, money, spiceText } from '../lib/format';
import { store } from '../lib/hooks';
import type { Bill, Settings } from '../types';
import { useAction } from './ui';

const PAY: Record<string, string> = { cash: 'เงินสด', promptpay: 'พร้อมเพย์', transfer: 'เงินโอน', mixed: 'เงินสด + โอน' };

export default function Receipt({ bill, shop, copy }: { bill: Bill; shop: Settings; copy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<58 | 80>(() => store.get('paper', 58));
  const [busy, run] = useAction();
  const [height, setHeight] = useState(200);
  // @page ไม่รับค่า auto คู่กับความกว้าง จึงวัดความสูงใบเสร็จเป็น มม.
  useLayoutEffect(() => {
    document.fonts.ready.then(() => ref.current && setHeight(Math.ceil((ref.current.offsetHeight * 25.4) / 96) + 6));
  }, [width, bill]);
  const png = async () => { await document.fonts.ready; return toPng(ref.current!, { pixelRatio: 3, backgroundColor: '#fff' }); };
  const save = () => run(async () => {
    const a = Object.assign(document.createElement('a'), { href: await png(), download: `${bill.bill_no}.png` });
    a.click();
  });
  const share = () => run(async () => {
    const file = new File([await (await fetch(await png())).blob()], `${bill.bill_no}.png`, { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) throw new Error('SHARE');
    await navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
  });
  const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
    <div className={`flex justify-between gap-2 ${bold ? 'text-[15px] font-bold' : ''}`}><span>{k}</span><span>{v}</span></div>
  );
  return (
    <div>
      <style>{`@page { size: ${width}mm ${height}mm; margin: 0; }`}</style>
      <div className="no-print mb-3 flex flex-wrap gap-2">
        {([58, 80] as const).map((w) => (
          <button key={w} className={`btn ${width === w ? 'btn-on' : ''}`} onClick={() => { setWidth(w); store.set('paper', w); }}>{w} มม.</button>
        ))}
        <button className="btn btn-main" onClick={() => window.print()}>พิมพ์</button>
        <button className="btn" disabled={busy} onClick={save}>บันทึกรูป</button>
        <button className="btn" disabled={busy} onClick={share}>แชร์</button>
      </div>
      <div className="print-area mx-auto border bg-white" style={{ width: `${width === 58 ? 48 : 72}mm` }}>
        <div ref={ref} className="bg-white p-1 text-[12px] leading-snug break-words text-black">
          <p className="text-center text-base font-bold">{shop.shop_name}</p>
          {shop.address && <p className="text-center">{shop.address}</p>}
          {shop.phone && <p className="text-center">โทร {shop.phone}</p>}
          {shop.tax_id && <p className="text-center">เลขผู้เสียภาษี {shop.tax_id}</p>}
          {(copy || bill.status === 'void') && <p className="text-center font-bold">{bill.status === 'void' ? '*** ยกเลิก ***' : '*** สำเนา ***'}</p>}
          <hr className="my-1 border-dashed border-black" />
          <Row k={`เลขที่ ${bill.bill_no}`} v={bill.table_name} />
          <Row k={dateTime(bill.paid_at)} v={bill.guest_count ? `ลูกค้า ${bill.guest_count} คน` : ''} />
          <hr className="my-1 border-dashed border-black" />
          {bill.items.map((l, i) => (
            <div key={i}>
              <p>{l.name}{l.spice !== null && ` (${spiceText(l.spice)})`}</p>
              {l.options?.length > 0 && <p className="pl-2 text-[11px]">+ {l.options.map((o) => o.name).join(', ')}</p>}
              <Row k={`  ${l.qty} x ${money(l.unit_price)}`} v={money(l.total)} />
            </div>
          ))}
          <hr className="my-1 border-dashed border-black" />
          <Row k="รวม" v={money(bill.subtotal)} />
          {Number(bill.discount) > 0 && <Row k="ส่วนลด" v={`-${money(bill.discount)}`} />}
          {Number(bill.service_charge) > 0 && <Row k="ค่าบริการ" v={money(bill.service_charge)} />}
          {Number(bill.vat) > 0 && <Row k={shop.vat_mode === 'included' ? 'VAT 7% (รวมแล้ว)' : 'VAT 7%'} v={money(bill.vat)} />}
          <Row k="ยอดสุทธิ" v={money(bill.total)} bold />
          <Row k="ชำระโดย" v={PAY[bill.payment_method]} />
          {bill.cash_received !== null && <><Row k="รับเงินสด" v={money(bill.cash_received)} /><Row k="เงินทอน" v={money(bill.change_amount)} /></>}
          {Number(bill.transfer_amount) > 0 && bill.payment_method === 'mixed' && <Row k="โอน" v={money(bill.transfer_amount)} />}
          <hr className="my-1 border-dashed border-black" />
          <p className="text-center">{shop.receipt_footer}</p>
        </div>
      </div>
    </div>
  );
}
