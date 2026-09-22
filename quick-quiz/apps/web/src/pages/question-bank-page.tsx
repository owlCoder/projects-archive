import { useEffect, useMemo, useState, type SelectHTMLAttributes } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BaseModal, Button, Clipboard, EmptyState, ErrorState, FieldLabel, FormError, History, Input, LoadingState, PageHeader, Plus, Save, StatusBadge, Surface, Textarea, Trash } from '@tapizlabs/ui';
import { listSubjects } from '../features/subject-management/api/subject-api.js';
import { archiveQuestion, createQuestion, getQuestion, listQuestions, publishQuestion, saveQuestion, type QuestionDraft, type QuestionOption, type QuestionRubric, type QuestionType } from '../features/question-bank/api/question-api.js';

const errorText = (error: unknown) => error instanceof Error ? error.message : 'Zahtev nije moguće završiti.';
const option = (text = ''): QuestionOption => ({ id: crypto.randomUUID(), text });
const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`input-field ${props.className ?? ''}`} />;
const typeLabel = (type: string) => ({ SINGLE_CHOICE: 'Jedan tačan odgovor', MULTIPLE_CHOICE: 'Višestruki izbor', SHORT_TEXT: 'Kratak tekst', LONG_TEXT: 'Duži tekst' }[type] ?? type);
const statusLabel = (status: string) => ({ PUBLISHED: 'Objavljeno', DRAFT: 'Radna verzija', ARCHIVED: 'Arhivirano' }[status] ?? status);
const statusVariant = (status: string) => status === 'PUBLISHED' ? 'success' as const : status === 'DRAFT' ? 'pending' as const : 'inactive' as const;

export function QuestionBankPage({ questionId, onOpen }: { questionId?: string; onOpen: (id: string) => void }) {
  if (questionId) return <QuestionEditor questionId={questionId} onBack={() => onOpen('')} onCreated={onOpen} />;
  return <QuestionList onOpen={onOpen} />;
}

function QuestionList({ onOpen }: { onOpen: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const [subjectId, setPredmetId] = useState('');
  const [topic, setTopic] = useState('');
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [status, setStatus] = useState('PUBLISHED');
  const subjects = useQuery({ queryKey: ['subjects', 'question-filter'], queryFn: () => listSubjects('', '') });
  const params = useMemo(() => ({ ...(search ? { search } : {}), ...(subjectId ? { subjectId } : {}), ...(topic ? { topic } : {}), ...(type ? { type } : {}), ...(difficulty ? { difficulty } : {}), ...(status ? { status } : {}) }), [search, subjectId, topic, type, difficulty, status]);
  const questions = useQuery({ queryKey: ['questions', params], queryFn: () => listQuestions(params) });

  return (
    <section className="cms-page">
      <PageHeader title="Baza pitanja" subtitle="Verzionisanje pitanja" description="Objavljene verzije ostaju nepromenjene. Pripremite novu radnu verziju bez izmene pitanja koja su već korišćena na testovima." icon={<Clipboard size={22} />} actions={<Button icon={<Plus size={16} />} onClick={() => onOpen('new')}>Novo pitanje</Button>} />
      <Surface padding="sm" radius="xl" className="filter-grid">
        <Input aria-label="Pretraga pitanja" placeholder="Pretražite tekst pitanja ili oblast" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select aria-label="Predmet" value={subjectId} onChange={(event) => setPredmetId(event.target.value)}><option value="">Svi predmeti</option>{subjects.data?.map((subject) => <option key={subject.id} value={subject.id}>{subject.code}</option>)}</Select>
        <Input aria-label="Oblast" placeholder="Oblast" value={topic} onChange={(event) => setTopic(event.target.value)} />
        <Select aria-label="Tip pitanja" value={type} onChange={(event) => setType(event.target.value)}><option value="">Svi tipovi</option><option value="SINGLE_CHOICE">Jedan tačan odgovor</option><option value="MULTIPLE_CHOICE">Višestruki izbor</option><option value="SHORT_TEXT">Kratak tekst</option><option value="LONG_TEXT">Duži tekst</option></Select>
        <Select aria-label="Težina" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="">Sve težine</option><option value="1">1 · Osnovno</option><option value="2">2 · Srednje</option><option value="3">3 · Napredno</option></Select>
        <Select aria-label="Status pitanja" value={status} onChange={(event) => setStatus(event.target.value)}><option value="PUBLISHED">Objavljeno</option><option value="DRAFT">Radna verzija</option><option value="ARCHIVED">Arhivirano</option><option value="">Svi statusi</option></Select>
      </Surface>
      {questions.isLoading ? <LoadingState message="Učitavanje baze pitanja…" /> : questions.isError ? <ErrorState error={questions.error instanceof Error ? questions.error : new Error('Učitavanje pitanja nije uspelo.')} /> : questions.data?.length === 0 ? <EmptyState title="Nema pitanja za izabrane filtere" description="Promenite filtere ili dodajte novo pitanje." action={<Button icon={<Plus size={16} />} onClick={() => onOpen('new')}>Novo pitanje</Button>} /> : (
        <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Pitanje</th><th>Predmet</th><th>Tip</th><th>Oblast</th><th>Težina</th><th>Poeni</th><th>Status</th></tr></thead><tbody>{questions.data?.map((question) => { const revision = question.revisions[0]!; return <tr key={question.id} className="clickable-row" onClick={() => onOpen(question.id)}><td><div className="primary-cell"><strong>{revision.prompt.slice(0, 100)}{revision.prompt.length > 100 ? '…' : ''}</strong>{question.hasDraftRevision && question.status === 'PUBLISHED' ? <small>Nova radna verzija nije još objavljena</small> : null}</div></td><td>{question.subject.code}</td><td>{typeLabel(revision.type)}</td><td>{revision.topic}</td><td>{revision.difficulty}</td><td>{String(revision.defaultPoints)}</td><td><StatusBadge label={statusLabel(question.status)} variant={statusVariant(question.status)} /></td></tr>; })}</tbody></table></div></Surface>
      )}
    </section>
  );
}

function QuestionEditor({ questionId, onBack, onCreated }: { questionId: string; onBack: () => void; onCreated: (id: string) => void }) {
  const isNew = questionId === 'new';
  const queryClient = useQueryClient();
  const subjects = useQuery({ queryKey: ['subjects', 'active'], queryFn: () => listSubjects('', 'active') });
  const existing = useQuery({ queryKey: ['question', questionId], queryFn: () => getQuestion(questionId), enabled: !isNew });
  const [subjectId, setPredmetId] = useState('');
  const [type, setType] = useState<QuestionType>('SINGLE_CHOICE');
  const [prompt, setPrompt] = useState('');
  const [helperText, setHelperText] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState(2);
  const [points, setPoeni] = useState(1);
  const [options, setOptions] = useState<QuestionOption[]>([option(), option()]);
  const [correct, setCorrect] = useState<string[]>([]);
  const [rubricLabel, setRubricLabel] = useState('Tačnost i obrazloženje');
  const [rubricGuidance, setRubricGuidance] = useState('Dodelite pune poene za tačan odgovor koji jasno objašnjava relevantan bezbednosni princip.');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const base = existing.data?.revisions[0];

  useEffect(() => {
    if (!base || !existing.data) return;
    setPredmetId(existing.data.subjectId);
    setType(base.type);
    setPrompt(base.prompt);
    setHelperText(base.helperText ?? '');
    setTopic(base.topic);
    setDifficulty(base.difficulty);
    setPoeni(Number(base.defaultPoints));
    setOptions(base.optionsJson?.length ? base.optionsJson : [option(), option()]);
    setCorrect(base.gradingKeyJson?.correctOptionIds ?? []);
    const rubric = base.rubricJson;
    const criterion = rubric?.criteria?.[0];
    setRubricLabel(criterion?.label ?? 'Tačnost i obrazloženje');
    setRubricGuidance(criterion?.guidance ?? 'Dodelite pune poene za tačan odgovor koji jasno objašnjava relevantan bezbednosni princip.');
    setDirty(false);
  }, [base, existing.data]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);

  const isText = type === 'SHORT_TEXT' || type === 'LONG_TEXT';
  const rubric: QuestionRubric | undefined = isText ? { criteria: [{ id: 'core', label: rubricLabel, points, guidance: rubricGuidance }] } : undefined;
  const input: QuestionDraft = { subjectId, type, prompt, ...(helperText.trim() ? { helperText } : {}), topic, difficulty, points, ...(isText ? { rubric } : { options, correctOptionIds: correct }) };
  const save = useMutation({
    mutationFn: () => isNew ? createQuestion(input) : saveQuestion(questionId, input),
    onSuccess: (data) => { setDirty(false); setError(''); void queryClient.invalidateQueries({ queryKey: ['questions'] }); if (isNew && data && typeof data === 'object' && 'id' in data) onCreated(String(data.id)); else void existing.refetch(); },
    onError: (reason) => setError(errorText(reason)),
  });
  const publish = useMutation({ mutationFn: () => publishQuestion(questionId), onSuccess: () => { setDirty(false); setError(''); void queryClient.invalidateQueries({ queryKey: ['questions'] }); void existing.refetch(); }, onError: (reason) => setError(errorText(reason)) });
  const archive = useMutation({ mutationFn: () => archiveQuestion(questionId), onSuccess: () => { setArchiveOpen(false); void queryClient.invalidateQueries({ queryKey: ['questions'] }); onBack(); }, onError: (reason) => setError(errorText(reason)) });
  const mark = () => setDirty(true);

  if (!isNew && existing.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje pitanja…" /></section>;
  if (!isNew && (existing.isError || !existing.data)) return <section className="cms-page"><ErrorState error={new Error('Pitanje nije moguće učitati.')} /></section>;

  return (
    <section className="cms-page">
      <Button variant="link" icon={<ArrowLeft size={16} />} onClick={onBack}>Baza pitanja</Button>
      <PageHeader title={isNew ? 'Novo pitanje' : 'Uređivanje pitanja'} subtitle={isNew ? 'Radna revizija 1' : `Revizija ${base?.revisionNumber ?? 1}`} description={existing.data?.status === 'PUBLISHED' && existing.data.hasDraftRevision ? 'Objavljena revizija ostaje aktivna dok uređujete novu radnu verziju.' : 'Na jednom mestu uređujete sadržaj pitanja, način ocenjivanja i prikaz studentu.'} icon={<Clipboard size={22} />} meta={!isNew ? <div className="header-meta"><StatusBadge label={statusLabel(existing.data?.status ?? 'DRAFT')} variant={statusVariant(existing.data?.status ?? 'DRAFT')} />{dirty ? <StatusBadge label="Nesačuvane izmene" variant="warning" /> : null}</div> : <StatusBadge label="Radna verzija" variant="pending" />} actions={<><Button variant="secondary" icon={<Save size={16} />} loading={save.isPending} onClick={() => save.mutate()}>Sačuvaj radnu verziju</Button>{!isNew && existing.data?.status !== 'ARCHIVED' ? <Button loading={publish.isPending} onClick={() => publish.mutate()}>Objavi</Button> : null}{!isNew && existing.data?.status !== 'ARCHIVED' ? <Button variant="ghost" icon={<Trash size={16} />} onClick={() => setArchiveOpen(true)}>Arhiviraj</Button> : null}</>} />
      <div className="question-workspace">
        <Surface padding="lg" radius="xl" className="question-form">
          <div className="form-section"><div><p className="eyebrow">PITANJE</p><h2>Sadržaj</h2></div><div><FieldLabel htmlFor="question-subject">Predmet</FieldLabel><Select id="question-subject" value={subjectId} disabled={!isNew} onChange={(event) => { setPredmetId(event.target.value); mark(); }}><option value="">Izaberite predmet…</option>{subjects.data?.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>)}</Select></div><div><FieldLabel htmlFor="question-type">Tip pitanja</FieldLabel><Select id="question-type" value={type} onChange={(event) => { setType(event.target.value as QuestionType); mark(); }}><option value="SINGLE_CHOICE">Jedan tačan odgovor</option><option value="MULTIPLE_CHOICE">Višestruki izbor</option><option value="SHORT_TEXT">Kratak tekst</option><option value="LONG_TEXT">Duži tekst</option></Select></div><div><FieldLabel htmlFor="question-prompt">Tekst pitanja</FieldLabel><Textarea id="question-prompt" rows={6} value={prompt} onChange={(event) => { setPrompt(event.target.value); mark(); }} placeholder="Napišite jasno i jednoznačno pitanje." /></div><div><FieldLabel htmlFor="question-helper">Dodatno objašnjenje <span className="optional">opciono</span></FieldLabel><Input id="question-helper" value={helperText} onChange={(event) => { setHelperText(event.target.value); mark(); }} placeholder="Kratko pojašnjenje koje se prikazuje studentu" /></div><div className="three-col"><div><FieldLabel htmlFor="question-topic">Oblast</FieldLabel><Input id="question-topic" value={topic} onChange={(event) => { setTopic(event.target.value); mark(); }} /></div><div><FieldLabel htmlFor="question-difficulty">Težina</FieldLabel><Select id="question-difficulty" value={difficulty} onChange={(event) => { setDifficulty(Number(event.target.value)); mark(); }}><option value="1">1 · Osnovno</option><option value="2">2 · Srednje</option><option value="3">3 · Napredno</option></Select></div><div><FieldLabel htmlFor="question-points">Podrazumevani poeni</FieldLabel><Input id="question-points" type="number" min="0.5" step="0.5" value={points} onChange={(event) => { setPoeni(Number(event.target.value)); mark(); }} /></div></div></div>
          {isText ? <div className="form-section"><div><p className="eyebrow">OCENJIVANJE</p><h2>Kriterijum ocenjivanja</h2><p className="muted">Tekstualni odgovori zahtevaju ručno ocenjivanje. Kriterijum se ne prikazuje studentima.</p></div><div><FieldLabel htmlFor="rubric-label">Kriterijum</FieldLabel><Input id="rubric-label" value={rubricLabel} onChange={(event) => { setRubricLabel(event.target.value); mark(); }} /></div><div><FieldLabel htmlFor="rubric-guidance">Smernice</FieldLabel><Textarea id="rubric-guidance" rows={5} value={rubricGuidance} onChange={(event) => { setRubricGuidance(event.target.value); mark(); }} /></div></div> : <div className="form-section"><div><p className="eyebrow">ODGOVORI</p><h2>Opcije i ključ ocenjivanja</h2><p className="muted">Identifikatori opcija ostaju stabilni pri promeni redosleda; studenti nikada ne dobijaju ključ ocenjivanja.</p></div><div className="option-editor">{options.map((item, index) => <div className="option-row" key={item.id}><span className="option-index">{String.fromCharCode(65 + index)}</span><Input aria-label={`Opcija ${index + 1}`} value={item.text} onChange={(event) => { setOptions(options.map((current) => current.id === item.id ? { ...current, text: event.target.value } : current)); mark(); }} /><label className="correct-control"><input type={type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'} name="correct-answer" checked={correct.includes(item.id)} onChange={(event) => { setCorrect(event.target.checked ? (type === 'SINGLE_CHOICE' ? [item.id] : [...correct, item.id]) : correct.filter((id) => id !== item.id)); mark(); }} /> Tačan odgovor</label><Button variant="ghost" size="xs" icon={<Trash size={14} />} disabled={options.length <= 2} onClick={() => { setOptions(options.filter((current) => current.id !== item.id)); setCorrect(correct.filter((id) => id !== item.id)); mark(); }}>Ukloni</Button></div>)}</div><Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => { setOptions([...options, option()]); mark(); }}>Dodaj opciju</Button></div>}
          <FormError message={error} />
        </Surface>
        <aside className="question-rail">
          <Surface padding="lg" radius="xl" className="preview-pane"><p className="eyebrow">PREGLED ZA STUDENTA</p><h3>{prompt || 'Ovde će se prikazati tekst pitanja.'}</h3>{helperText ? <p className="muted">{helperText}</p> : null}{isText ? <Textarea rows={type === 'LONG_TEXT' ? 7 : 3} placeholder="Odgovor studenta" readOnly /> : options.map((item, index) => <div className="preview-option" key={item.id}><span>{String.fromCharCode(65 + index)}</span><p>{item.text || 'Tekst opcije'}</p></div>)}<p className="preview-meta">{points} {points === 1 ? 'poen' : 'poena'} · detalji ocenjivanja su skriveni</p></Surface>
          {!isNew ? <Surface padding="lg" radius="xl"><div className="rail-title"><History size={16} /><div><p className="eyebrow">ISTORIJA REVIZIJA</p><h3>{existing.data?.revisions.length ?? 0} {(existing.data?.revisions.length ?? 0) === 1 ? 'revizija' : 'revizije'}</h3></div></div><div className="revision-list">{existing.data?.revisions.map((revision) => <div key={revision.id} className="revision-item"><span><strong>v{revision.revisionNumber}</strong><small>{revision.publishedAt ? new Date(revision.publishedAt).toLocaleString('sr-RS') : 'Radna verzija'}</small></span><StatusBadge label={revision.publishedAt ? 'Objavljeno' : 'Radna verzija'} variant={revision.publishedAt ? 'success' : 'pending'} /></div>)}</div></Surface> : null}
        </aside>
      </div>
      <BaseModal isOpen={archiveOpen} onClose={() => setArchiveOpen(false)} title="Arhivirati pitanje?" subtitle="Pitanje se više neće koristiti za buduće testove. Postojeći skupovi i snimci pokušaja ostaju nepromenjeni." size="sm" footer={<><Button variant="secondary" onClick={() => setArchiveOpen(false)}>Otkaži</Button><Button variant="danger" loading={archive.isPending} onClick={() => archive.mutate()}>Arhiviraj pitanje</Button></>}><p className="muted">Ovo menja stanje pitanja u katalogu; ne briše istorijske podatke.</p></BaseModal>
    </section>
  );
}
