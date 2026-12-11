import { useEffect, useRef, useState, type FormEvent } from 'react';

interface Options {
  title: string; message?: string; okText?: string; danger?: boolean;
  /** ใส่เมื่อต้องการช่องกรอก */
  input?: { placeholder?: string; value?: string; password?: boolean; minLength?: number; mustEqual?: string; choices?: string[] };
}
type Request = Options & { done: (v: string | null) => void };
let open: (r: Request) => void = () => {};

/** popup ยืนยัน — คืน true เมื่อกดตกลง */
export const confirmDialog = (o: Options) => new Promise<boolean>((ok) => open({ ...o, done: (v) => ok(v !== null) }));
/** popup กรอกข้อความ — คืน null เมื่อยกเลิก */
export const promptDialog = (o: Options) => new Promise<string | null>((done) => open({ ...o, input: o.input ?? {}, done }));

export function DialogHost() {
  const [req, set] = useState<Request | null>(null);
  useEffect(() => { open = (r) => set((old) => { old?.done(null); return r; }); }, []);
  return req && <Box key={req.title + req.message} req={req} close={(v) => { set(null); req.done(v); }} />;
}

function Box({ req, close }: { req: Request; close: (v: string | null) => void }) {
  const { title, message, danger, input, okText = 'ตกลง' } = req;
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(input?.value ?? '');
  const [show, setShow] = useState(false);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  const text = input?.password ? value : value.trim();
  const valid = !input || (input.mustEqual ? text === input.mustEqual : text.length >= (input.minLength ?? 1));
  const submit = (e: FormEvent) => { e.preventDefault(); if (valid) close(input ? text : ''); };

  return (
    <dialog ref={ref} aria-labelledby="dialog-title" className="dialog m-auto w-[min(92vw,26rem)] rounded-3xl bg-white p-0 text-stone-900 shadow-2xl"
      onCancel={(e) => { e.preventDefault(); close(null); }}
      onKeyDown={(e) => e.stopPropagation()} /* กัน Esc ปิดหน้าต่างด้านหลังไปด้วย */
      onClick={(e) => e.target === e.currentTarget && close(null)}>
      <form onSubmit={submit} className="space-y-4 p-6 text-center">
        <div aria-hidden className={`mx-auto grid size-16 place-items-center rounded-full ${danger ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-chili'}`}>
          <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={danger ? 'M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z'
              : input?.password ? 'M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z' : input ? 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z' : 'M5 13l4 4L19 7'} />
          </svg>
        </div>
        <div>
          <h2 id="dialog-title" className="text-xl font-bold">{title}</h2>
          {message && <p className="mt-1 text-stone-500">{message}</p>}
        </div>
        {input?.choices && (
          <div className="flex flex-wrap justify-center gap-2">
            {input.choices.map((c) => <button key={c} type="button" className={`btn !rounded-full text-sm ${value === c ? 'btn-on' : ''}`} onClick={() => setValue(c)}>{c}</button>)}
          </div>
        )}
        {input && (
          <div className="flex gap-2">
            <input className="input text-center" autoFocus aria-label={title} placeholder={input.placeholder} value={value}
              type={input.password && !show ? 'password' : 'text'} autoComplete={input.password ? 'new-password' : 'off'}
              autoCapitalize="none" maxLength={input.password ? 72 : 100} onChange={(e) => setValue(e.target.value)} />
            {input.password && <button type="button" className="btn shrink-0" onClick={() => setShow(!show)}>{show ? 'ซ่อน' : 'ดู'}</button>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn min-h-12" onClick={() => close(null)} autoFocus={!input && danger}>ยกเลิก</button>
          <button className={`btn min-h-12 ${danger ? '!border-red-700 !bg-red-700 text-white' : 'btn-main'}`} disabled={!valid} autoFocus={!input && !danger}>{okText}</button>
        </div>
      </form>
    </dialog>
  );
}
