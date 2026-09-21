import type { ReactNode } from 'react';
import type { Admin } from '../shared/api/types.js';

export type CmsSection = 'overview' | 'subjects' | 'students' | 'questions' | 'templates' | 'sessions';
const links: Array<[CmsSection | 'future', string]> = [['overview', 'Overview'], ['subjects', 'Subjects'], ['students', 'Students'], ['questions', 'Questions'], ['templates', 'Templates'], ['sessions', 'Sessions'], ['future', 'Results']];
export function CmsShell({ admin, section, onNavigate, onLogout, theme, onTheme, children }: { admin: Admin; section: CmsSection; onNavigate: (section: CmsSection) => void; onLogout: () => void; theme: string; onTheme: () => void; children: ReactNode }) {
  return <div className="cms-layout"><aside className="cms-sidebar"><a className="cms-brand" href="/admin">Quick <span>Quiz</span></a><nav aria-label="CMS navigation">{links.map(([id, label]) => id === 'future' ? <span className="cms-nav future" key={label}>{label}<small>Later</small></span> : <button className={`cms-nav ${section === id ? 'active' : ''}`} key={id} onClick={() => onNavigate(id)}>{label}</button>)}</nav><div className="sidebar-bottom"><button className="theme-toggle" onClick={onTheme} aria-label="Toggle color theme">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button><details className="account-menu"><summary>{admin.name || admin.email}<span>⌄</span></summary><button onClick={onLogout}>Log out</button></details></div></aside><main className="cms-main">{children}</main></div>;
}
