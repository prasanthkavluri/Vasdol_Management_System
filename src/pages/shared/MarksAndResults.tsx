import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, CheckCircle2, ChevronRight, Download, Save, Send, UserRound } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Badge, Button, Card, Drawer, EmptyState, PageHeader, Progress, SearchInput, Select, StatusPill } from '../../components/ui';
import { cn, downloadCSV, fmtDate, inr } from '../../lib/utils';
import { useAuth } from '../../store/auth';
import { useERP } from '../../store/erp';
import type { GenericRecord, Student } from '../../types';

export function gradeFor(percent: number) {
  if (percent >= 90) return 'A+';
  if (percent >= 80) return 'A';
  if (percent >= 70) return 'B+';
  if (percent >= 60) return 'B';
  if (percent >= 50) return 'C';
  if (percent >= 40) return 'D';
  return 'F';
}

const SUBJECT_BASE = ['Data Structures', 'Operating Systems', 'DBMS', 'Computer Networks', 'Compiler Design', 'Soft Skills'];

/** Deterministic subject-level view derived from a student's CGPA. Demo data, not a stored exam result. */
export function subjectScores(student: Student) {
  const offsets = [0.35, -0.25, 0.15, -0.1, 0.25, 0.45];
  return SUBJECT_BASE.map((subject, i) => {
    const score = Math.max(32, Math.min(96, Math.round(student.cgpa * 10 + offsets[i] * 9 + ((i * 7 + student.id.length * 3) % 5) - 2)));
    return { subject, score };
  });
}

const gradeColor = (p: number) => (p >= 80 ? '#356AE6' : p >= 60 ? '#16A36A' : p >= 50 ? '#16A6A1' : '#E05252');

export function GradebookPage({ studentIds, onlyClasses, title, subtitle }: { studentIds?: string[]; onlyClasses?: string[]; title?: string; subtitle?: string }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [selected, setSelected] = useState<Student | null>(null);
  const [childId, setChildId] = useState<string>(studentIds?.[0] ?? '');

  const scopeIds = useMemo(() => {
    if (user.role === 'student') return [user.studentId!];
    if (user.role === 'parent') return childId ? [childId] : studentIds ?? [];
    return null;
  }, [user, childId, studentIds]);

  const marks = (store.generic.marks ?? []).filter((m) => m.tenantId === user.tenantId);
  const assessments = useMemo(() => Array.from(new Set(marks.map((m) => String(m.assessment)))), [marks]);

  const students = useMemo(() => {
    let list = store.students.filter((s) => s.tenantId === user.tenantId);
    if (scopeIds) list = list.filter((s) => scopeIds.includes(s.id));
    else if (onlyClasses?.length) list = list.filter((s) => onlyClasses.includes(s.className));
    else if (user.role === 'teacher' && user.assignedClasses?.length) list = list.filter((s) => user.assignedClasses!.includes(s.className));
    if (classFilter !== 'all') list = list.filter((s) => s.className === classFilter);
    if (search.trim()) list = list.filter((s) => `${s.name} ${s.id} ${s.rollNo}`.toLowerCase().includes(search.toLowerCase()));
    return list;
  }, [store.students, user, scopeIds, onlyClasses, classFilter, search]);

  const rows = students.map((s) => {
    const own = marks.filter((m) => m.studentId === s.id);
    const vals = assessments.map((a) => {
      const rec = own.find((m) => String(m.assessment) === a);
      return rec ? Math.round((Number(rec.marks) / Number(rec.maxMarks)) * 100) : null;
    });
    const present = vals.filter((v): v is number => v !== null);
    const avg = present.length ? Math.round(present.reduce((a, b) => a + b, 0) / present.length) : null;
    return { student: s, vals, avg };
  });

  const withAvg = rows.filter((r) => r.avg !== null);
  const classAvg = withAvg.length ? Math.round(withAvg.reduce((a, b) => a + (b.avg ?? 0), 0) / withAvg.length) : 0;
  const highest = withAvg.length ? Math.max(...withAvg.map((r) => r.avg ?? 0)) : 0;
  const atRisk = withAvg.filter((r) => (r.avg ?? 0) < 60).length;
  const chartData = rows.map((r) => ({ name: r.student.name.split(' ')[0], score: r.avg ?? 0, full: r.avg, student: r.student }));
  const classes = Array.from(new Set(store.students.filter((s) => s.tenantId === user.tenantId).map((s) => s.className)));
  const childList = (studentIds ?? []).map((id) => store.students.find((s) => s.id === id)).filter(Boolean) as Student[];

  const handleBarClick = (data: unknown) => {
    const d = data as { student?: Student };
    if (d?.student) setSelected(d.student);
  };

  return (
    <div>
      <PageHeader
        eyebrow={user.role === 'student' ? 'My academics' : user.role === 'parent' ? 'Child progress' : 'Assessment analytics'}
        title={title ?? (user.role === 'teacher' ? 'Gradebook' : 'Student Performance')}
        subtitle={subtitle ?? 'Internal assessment scores, computed averages and students who need support. Published marks only are shown to students and parents.'}
        actions={
          <>
            {user.role === 'parent' && childList.length > 1 && (
              <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">
                {childList.map((c) => <button key={c.id} onClick={() => setChildId(c.id)} className={cn('rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition', childId === c.id ? 'bg-brand-600 text-white' : 'text-muted hover:text-ink')}>{c.name.split(' ')[0]}</button>)}
              </div>
            )}
            <Button variant="secondary" onClick={() => downloadCSV('gradebook.csv', rows.map((r) => ({ Student: r.student.name, ID: r.student.id, Class: r.student.className, ...Object.fromEntries(assessments.map((a, i) => [a, r.vals[i] !== null ? `${r.vals[i]}%` : '—'])), Average: r.avg !== null ? `${r.avg}%` : '—', Grade: r.avg !== null ? gradeFor(r.avg) : '—' })))} disabled={!rows.length}><Download className="h-4 w-4" />Export</Button>
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: scopeIds ? 'Student average' : 'Class average', value: `${classAvg}%`, hint: scopeIds ? `Based on ${withAvg[0]?.vals.filter((v) => v !== null).length ?? 0} assessments` : `${withAvg.length} students with marks`, tone: classAvg >= 75 ? 'green' : 'amber' },
          { label: 'Highest average', value: `${highest}%`, hint: highest ? `Grade ${gradeFor(highest)}` : 'No marks yet', tone: 'green' },
          { label: 'Needs support', value: String(atRisk), hint: atRisk ? 'Average below 60% — review with mentor' : 'No student below 60%', tone: atRisk ? 'red' : 'green' },
          { label: 'Assessments recorded', value: String(assessments.length), hint: assessments.join(' · ') || 'None yet', tone: 'blue' },
        ].map((s) => (
          <Card key={s.label} className="!p-4">
            <div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{s.label}</div>
            <div className={cn('mt-1.5 font-display text-[27px] font-extrabold', s.tone === 'red' && 'text-rose-600 dark:text-rose-300', s.tone === 'amber' && 'text-amber-600 dark:text-amber-300')}>{s.value}</div>
            <div className="mt-0.5 line-clamp-1 text-[11.5px] text-muted">{s.hint}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_1.85fr]">
        <Card>
          <div className="mb-1 flex items-center justify-between">
            <div><h3 className="font-display text-[15px] font-bold">{scopeIds ? 'Assessment profile' : 'Average by student'}</h3><p className="mt-0.5 text-xs text-muted">Percentage across recorded assessments</p></div>
            <Badge tone="gray">Click a bar for details</Badge>
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={Award} title="No marks to chart" description="Marks will appear after assessments are recorded." className="!py-10" />
          ) : (
            <div className="mt-3 h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 4, left: -22, bottom: 0 }} onClick={(e) => { const idx = Number((e as { activeTooltipIndex?: number })?.activeTooltipIndex); if (!Number.isNaN(idx) && chartData[idx]) handleBarClick(chartData[idx]); }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} interval={0} angle={rows.length > 5 ? -24 : 0} textAnchor={rows.length > 5 ? 'end' : 'middle'} height={rows.length > 5 ? 52 : 30} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12, color: 'rgb(var(--ink))' }} formatter={(value) => [`${value}%`, 'Average']} />
                  <Bar dataKey="score" radius={[7, 7, 3, 3]} maxBarSize={44}>
                    {chartData.map((d) => <Cell key={d.student.id} fill={gradeColor(d.score)} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-brand-600" />80%+</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-brand-400" />60–79%</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-amber-500" />50–59%</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-rose-500" />Below 50%</span>
          </div>
        </Card>

        <Card padded={false} className="overflow-hidden">
          <div className="flex flex-col gap-2.5 border-b border-line p-4 sm:flex-row sm:items-center">
            <h3 className="font-display text-[15px] font-bold">{scopeIds ? 'Marks breakdown' : 'Gradebook'}</h3>
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
              {user.role !== 'student' && user.role !== 'parent' && <SearchInput value={search} onChange={setSearch} placeholder="Search student…" className="sm:max-w-[200px]" />}
              {!scopeIds && <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="w-full sm:w-[130px]"><option value="all">All classes</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}</Select>}
            </div>
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={UserRound} title="No students in scope" description="Change the class filter or search to find students." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Class</th>{assessments.map((a) => <th key={a} className="border-b border-line px-4 py-3">{a.replace('Internal ', '')}</th>)}<th className="border-b border-line px-4 py-3">Average</th><th className="border-b border-line px-4 py-3">Grade</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.student.id} onClick={() => setSelected(r.student)} className="cursor-pointer border-b border-line/70 transition hover:bg-canvas/70 last:border-0">
                      <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={r.student.name} src={r.student.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{r.student.name}</div><div className="font-mono text-[10.5px] text-muted">{r.student.id}</div></div></div></td>
                      <td className="px-4 py-3 text-[12.5px] text-muted">{r.student.className}</td>
                      {r.vals.map((v, i) => <td key={i} className={cn('px-4 py-3 text-[12.5px] font-semibold tabular-nums', v === null ? 'text-muted/50' : v < 60 ? 'text-rose-600 dark:text-rose-300' : 'text-ink')}>{v === null ? '—' : `${v}%`}</td>)}
                      <td className="px-4 py-3 text-[12.5px] font-bold tabular-nums text-ink">{r.avg === null ? '—' : `${r.avg}%`}</td>
                      <td className="px-4 py-3">{r.avg === null ? <span className="text-muted">—</span> : <Badge tone={r.avg >= 80 ? 'green' : r.avg >= 60 ? 'teal' : r.avg >= 50 ? 'amber' : 'red'}>{gradeFor(r.avg)}</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="border-t border-line bg-elevated px-4 py-3 text-[11.5px] text-muted">Averages are computed from recorded assessments. Internal marks are out of 50 and shown here as percentages.</div>
        </Card>
      </div>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.name} description={selected ? `${selected.id} · ${selected.className} · Roll ${selected.rollNo}` : ''} width="max-w-lg">
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-elevated p-4">
              <Avatar name={selected.name} src={selected.photo} size="xl" />
              <div className="min-w-0 flex-1"><div className="font-display text-[17px] font-bold">{selected.name}</div><div className="mt-0.5 text-[12px] text-muted">{selected.department} · Semester {selected.semester}</div><div className="mt-2 flex flex-wrap gap-1.5"><Badge tone={selected.risk === 'High' ? 'red' : selected.risk === 'Medium' ? 'amber' : 'green'}>{selected.risk} risk</Badge><Badge tone="gray">CGPA {selected.cgpa}</Badge><Badge tone={selected.attendance >= 75 ? 'green' : 'red'}>{selected.attendance}% attendance</Badge></div></div>
            </div>
            <div>
              <div className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted">Internal assessments</div>
              <div className="space-y-2">
                {marks.filter((m) => m.studentId === selected.id).map((m) => {
                  const p = Math.round((Number(m.marks) / Number(m.maxMarks)) * 100);
                  return (
                    <div key={m.id} className="rounded-xl border border-line bg-surface p-3">
                      <div className="flex items-center justify-between text-[12.5px]"><span className="font-semibold">{String(m.assessment)}</span><span className="font-bold tabular-nums">{String(m.marks)}/{String(m.maxMarks)} · {p}%</span></div>
                      <Progress value={p} tone={p >= 75 ? 'brand' : p >= 50 ? 'amber' : 'red'} className="mt-2" />
                    </div>
                  );
                })}
                {marks.filter((m) => m.studentId === selected.id).length === 0 && <div className="rounded-xl border border-dashed border-line p-4 text-center text-[12px] text-muted">No internal marks recorded yet.</div>}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between"><div className="text-[12px] font-bold uppercase tracking-wider text-muted">Subject view · demo projection</div><Badge tone="gray">Derived from CGPA</Badge></div>
              <div className="space-y-2.5">
                {subjectScores(selected).map((s) => (
                  <div key={s.subject} className="flex items-center gap-3"><span className="w-36 shrink-0 text-[12px] text-ink/80">{s.subject}</span><Progress value={s.score} tone={s.score >= 75 ? 'brand' : s.score >= 55 ? 'amber' : 'red'} /><span className="w-10 text-right text-[12px] font-bold tabular-nums">{s.score}%</span></div>
                ))}
              </div>
            </div>
            {selected.attendance < 75 && (
              <div className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-[12.5px] leading-relaxed text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-100">
                <span className="font-bold">Attendance shortage.</span> {selected.name.split(' ')[0]} is at {selected.attendance}%, below the 75% exam eligibility threshold. A mentor conversation and parent call are recommended. Final decisions stay with the academic committee.
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ------------------------------- Marks Entry ------------------------------- */
export function MarksEntryPage({ classes }: { classes: string[] }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const { addGeneric, updateGeneric, sendNotification, toast } = store;
  const [className, setClassName] = useState(classes[0] ?? 'Class 1-A');
  const [assessment, setAssessment] = useState('Internal Assessment 1');
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const MAX = 50;

  const students = store.students.filter((s) => s.tenantId === user.tenantId && s.className === className);
  const marks = (store.generic.marks ?? []).filter((m) => m.tenantId === user.tenantId);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const s of students) {
      const found = marks.find((m) => m.studentId === s.id && m.assessment === assessment);
      next[s.id] = found ? String(found.marks) : '';
    }
    setValues(next); setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [className, assessment, user.tenantId]);

  const setMark = (id: string, raw: string) => {
    setValues((v) => ({ ...v, [id]: raw }));
    const n = Number(raw);
    if (raw !== '' && (Number.isNaN(n) || n < 0 || n > MAX)) setErrors((e) => ({ ...e, [id]: `Enter 0–${MAX}` }));
    else setErrors((e) => { const { [id]: _drop, ...rest } = e; return rest; });
  };

  const persist = (publish: boolean) => {
    if (Object.keys(errors).length) { toast('Fix invalid marks first', 'error', 'Marks must be between 0 and 50.'); return; }
    const filled = students.filter((s) => values[s.id] !== '' && values[s.id] !== undefined);
    if (!filled.length) { toast('No marks entered', 'warning', 'Enter at least one student mark before saving.'); return; }
    let created = 0; let updated = 0;
    for (const s of filled) {
      const mark = Number(values[s.id]);
      if (Number.isNaN(mark) || mark < 0 || mark > MAX) continue;
      const existing = marks.find((m) => m.studentId === s.id && m.assessment === assessment);
      const payload = { studentId: s.id, studentName: s.name, className: s.className, assessment, maxMarks: MAX, marks: mark, published: publish, updatedBy: user.name };
      if (existing) { updateGeneric('marks', existing.id, payload); updated += 1; }
      else { addGeneric('marks', payload); created += 1; }
      if (publish) {
        const studentUser = store.users.find((u) => u.studentId === s.id);
        const parent = store.users.find((u) => u.role === 'parent' && u.tenantId === s.tenantId && u.childIds?.includes(s.id));
        if (studentUser) sendNotification({ tenantId: s.tenantId, recipientRole: 'student', recipientUserId: studentUser.id, studentId: s.id, title: `${assessment} marks published`, message: `${s.name} (${s.id}) scored ${mark}/${MAX} in ${assessment} for ${className}. Open Results to see the grade and feedback.`, category: 'exam', severity: 'success', channels: ['inapp', 'email'], link: '/app/student/results', dedupeKey: `marks:${assessment}:${s.id}:${mark}` });
        if (parent) sendNotification({ tenantId: s.tenantId, recipientRole: 'parent', recipientUserId: parent.id, studentId: s.id, title: `${assessment} marks published for ${s.name.split(' ')[0]}`, message: `${s.name} scored ${mark}/${MAX} (${Math.round((mark / MAX) * 100)}%) in ${assessment} · ${className}.`, category: 'exam', severity: 'success', channels: ['inapp', 'push'], link: '/app/parent/results', dedupeKey: `marks-parent:${assessment}:${s.id}:${mark}` });
      }
    }
    toast(publish ? 'Marks published' : 'Draft saved', 'success', `${created} new and ${updated} updated records.${publish ? ' Students and linked parents were notified.' : ''}`);
  };

  const publishedCount = students.filter((s) => marks.find((m) => m.studentId === s.id && m.assessment === assessment)?.published).length;

  return (
    <div>
      <PageHeader
        eyebrow="Faculty · assessment"
        title="Marks Entry"
        subtitle="Enter internal assessment marks, save a draft and publish when ready. Published marks immediately appear in the student and parent portals."
        actions={
          <>
            <Button variant="secondary" onClick={() => persist(false)}><Save className="h-4 w-4" />Save draft</Button>
            <Button onClick={() => persist(true)}><Send className="h-4 w-4" />Publish marks</Button>
          </>
        }
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Class strength</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{students.length}</div><div className="text-[11.5px] text-muted">Students in {className}</div></Card>
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Marks entered</div><div className="mt-1.5 font-display text-[26px] font-extrabold">{students.filter((s) => values[s.id] !== '').length}<span className="text-[15px] font-semibold text-muted"> / {students.length}</span></div><div className="text-[11.5px] text-muted">Maximum marks: {MAX}</div></Card>
        <Card className="!p-4"><div className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Already published</div><div className="mt-1.5 font-display text-[26px] font-extrabold text-brand-600 dark:text-brand-300">{publishedCount}</div><div className="text-[11.5px] text-muted">Visible to students & parents</div></Card>
      </div>

      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end">
          <div><label className="label">Class</label><Select value={className} onChange={(e) => setClassName(e.target.value)} className="w-[150px]">{classes.map((c) => <option key={c} value={c}>{c}</option>)}</Select></div>
          <div><label className="label">Assessment</label><Select value={assessment} onChange={(e) => setAssessment(e.target.value)} className="w-[220px]">{[...Array.from(new Set([...marks.map((m) => String(m.assessment)), 'Internal Assessment 1', 'Internal Assessment 2', 'Quiz 2']))].map((a) => <option key={a} value={a}>{a}</option>)}</Select></div>
          <div className="flex-1" />
          <div className="rounded-xl border border-line bg-elevated px-3.5 py-2 text-[11.5px] text-muted">Marks out of <span className="font-bold text-ink">{MAX}</span> · grade is calculated automatically</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left">
            <thead><tr className="table-head"><th className="border-b border-line px-4 py-3">Student</th><th className="border-b border-line px-4 py-3">Class</th><th className="border-b border-line px-4 py-3">Marks / {MAX}</th><th className="border-b border-line px-4 py-3">Percentage</th><th className="border-b border-line px-4 py-3">Grade</th><th className="border-b border-line px-4 py-3">Status</th></tr></thead>
            <tbody>
              {students.map((s) => {
                const raw = values[s.id] ?? '';
                const n = Number(raw);
                const valid = raw !== '' && !Number.isNaN(n) && n >= 0 && n <= MAX;
                const p = valid ? Math.round((n / MAX) * 100) : 0;
                const existing = marks.find((m) => m.studentId === s.id && m.assessment === assessment);
                return (
                  <tr key={s.id} className="border-b border-line/70 last:border-0">
                    <td className="px-4 py-3"><div className="flex items-center gap-2.5"><Avatar name={s.name} src={s.photo} size="sm" /><div><div className="text-[12.5px] font-semibold text-ink">{s.name}</div><div className="font-mono text-[10.5px] text-muted">{s.id} · {s.rollNo}</div></div></div></td>
                    <td className="px-4 py-3 text-[12.5px] text-muted">{s.className}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <input type="number" min={0} max={MAX} value={raw} onChange={(e) => setMark(s.id, e.target.value)} placeholder="—" className={cn('field !h-9 w-[84px] text-center font-semibold tabular-nums', errors[s.id] && 'border-rose-400 focus:border-rose-400 focus:ring-rose-500/10')} aria-label={`Marks for ${s.name}`} />
                        {errors[s.id] && <span className="text-[10.5px] font-semibold text-rose-600">{errors[s.id]}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[12.5px] font-semibold tabular-nums">{valid ? `${p}%` : '—'}</td>
                    <td className="px-4 py-3">{valid ? <Badge tone={p >= 80 ? 'green' : p >= 60 ? 'teal' : p >= 50 ? 'amber' : 'red'}>{gradeFor(p)}</Badge> : <span className="text-muted">—</span>}</td>
                    <td className="px-4 py-3">{existing ? <StatusPill status={existing.published ? 'Published' : 'Draft'} /> : <span className="text-[11.5px] text-muted">Not recorded</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {students.length === 0 && <EmptyState title="No students in this class" description="Pick another class to enter marks." />}
      </Card>
    </div>
  );
}

/* --------------------------- Student Results page -------------------------- */
export function StudentResultsPage({ studentIds, title, subtitle }: { studentIds: string[]; title?: string; subtitle?: string }) {
  const user = useAuth((s) => s.user)!;
  const store = useERP();
  const [activeId, setActiveId] = useState(studentIds[0]);
  useEffect(() => { if (!studentIds.includes(activeId)) setActiveId(studentIds[0]); }, [studentIds, activeId]);
  const student = store.students.find((s) => s.id === activeId && s.tenantId === user.tenantId);
  if (!student) return <EmptyState title="No student record linked" description="Ask the school office to verify the parent-child link for this account." />;
  const marks = (store.generic.marks ?? []).filter((m) => m.tenantId === user.tenantId && m.studentId === student.id && m.published);
  const examResults = (store.generic.results ?? []).filter((r) => r.tenantId === user.tenantId && r.studentName === student.name);
  const chart = marks.map((m) => ({ name: String(m.assessment).replace('Internal ', ''), score: Math.round((Number(m.marks) / Number(m.maxMarks)) * 100) }));
  const avg = chart.length ? Math.round(chart.reduce((a, b) => a + b.score, 0) / chart.length) : 0;
  const children = studentIds.map((id) => store.students.find((s) => s.id === id)).filter(Boolean) as Student[];

  return (
    <div>
      <PageHeader
        eyebrow={user.role === 'parent' ? 'Child academics' : 'My academics'}
        title={title ?? 'Results'}
        subtitle={subtitle ?? 'Published examination results, internal assessment scores and credit summary.'}
        actions={
          <>
            {children.length > 1 && <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">{children.map((c) => <button key={c.id} onClick={() => setActiveId(c.id)} className={cn('rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition', activeId === c.id ? 'bg-brand-600 text-white' : 'text-muted hover:text-ink')}>{c.name.split(' ')[0]}</button>)}</div>}
            <Button variant="secondary" onClick={() => window.print()}><Download className="h-4 w-4" />Print / save PDF</Button>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5"><Avatar name={student.name} src={student.photo} size="xl" /><div><div className="font-display text-[19px] font-extrabold">{student.name}</div><div className="mt-0.5 text-[12.5px] text-muted">{student.rollNo} · {student.className} · Semester {student.semester}</div><div className="mt-1 font-mono text-[11px] text-muted">{student.admissionNo}</div></div></div>
              <div className="flex gap-5 rounded-2xl border border-line bg-elevated px-4 py-3">
                <div className="text-center"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">CGPA</div><div className="font-display text-[24px] font-extrabold text-brand-700 dark:text-brand-300">{student.cgpa.toFixed(1)}</div></div>
                <div className="w-px bg-line" /><div className="text-center"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Credits</div><div className="font-display text-[24px] font-extrabold">96<span className="text-[13px] text-muted">/160</span></div></div>
                <div className="w-px bg-line" /><div className="text-center"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Backlogs</div><div className={cn('font-display text-[24px] font-extrabold', student.backlogs ? 'text-rose-600 dark:text-rose-300' : 'text-brand-700 dark:text-brand-300')}>{student.backlogs}</div></div>
              </div>
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Examination results</h3><p className="mt-0.5 text-xs text-muted">End-semester and mid-term records</p></div><Badge tone="green">Official record</Badge></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead><tr className="table-head"><th className="border-b border-line px-5 py-3">Examination</th><th className="border-b border-line px-5 py-3">Percentage</th><th className="border-b border-line px-5 py-3">Grade</th><th className="border-b border-line px-5 py-3">Status</th></tr></thead>
                <tbody>
                  {examResults.map((r) => (
                    <tr key={r.id} className="border-b border-line/70 last:border-0">
                      <td className="px-5 py-3.5 text-[13px] font-semibold text-ink">{String(r.exam)}</td>
                      <td className="px-5 py-3.5 text-[13px] font-semibold tabular-nums">{String(r.percentage)}</td>
                      <td className="px-5 py-3.5"><Badge tone={String(r.grade).startsWith('A') ? 'green' : String(r.grade).startsWith('B') ? 'teal' : 'amber'}>{String(r.grade)}</Badge></td>
                      <td className="px-5 py-3.5"><StatusPill status={String(r.status)} /></td>
                    </tr>
                  ))}
                  {examResults.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-[12.5px] text-muted">No examination results are published yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>

          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h3 className="font-display text-[15px] font-bold">Internal assessments</h3><p className="mt-0.5 text-xs text-muted">Marks entered by faculty · out of 50</p></div><Badge tone="gray">{marks.length} published</Badge></div>
            {marks.length === 0 ? <EmptyState icon={Award} title="No internal marks published yet" description="Your faculty will publish internal assessment marks here." /> : (
              <div className="p-5">
                <div className="space-y-3">
                  {marks.map((m) => { const p = Math.round((Number(m.marks) / Number(m.maxMarks)) * 100); return (
                    <div key={m.id} className="flex items-center gap-4"><div className="w-44 shrink-0 text-[12.5px] font-semibold text-ink">{String(m.assessment)}</div><Progress value={p} tone={p >= 75 ? 'brand' : p >= 50 ? 'amber' : 'red'} /><div className="w-24 shrink-0 text-right text-[12.5px] font-bold tabular-nums">{String(m.marks)}/{String(m.maxMarks)} · {p}%</div><Badge tone={p >= 80 ? 'green' : p >= 60 ? 'teal' : p >= 50 ? 'amber' : 'red'}>{gradeFor(p)}</Badge></div>
                  ); })}
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl bg-elevated px-4 py-3 text-[12.5px]"><span className="text-muted">Average across published internal assessments</span><span className="font-bold text-ink">{avg}% · Grade {gradeFor(avg)}</span></div>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <h3 className="font-display text-[15px] font-bold">Internal assessment trend</h3>
            <p className="mt-0.5 text-xs text-muted">Published scores as percentage</p>
            <div className="mt-4 h-[220px]">
              {chart.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--line))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'rgb(var(--muted) / 0.07)' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, fontSize: 12 }} formatter={(v) => [`${v}%`, 'Score']} />
                    <Bar dataKey="score" radius={[7, 7, 3, 3]} maxBarSize={46}>{chart.map((d, i) => <Cell key={i} fill={gradeColor(d.score)} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="flex h-full items-center justify-center text-[12.5px] text-muted">No published marks yet</div>}
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between"><div><h3 className="font-display text-[15px] font-bold">Subject performance</h3><p className="mt-0.5 text-xs text-muted">Projection from CGPA · demo data</p></div><Badge tone="gray">Advisory</Badge></div>
            <div className="space-y-3.5">
              {subjectScores(student).map((s) => (
                <div key={s.subject}><div className="mb-1.5 flex items-center justify-between text-[12.5px]"><span className="text-ink/80">{s.subject}</span><span className="font-bold tabular-nums">{s.score}%</span></div><Progress value={s.score} tone={s.score >= 75 ? 'brand' : s.score >= 55 ? 'amber' : 'red'} /></div>
              ))}
            </div>
          </Card>

          <Card className="border-brand-200/70 bg-brand-50/50 dark:border-brand-500/20 dark:bg-brand-500/[0.06]">
            <div className="flex items-start gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white"><CheckCircle2 className="h-4 w-4" /></div><div><div className="text-[13.5px] font-bold">Next step</div><p className="mt-1 text-[12.5px] leading-relaxed text-muted">{student.cgpa >= 8 ? 'Strong standing. Focus on placement preparation and one deep project this semester.' : 'Book a mentor review to build a weekly study plan around the two weakest subjects.'} AI recommendations are advisory; your mentor makes the final call.</p></div></div>
          </Card>
        </div>
      </div>
    </div>
  );
}
