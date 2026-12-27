import { QRCodeSVG } from 'qrcode.react';
import type { Student } from '../types';
import { Avatar } from './Avatar';
import { LogoMark } from './Logo';
import { cn } from '../lib/utils';

export function idCardPayload(schoolCode: string, student: Pick<Student, 'id' | 'qrToken'>) {
  return `EDUSPHERE:${schoolCode}:${student.id}:${student.qrToken}`;
}

export function Barcode({ value, className }: { value: string; className?: string }) {
  const bars = Array.from({ length: 46 }).map((_, i) => {
    const code = value.charCodeAt(i % value.length) + i * 7;
    return 1 + (code % 3);
  });
  return (
    <div className={cn('flex h-7 items-end gap-[1.5px]', className)} aria-hidden="true">
      {bars.map((w, i) => <span key={i} className="h-full bg-white" style={{ width: `${w * 0.7}px`, opacity: i % 5 === 0 ? 0.55 : 1 }} />)}
    </div>
  );
}

export function StudentIDCard({ student, schoolName, schoolCode, className }: { student: Student; schoolName: string; schoolCode: string; className?: string }) {
  const payload = idCardPayload(schoolCode, student);
  return (
    <div className={cn('print-area relative w-full max-w-[390px] overflow-hidden rounded-[26px] border border-white/10 bg-[#142B4A] text-white shadow-pop', className)}>
      <div className="dot-grid absolute inset-0 opacity-70" />
      <div className="absolute -right-14 -top-16 h-48 w-48 rounded-full bg-brand-500/20 blur-2xl" />
      <div className="absolute -bottom-20 -left-16 h-48 w-48 rounded-full bg-amber-500/10 blur-2xl" />
      <div className="relative p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <LogoMark className="h-9 w-9" />
            <div>
              <div className="font-display text-[13px] font-extrabold leading-tight">{schoolName}</div>
              <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45">Student identity card · {schoolCode}</div>
            </div>
          </div>
          <span className="rounded-full border border-brand-300/30 bg-brand-400/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-brand-200">Verified</span>
        </div>

        <div className="mt-5 flex gap-4">
          <div className="shrink-0">
            <div className="rounded-2xl border border-white/15 bg-white/5 p-1">
              <Avatar name={student.name} src={student.photo} size="2xl" className="!rounded-xl" />
            </div>
            <div className="mt-2 text-center text-[9.5px] font-semibold uppercase tracking-[0.16em] text-white/40">Photo on record</div>
          </div>
          <div className="min-w-0 flex-1 pt-1">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-300">Student</div>
            <div className="mt-0.5 font-display text-[23px] font-extrabold leading-tight tracking-tight">{student.name}</div>
            <div className="mt-1 font-mono text-[12.5px] font-semibold text-amber-300">{student.id}</div>
            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
              <div><div className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/40">Class & section</div><div className="mt-0.5 font-semibold">{student.className}</div></div>
              <div><div className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/40">Department</div><div className="mt-0.5 font-semibold">{student.department}</div></div>
              <div><div className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/40">Blood group</div><div className="mt-0.5 font-semibold">{student.bloodGroup}</div></div>
              <div><div className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-white/40">Valid thru</div><div className="mt-0.5 font-semibold">May 2027</div></div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.055] p-3">
          <div className="min-w-0">
            <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">Scan at bus boarding & drop-off</div>
            <div className="mt-2 truncate font-mono text-[10px] text-white/65">{student.admissionNo}</div>
            <div className="mt-1.5"><Barcode value={student.id + student.qrToken} /></div>
            <div className="mt-1.5 font-mono text-[9px] tracking-[0.28em] text-white/45">{student.id}</div>
          </div>
          <div className="shrink-0 rounded-xl bg-white p-2 shadow-lg">
            <QRCodeSVG value={payload} size={88} bgColor="#ffffff" fgColor="#142B4A" level="M" />
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between text-[9px] text-white/35">
          <span>If found, return to the school transport office.</span>
          <span className="font-semibold text-white/55">edusphere.io</span>
        </div>
      </div>
      <div className="h-1.5 w-full bg-gradient-to-r from-brand-500 via-amber-500 to-brand-300" />
    </div>
  );
}
