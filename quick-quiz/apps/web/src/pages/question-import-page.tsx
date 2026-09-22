import { useState, type ChangeEvent, type SelectHTMLAttributes } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Button, CheckCircle, EmptyState, ErrorState, FieldLabel, FileText, InfoBanner, LoadingState, PageHeader, StatusBadge, Surface, Textarea } from '@tapizlabs/ui';
import { listSubjects } from '../features/subject-management/api/subject-api.js';
import { confirmQuestionImport, previewQuestionImport, type QuestionImportPreview } from '../features/question-bank/api/question-import-api.js';

const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`input-field ${props.className ?? ''}`} />;
const typeLabel = (value: string) => ({ SINGLE_CHOICE: 'Jedan tačan odgovor', MULTIPLE_CHOICE: 'Višestruki izbor', SHORT_TEXT: 'Kratak tekst', LONG_TEXT: 'Duži tekst' }[value] ?? value);
const example = JSON.stringify({ questions: [
  {
    type: 'SINGLE_CHOICE',
    prompt: 'Koji princip ograničava korisniku prava samo na ona koja su mu potrebna za rad?',
    topic: 'Kontrola pristupa',
    difficulty: 1,
    points: 2,
    options: [
      { id: 'a', text: 'Princip najmanjih privilegija', correct: true },
      { id: 'b', text: 'Princip otvorenog pristupa' },
      { id: 'c', text: 'Princip potpunog poverenja' },
    ],
  },
  {
    type: 'SHORT_TEXT',
    prompt: 'Objasnite razliku između autentikacije i autorizacije.',
    topic: 'Identitet i pristup',
    difficulty: 2,
    points: 4,
    rubric: { criteria: [
      { id: 'authn', label: 'Autentikacija', points: 2, guidance: 'Student navodi da autentikacija potvrđuje identitet.' },
      { id: 'authz', label: 'Autorizacija', points: 2, guidance: 'Student navodi da autorizacija određuje dozvoljene akcije i resurse.' },
    ] },
  },
]}, null, 2);

export function QuestionImportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const subjects = useQuery({ queryKey: ['subjects', 'question-import'], queryFn: () => listSubjects('', 'active') });
  const [subjectId, setSubjectId] = useState('');
  const [content, setContent] = useState(example);
  const [publish, setPublish] = useState(true);
  const [preview, setPreview] = useState<QuestionImportPreview>();
  const [message, setMessage] = useState('');
  const previewMutation = useMutation({
    mutationFn: () => previewQuestionImport(subjectId, content),
    onSuccess: (value) => { setPreview(value); setMessage(''); },
    onError: (error) => { setPreview(undefined); setMessage(error instanceof Error ? error.message : 'JSON nije moguće obraditi.'); },
  });
  const importMutation = useMutation({
    mutationFn: () => confirmQuestionImport(subjectId, content, publish),
    onSuccess: (value) => {
      setMessage(`Uvezeno je ${value.imported} pitanja${publish ? `, a ${value.published} je odmah objavljeno` : ''}.`);
      void queryClient.invalidateQueries({ queryKey: ['questions'] });
      setPreview(undefined);
    },
    onError: (error) => setMessage(error instanceof Error ? error.message : 'Uvoz pitanja nije uspeo.'),
  });
  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setContent(await file.text());
    setPreview(undefined);
    setMessage('');
  };
  const ready = Boolean(subjectId && content.trim());
  return <section className="cms-page">
    <Button variant="link" icon={<ArrowLeft size={16} />} onClick={() => void navigate({ to: '/admin/questions' })}>Baza pitanja</Button>
    <PageHeader title="Uvoz pitanja iz JSON-a" subtitle="Brz unos većeg broja pitanja" description="Izaberite predmet, nalepite JSON koji ste pripremili ili učitajte .json datoteku. Sistem prvo prikazuje proveru bez upisa u bazu." icon={<FileText size={22} />} />
    <div className="question-import-layout">
      <div className="question-import-main">
        <Surface padding="lg" radius="xl" className="form-section">
          <div><p className="eyebrow">1 · IZVOR</p><h2>Predmet i JSON sadržaj</h2></div>
          {subjects.isLoading ? <LoadingState size="compact" message="Učitavanje predmeta…" /> : subjects.isError ? <ErrorState error={subjects.error instanceof Error ? subjects.error : new Error('Predmeti nisu učitani.')} /> : <div><FieldLabel htmlFor="question-import-subject">Predmet</FieldLabel><Select id="question-import-subject" value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setPreview(undefined); }}><option value="">Izaberite predmet…</option>{subjects.data?.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>)}</Select></div>}
          <div className="question-import-file"><FieldLabel htmlFor="question-import-file">JSON datoteka</FieldLabel><input id="question-import-file" type="file" accept="application/json,.json" onChange={(event) => void readFile(event)} /></div>
          <div><FieldLabel htmlFor="question-import-json">JSON sadržaj</FieldLabel><Textarea id="question-import-json" rows={18} value={content} onChange={(event) => { setContent(event.target.value); setPreview(undefined); }} spellCheck={false} /></div>
          <label className="question-import-check"><input type="checkbox" checked={publish} onChange={(event) => setPublish(event.target.checked)} /><span><strong>Objavi validna pitanja odmah</strong><small>Ako isključite ovu opciju, pitanja će ostati kao radne verzije.</small></span></label>
          {message ? <InfoBanner title="Informacija" description={message} /> : null}
          <div className="form-actions"><Button variant="secondary" onClick={() => { setContent(example); setPreview(undefined); }}>Vrati primer</Button><Button disabled={!ready} loading={previewMutation.isPending} onClick={() => previewMutation.mutate()}>Proveri JSON</Button></div>
        </Surface>
      </div>
      <aside className="question-import-side">
        <Surface padding="lg" radius="xl" className="form-section">
          <div><p className="eyebrow">2 · PROVERA</p><h2>Rezultat provere</h2></div>
          {!preview ? <EmptyState title="JSON još nije proveren" description="Kliknite „Proveri JSON“. Ništa se ne upisuje dok ne potvrdite uvoz." /> : <><div className="import-summary"><span><strong>{preview.summary.total}</strong><small>ukupno</small></span><span><strong>{preview.summary.ready}</strong><small>spremno</small></span><span><strong>{preview.summary.invalid}</strong><small>neispravno</small></span></div><div className="import-preview-list">{preview.rows.map((row) => <div className="import-preview-row" key={row.row}><div className="import-preview-row-head"><span>#{row.row} · {typeLabel(row.preview.type)}</span><StatusBadge label={row.status === 'READY' ? 'Spremno' : 'Neispravno'} variant={row.status === 'READY' ? 'success' : 'warning'} /></div><strong>{row.preview.prompt || 'Pitanje bez teksta'}</strong><small>{row.preview.topic || 'Bez oblasti'} · težina {row.preview.difficulty || '—'} · {row.preview.points || '—'} poena</small>{row.messages.length ? <ul>{row.messages.map((item) => <li key={item}>{item}</li>)}</ul> : null}</div>)}</div><Button icon={<CheckCircle size={16} />} disabled={preview.summary.invalid > 0 || importMutation.isPending} loading={importMutation.isPending} onClick={() => importMutation.mutate()}>Potvrdi uvoz {preview.summary.ready} pitanja</Button></>}
        </Surface>
      </aside>
    </div>
  </section>;
}
