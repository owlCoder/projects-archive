import { Button, FileText, Surface } from '@tapizlabs/ui';
import { useNavigate } from '@tanstack/react-router';
import { QuestionBankPage } from './question-bank-page.js';

export function QuestionBankHubPage({ onOpen }: { onOpen: (id: string) => void }) {
  const navigate = useNavigate();
  return <>
    <Surface padding="md" radius="xl" className="question-import-cta"><div><strong>Imate pripremljena pitanja?</strong><span>Uvezite JSON koji ste dobili iz GPT-a ili drugog alata, proverite ga i dodajte u izabrani predmet.</span></div><Button variant="secondary" icon={<FileText size={16} />} onClick={() => void navigate({ to: '/admin/questions/import' })}>Uvezi JSON</Button></Surface>
    <QuestionBankPage onOpen={onOpen} />
  </>;
}
