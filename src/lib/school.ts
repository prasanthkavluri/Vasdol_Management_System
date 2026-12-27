/** School structure helpers: classes run from Pre-KG to Class 10, and each class has sections. */

export const SCHOOL_CLASS_NAMES = [
  'Pre-KG', 'LKG', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
];

export const DEFAULT_CLASS_SECTIONS = ['A', 'B'];

export const STAGE_OPTIONS = ['Pre-Primary', 'Primary', 'Middle', 'High School', 'Administration'];

/** Combined label used on student, teacher and exam records, e.g. "Class 5-A". */
export function classLabel(className: string, section: string) {
  return `${className}-${section}`;
}

export function splitClassLabel(label: string): { className: string; section: string } {
  const text = String(label ?? '').trim();
  const idx = text.lastIndexOf('-');
  if (idx <= 0) return { className: text, section: '' };
  return { className: text.slice(0, idx).trim(), section: text.slice(idx + 1).trim() };
}

/** All class + section options with the default sections (A and B). */
export function classSectionOptions(): string[] {
  return SCHOOL_CLASS_NAMES.flatMap((className) => DEFAULT_CLASS_SECTIONS.map((section) => classLabel(className, section)));
}

/** Dynamic class + section options for a tenant (includes admin-added sections like Class 5-C). */
export function tenantClassOptions(classRecords: { tenantId?: string; className?: unknown; section?: unknown }[], tenantId: string): string[] {
  const labels = Array.from(
    new Set(
      classRecords
        .filter((r) => r.tenantId === tenantId && r.className && r.section)
        .map((r) => classLabel(String(r.className), String(r.section))),
    ),
  );
  if (!labels.length) return classSectionOptions();
  const order = new Map<string, number>();
  SCHOOL_CLASS_NAMES.forEach((name, idx) => order.set(name, idx));
  return labels.sort((a, b) => {
    const pa = splitClassLabel(a);
    const pb = splitClassLabel(b);
    const ia = order.get(pa.className) ?? 999;
    const ib = order.get(pb.className) ?? 999;
    if (ia !== ib) return ia - ib;
    return pa.section.localeCompare(pb.section);
  });
}

/** Matches a department value against an HOD's department code or full department name. */
export function matchesDepartment(value: string | undefined, deptCode: string, deptName?: string): boolean {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return false;
  if (v === deptCode.trim().toLowerCase()) return true;
  if (deptName && v === deptName.trim().toLowerCase()) return true;
  return false;
}

/** School stage for a class: Pre-Primary (Pre-KG to UKG), Primary (1-5), Middle (6-8), High School (9-10). */
export function classStage(label: string): string {
  const { className } = splitClassLabel(label);
  if (['Pre-KG', 'LKG', 'UKG'].includes(className)) return 'Pre-Primary';
  const match = /^Class\s+(\d+)/i.exec(className);
  if (match) {
    const n = Number(match[1]);
    if (n <= 5) return 'Primary';
    if (n <= 8) return 'Middle';
    return 'High School';
  }
  return 'Primary';
}
