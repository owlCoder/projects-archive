import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Button, EmptyState, ErrorState, LoadingState, StatusBadge, Surface } from '@tapizlabs/ui';
import { listQuestions } from '../../question-bank/api/question-api.js';
import { listSessions, type SessionRecord } from '../../session-management/api/session-api.js';
import { listTemplates, type TemplateRecord } from '../../template-management/api/template-api.js';
import { listSubjects } from '../api/subject-api.js';

const statusLabel = (value: string) => ({
  DRAFT: 'Radna verzija',
  PUBLISHED: 'Objavljeno',
  ARCHIVED: 'Arhivirano',
  SCHEDULED: 'Zakazano',
  OPEN: 'Otvoreno',
  CLOSED: 'Zatvoreno',
}[value] ?? value);
const questionTypeLabel = (value: string) => ({
  SINGLE_CHOICE: 'Jedan tačan odgovor',
  MULTIPLE_CHOICE: 'Višestruki izbor',
  SHORT_TEXT: 'Kratak tekst',
  LONG_TEXT: 'Duži tekst',
}[value] ?? value);

const statusVariant = (value: string) => value === 'PUBLISHED' || value === 'OPEN'
  ? 'success' as const
  : value === 'DRAFT'
    ? 'pending' as const
    : value === 'SCHEDULED'
      ? 'active' as const
      : value === 'ARCHIVED' || value === 'CLOSED'
        ? 'inactive' as const
        : 'default' as const;

const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('sr-Latn-RS') : '—';

export function SubjectPortfolioTree({ subjectId }: { subjectId?: string }) {
  const navigate = useNavigate();
  const subjects = useQuery({ queryKey: ['subjects', 'portfolio'], queryFn: () => listSubjects('', '') });
  const questions = useQuery({ queryKey: ['questions', 'portfolio'], queryFn: () => listQuestions({}) });
  const templates = useQuery({ queryKey: ['templates', 'portfolio'], queryFn: listTemplates });
  const sessions = useQuery({ queryKey: ['sessions', 'portfolio'], queryFn: listSessions });

  const isLoading = subjects.isLoading || questions.isLoading || templates.isLoading || sessions.isLoading;
  const isError = subjects.isError || questions.isError || templates.isError || sessions.isError;

  const rows = useMemo(() => {
    const source = (subjects.data ?? []).filter((subject) => !subjectId || subject.id === subjectId);
    return source.map((subject) => {
      const subjectQuestions = (questions.data ?? []).filter((question) => question.subjectId === subject.id);
      const subjectTemplates = (templates.data ?? []).filter((template) => template.subjectId === subject.id);
      const subjectSessions = (sessions.data ?? []).filter((session) => session.subjectId === subject.id);
      const topics = new Map<string, typeof subjectQuestions>();
      for (const question of subjectQuestions) {
        const topic = question.revisions[0]?.topic || 'Bez oblasti';
        topics.set(topic, [...(topics.get(topic) ?? []), question]);
      }
      return { subject, questions: subjectQuestions, templates: subjectTemplates, sessions: subjectSessions, topics: [...topics.entries()].sort(([a], [b]) => a.localeCompare(b, 'sr')) };
    });
  }, [questions.data, sessions.data, subjectId, subjects.data, templates.data]);

  if (isLoading) return <LoadingState message="Učitavanje strukture predmeta…" />;
  if (isError) return <ErrorState error={new Error('Strukturu predmeta nije moguće učitati.')} />;
  if (!rows.length) return <EmptyState title="Nema predmeta za prikaz" description="Kreirajte predmet da biste organizovali pitanja, šablone i testove." />;

  return <div className="hierarchy-tree">
    {rows.map(({ subject, questions: subjectQuestions, templates: subjectTemplates, sessions: subjectSessions, topics }) => (
      <details className="hierarchy-subject" key={subject.id} open>
        <summary>
          <span className="hierarchy-title"><strong>{subject.code} · {subject.name}</strong><small>{subject.description || 'Bez opisa predmeta'}</small></span>
          <span className="hierarchy-meta">{subjectQuestions.length} pitanja · {subjectTemplates.length} šablona · {subjectSessions.length} testova</span>
        </summary>
        <div className="hierarchy-children">
          <details className="hierarchy-branch" open>
            <summary><span className="hierarchy-title"><strong>Baza pitanja</strong><small>Pitanja su grupisana po oblastima</small></span><span className="hierarchy-meta">{subjectQuestions.length}</span></summary>
            {topics.length ? <div className="hierarchy-children">{topics.map(([topic, topicQuestions]) => <details className="hierarchy-group" key={topic}><summary><span className="hierarchy-title"><strong>{topic}</strong><small>{topicQuestions.length} pitanja</small></span></summary><div className="hierarchy-list">{topicQuestions.map((question) => { const revision = question.revisions[0]; return <div className="hierarchy-leaf" key={question.id}><span className="hierarchy-leaf-copy"><strong>{revision?.prompt ?? 'Pitanje bez teksta'}</strong><small>{revision ? `${questionTypeLabel(revision.type)} · težina ${revision.difficulty} · ${revision.defaultPoints} poena` : 'Bez revizije'}</small></span><div className="hierarchy-actions"><StatusBadge label={statusLabel(question.status)} variant={statusVariant(question.status)} /><Button variant="link" size="xs" onClick={() => void navigate({ to: '/admin/questions/$questionId', params: { questionId: question.id } })}>Otvori</Button></div></div>; })}</div></details>)}</div> : <p className="hierarchy-empty">Nema pitanja za ovaj predmet.</p>}
          </details>

          <details className="hierarchy-branch">
            <summary><span className="hierarchy-title"><strong>Šabloni testova</strong><small>Pravila po kojima se izvlače pitanja</small></span><span className="hierarchy-meta">{subjectTemplates.length}</span></summary>
            {subjectTemplates.length ? <div className="hierarchy-list">{subjectTemplates.map((template) => <TemplateLeaf key={template.id} template={template} onOpen={() => void navigate({ to: '/admin/templates/$templateId', params: { templateId: template.id } })} />)}</div> : <p className="hierarchy-empty">Još nema šablona za ovaj predmet.</p>}
          </details>

          <details className="hierarchy-branch">
            <summary><span className="hierarchy-title"><strong>Testovi i termini</strong><small>Zakazani, otvoreni i završeni testovi</small></span><span className="hierarchy-meta">{subjectSessions.length}</span></summary>
            {subjectSessions.length ? <div className="hierarchy-list">{subjectSessions.map((session) => <SessionLeaf key={session.id} session={session} onOpen={() => void navigate({ to: '/admin/sessions/$sessionId', params: { sessionId: session.id } })} onMonitor={() => void navigate({ to: '/admin/sessions/$sessionId/monitor', params: { sessionId: session.id } })} onResults={() => void navigate({ to: '/admin/results/$sessionId', params: { sessionId: session.id } })} />)}</div> : <p className="hierarchy-empty">Još nema zakazanih testova za ovaj predmet.</p>}
          </details>

          <Surface padding="sm" radius="lg" variant="muted" className="subject-open-access-note">
            <div><strong>Studenti se evidentiraju automatski</strong><p>Za otvorene testove student unosi broj indeksa, ime i prezime. Ručni spisak je potreban samo kada želite ograničen pristup unapred izabranim studentima.</p></div>
            <Button variant="secondary" size="sm" onClick={() => void navigate({ to: '/admin/students' })}>Dosijei studenata</Button>
          </Surface>
        </div>
      </details>
    ))}
  </div>;
}

function TemplateLeaf({ template, onOpen }: { template: TemplateRecord; onOpen: () => void }) {
  const version = template.currentVersion;
  return <div className="hierarchy-leaf">
    <span className="hierarchy-leaf-copy"><strong>{template.name}</strong><small>{version ? `Verzija ${version.versionNumber} · ${version.questionCount} pitanja · ${version.maxScore} poena` : 'Nema objavljene verzije'}</small></span>
    <div className="hierarchy-actions"><StatusBadge label={statusLabel(template.status)} variant={statusVariant(template.status)} /><Button variant="link" size="xs" onClick={onOpen}>Otvori</Button></div>
  </div>;
}

function SessionLeaf({ session, onOpen, onMonitor, onResults }: { session: SessionRecord; onOpen: () => void; onMonitor: () => void; onResults: () => void }) {
  return <div className="hierarchy-leaf">
    <span className="hierarchy-leaf-copy"><strong>{session.title}</strong><small>{dateTime(session.opensAt)} · {Math.round(session.attemptDurationSeconds / 60)} min · {session.rosterMode === 'SELECTED_STUDENTS' ? 'ograničen pristup' : 'otvoren pristup'}</small></span>
    <div className="hierarchy-actions"><StatusBadge label={statusLabel(session.status)} variant={statusVariant(session.status)} /><Button variant="link" size="xs" onClick={onOpen}>Detalji</Button><Button variant="link" size="xs" onClick={onMonitor}>Praćenje</Button><Button variant="link" size="xs" onClick={onResults}>Rezultati</Button></div>
  </div>;
}
