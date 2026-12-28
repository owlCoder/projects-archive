import { useQuery } from '@tanstack/react-query';
import { BookOpen, PageHeader, Surface } from '@tapizlabs/ui';
import { listStudents } from '../features/student-management/api/student-api.js';
import { SubjectPortfolioTree } from '../features/subject-management/components/subject-portfolio-tree.js';
import { listSubjects } from '../features/subject-management/api/subject-api.js';

export function OverviewV2() {
  const subjects = useQuery({ queryKey: ['subjects', 'overview-v2'], queryFn: () => listSubjects('', 'active') });
  const students = useQuery({ queryKey: ['students', 'overview-v2'], queryFn: () => listStudents() });

  return <section className="cms-page">
    <PageHeader
      title="Pregled"
      subtitle="Radni prostor"
      description="Rad je organizovan po predmetima: pitanja, šabloni, testovi, rezultati i studentski pokušaji ostaju povezani u jednoj hijerarhiji."
      icon={<BookOpen size={22} />}
    />

    <div className="overview-grid">
      <Surface padding="lg" radius="xl">
        <p className="eyebrow">AKTIVNI PREDMETI</p>
        <strong className="overview-value">{subjects.data?.length ?? '—'}</strong>
        <p className="muted">Svaki predmet okuplja svoju banku pitanja, šablone i zakazane testove.</p>
      </Surface>
      <Surface padding="lg" radius="xl">
        <p className="eyebrow">EVIDENTIRANI STUDENTI</p>
        <strong className="overview-value">{students.data?.length ?? '—'}</strong>
        <p className="muted">Studenti se kod otvorenih testova evidentiraju automatski pri prvom pristupu.</p>
      </Surface>
    </div>

    <Surface className="overview-workspace" padding="lg" radius="xl" variant="muted">
      <div>
        <p className="eyebrow">GLAVNI TOK RADA</p>
        <h2>Predmet → pitanja → šablon → test → rezultati</h2>
        <p className="muted">Ručni spisak studenata nije potreban za otvoren test. Student unosi broj indeksa, ime i prezime, a sistem vodi dosije i istoriju pokušaja.</p>
      </div>
      <span className="workflow-line">Baza pitanja <b>→</b> Šablon <b>→</b> Test <b>→</b> Ocenjivanje <b>→</b> Rezultati</span>
    </Surface>

    <div className="section-heading">
      <div><p className="eyebrow">STRUKTURA</p><h2>Podaci po predmetima</h2></div>
      <p className="muted">Otvorite grane da biste brzo došli do pitanja, šablona, termina, praćenja i rezultata.</p>
    </div>
    <SubjectPortfolioTree />
  </section>;
}
