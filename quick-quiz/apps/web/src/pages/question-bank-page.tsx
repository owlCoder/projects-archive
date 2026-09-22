import { useEffect, useMemo, useState, type SelectHTMLAttributes } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BaseModal, Button, Clipboard, EmptyState, ErrorState, FieldLabel, FormError, History, Input, LoadingState, PageHeader, Plus, Save, StatusBadge, Surface, Textarea, Trash } from '@tapizlabs/ui';
import { listSubjects } from '../features/subject-management/api/subject-api.js';
import { archiveQuestion, createQuestion, getQuestion, listQuestions, publishQuestion, saveQuestion, type QuestionDraft, type QuestionOption, type QuestionRubric, type QuestionType } from '../features/question-bank/api/question-api.js';

const errorText = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';
const option = (text = ''): QuestionOption => ({ id: crypto.randomUUID(), text });
const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`input-field ${props.className ?? ''}`} />;
const typeLabel = (type: string) => type.replaceAll('_', ' ').toLocaleLowerCase().replace(/^./, (value) => value.toUpperCase());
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
        <Input aria-label="Search questions" placeholder="Search prompt or topic" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select aria-label="Predmet" value={subjectId} onChange={(event) => setPredmetId(event.target.value)}><option value="">All subjects</option>{subjects.data?.map((subject) => <option key={subject.id} value={subject.id}>{subject.code}</option>)}</Select>
        <Input aria-label="Topic" placeholder="Topic" value={topic} onChange={(event) => setTopic(event.target.value)} />
        <Select aria-label="Question type" value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option><option value="SINGLE_CHOICE">Single choice</option><option value="MULTIPLE_CHOICE">Multiple choice</option><option value="SHORT_TEXT">Short text</option><option value="LONG_TEXT">Long text</option></Select>
        <Select aria-label="Difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option value="">Any difficulty</option><option value="1">1 · Introductory</option><option value="2">2 · Applied</option><option value="3">3 · Advanced</option></Select>
        <Select aria-label="Question status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="PUBLISHED">Published</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option><option value="">All statuses</option></Select>
      </Surface>
      {questions.isLoading ? <LoadingState message="Učitavanje question bank…" /> : questions.isError ? <ErrorState error={questions.error instanceof Error ? questions.error : new Error('Učitavanje nije uspelo: questions.')} /> : questions.data?.length === 0 ? <EmptyState title="No questions match these filters" description="Adjust the filters or author a new question." action={<Button icon={<Plus size={16} />} onClick={() => onOpen('new')}>Novo pitanje</Button>} /> : (
        <Surface padding="none" radius="xl" className="table-surface"><div className="table-wrap"><table><thead><tr><th>Question</th><th>Subject</th><th>Type</th><th>Topic</th><th>Difficulty</th><th>Poeni</th><th>Status</th></tr></thead><tbody>{questions.data?.map((question) => { const revision = question.revisions[0]!; return <tr key={question.id} className="clickable-row" onClick={() => onOpen(question.id)}><td><div className="primary-cell"><strong>{revision.prompt.slice(0, 100)}{revision.prompt.length > 100 ? '…' : ''}</strong>{question.hasDraftRevision && question.status === 'PUBLISHED' ? <small>Unpublished revision in progress</small> : null}</div></td><td>{question.subject.code}</td><td>{typeLabel(revision.type)}</td><td>{revision.topic}</td><td>{revision.difficulty}</td><td>{String(revision.defaultPoints)}</td><td><StatusBadge label={question.status} variant={statusVariant(question.status)} /></td></tr>; })}</tbody></table></div></Surface>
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
  const [rubricLabel, setRubricLabel] = useState('Accuracy and reasoning');
  const [rubricGuidance, setRubricGuidance] = useState('Award full credit for an accurate answer that explains the relevant security principle.');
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
    setRubricLabel(criterion?.label ?? 'Accuracy and reasoning');
    setRubricGuidance(criterion?.guidance ?? 'Award full credit for an accurate answer that explains the relevant security principle.');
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

  if (!isNew && existing.isLoading) return <section className="cms-page"><LoadingState message="Učitavanje question…" /></section>;
  if (!isNew && (existing.isError || !existing.data)) return <section className="cms-page"><ErrorState error={new Error('Question could not be loaded.')} /></section>;

  return (
    <section className="cms-page">
      <Button variant="link" icon={<ArrowLeft size={16} />} onClick={onBack}>Baza pitanja</Button>
      <PageHeader title={isNew ? 'Novo pitanje' : 'Uređivanje pitanja'} subtitle={isNew ? 'Draft revision 1' : `Revision ${base?.revisionNumber ?? 1}`} description={existing.data?.status === 'PUBLISHED' && existing.data.hasDraftRevision ? 'The published revision remains live while this newer draft is edited.' : 'Author content, grading rules and the student presentation together.'} icon={<Clipboard size={22} />} meta={!isNew ? <div className="header-meta"><StatusBadge label={existing.data?.status ?? 'DRAFT'} variant={statusVariant(existing.data?.status ?? 'DRAFT')} />{dirty ? <StatusBadge label="Unsaved changes" variant="warning" /> : null}</div> : <StatusBadge label="Draft" variant="pending" />} actions={<><Button variant="secondary" icon={<Save size={16} />} loading={save.isPending} onClick={() => save.mutate()}>Sačuvaj radnu verziju</Button>{!isNew && existing.data?.status !== 'ARCHIVED' ? <Button loading={publish.isPending} onClick={() => publish.mutate()}>Objavi</Button> : null}{!isNew && existing.data?.status !== 'ARCHIVED' ? <Button variant="ghost" icon={<Trash size={16} />} onClick={() => setArchiveOpen(true)}>Arhiviraj</Button> : null}</>} />
      <div className="question-workspace">
        <Surface padding="lg" radius="xl" className="question-form">
          <div className="form-section"><div><p className="eyebrow">QUESTION</p><h2>Content</h2></div><div><FieldLabel htmlFor="question-subject">Predmet</FieldLabel><Select id="question-subject" value={subjectId} disabled={!isNew} onChange={(event) => { setPredmetId(event.target.value); mark(); }}><option value="">Izaberite predmet…</option>{subjects.data?.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>)}</Select></div><div><FieldLabel htmlFor="question-type">Type</FieldLabel><Select id="question-type" value={type} onChange={(event) => { setType(event.target.value as QuestionType); mark(); }}><option value="SINGLE_CHOICE">Single choice</option><option value="MULTIPLE_CHOICE">Multiple choice</option><option value="SHORT_TEXT">Short text</option><option value="LONG_TEXT">Long text</option></Select></div><div><FieldLabel htmlFor="question-prompt">Tekst pitanja</FieldLabel><Textarea id="question-prompt" rows={6} value={prompt} onChange={(event) => { setPrompt(event.target.value); mark(); }} placeholder="Write a clear, unambiguous assessment question." /></div><div><FieldLabel htmlFor="question-helper">Helper text <span className="optional">optional</span></FieldLabel><Input id="question-helper" value={helperText} onChange={(event) => { setHelperText(event.target.value); mark(); }} placeholder="Short clarification shown to the student" /></div><div className="three-col"><div><FieldLabel htmlFor="question-topic">Oblast</FieldLabel><Input id="question-topic" value={topic} onChange={(event) => { setTopic(event.target.value); mark(); }} /></div><div><FieldLabel htmlFor="question-difficulty">Difficulty</FieldLabel><Select id="question-difficulty" value={difficulty} onChange={(event) => { setDifficulty(Number(event.target.value)); mark(); }}><option value="1">1 · Introductory</option><option value="2">2 · Applied</option><option value="3">3 · Advanced</option></Select></div><div><FieldLabel htmlFor="question-points">Default points</FieldLabel><Input id="question-points" type="number" min="0.5" step="0.5" value={points} onChange={(event) => { setPoeni(Number(event.target.value)); mark(); }} /></div></div></div>
          {isText ? <div className="form-section"><div><p className="eyebrow">OCENJIVANJE</p><h2>Kriterijum ocenjivanja</h2><p className="muted">Tekstualni odgovori zahtevaju ručno ocenjivanje. Kriterijum se ne prikazuje studentima.</p></div><div><FieldLabel htmlFor="rubric-label">Kriterijum</FieldLabel><Input id="rubric-label" value={rubricLabel} onChange={(event) => { setRubricLabel(event.target.value); mark(); }} /></div><div><FieldLabel htmlFor="rubric-guidance">Smernice</FieldLabel><Textarea id="rubric-guidance" rows={5} value={rubricGuidance} onChange={(event) => { setRubricGuidance(event.target.value); mark(); }} /></div></div> : <div className="form-section"><div><p className="eyebrow">ODGOVORI</p><h2>Opcije i ključ ocenjivanja</h2><p className="muted">Identifikatori opcija ostaju stabilni pri promeni redosleda; studenti nikada ne dobijaju ključ ocenjivanja.</p></div><div className="option-editor">{options.map((item, index) => <div className="option-row" key={item.id}><span className="option-index">{String.fromCharCode(65 + index)}</span><Input aria-label={`Opcija ${index + 1}`} value={item.text} onChange={(event) => { setOptions(options.map((current) => current.id === item.id ? { ...current, text: event.target.value } : current)); mark(); }} /><label className="correct-control"><input type={type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'} name="correct-answer" checked={correct.includes(item.id)} onChange={(event) => { setCorrect(event.target.checked ? (type === 'SINGLE_CHOICE' ? [item.id] : [...correct, item.id]) : correct.filter((id) => id !== item.id)); mark(); }} /> Tačan odgovor</label><Button variant="ghost" size="xs" icon={<Trash size={14} />} disabled={options.length <= 2} onClick={() => { setOptions(options.filter((current) => current.id !== item.id)); setCorrect(correct.filter((id) => id !== item.id)); mark(); }}>Ukloni</Button></div>)}</div><Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={() => { setOptions([...options, option()]); mark(); }}>Dodaj opciju</Button></div>}
          <FormError message={error} />
        </Surface>
        <aside className="question-rail">
          <Surface padding="lg" radius="xl" className="preview-pane"><p className="eyebrow">STUDENT PREVIEW</p><h3>{prompt || 'Your question prompt will appear here.'}</h3>{helperText ? <p className="muted">{helperText}</p> : null}{isText ? <Textarea rows={type === 'LONG_TEXT' ? 7 : 3} placeholder="Student answer" readOnly /> : options.map((item, index) => <div className="preview-option" key={item.id}><span>{String.fromCharCode(65 + index)}</span><p>{item.text || 'Option text'}</p></div>)}<p className="preview-meta">{points} point{points === 1 ? '' : 's'} · grading details hidden</p></Surface>
          {!isNew ? <Surface padding="lg" radius="xl"><div className="rail-title"><History size={16} /><div><p className="eyebrow">REVISION HISTORY</p><h3>{existing.data?.revisions.length ?? 0} revision{existing.data?.revisions.length === 1 ? '' : 's'}</h3></div></div><div className="revision-list">{existing.data?.revisions.map((revision) => <div key={revision.id} className="revision-item"><span><strong>v{revision.revisionNumber}</strong><small>{revision.publishedAt ? new Date(revision.publishedAt).toLocaleString() : 'Working draft'}</small></span><StatusBadge label={revision.publishedAt ? 'Published' : 'Draft'} variant={revision.publishedAt ? 'success' : 'pending'} /></div>)}</div></Surface> : null}
        </aside>
      </div>
      <BaseModal isOpen={archiveOpen} onClose={() => setArchiveOpen(false)} title="Archive question?" subtitle="The question will be excluded from future scheduling. Existing session pools and attempt snapshots stay unchanged." size="sm" footer={<><Button variant="secondary" onClick={() => setArchiveOpen(false)}>Otkaži</Button><Button variant="danger" loading={archive.isPending} onClick={() => archive.mutate()}>Archive question</Button></>}><p className="muted">This is a catalogue state change, not a deletion.</p></BaseModal>
    </section>
  );
}
