import type { ComponentType, ReactNode } from 'react';
import { BookOpen, Button, Calendar, Clipboard, GraduationCap, Home, Layers, LogOut, Moon, Shield, Sun, Trophy, Users } from '@tapizlabs/ui';
import type { Admin } from '../shared/api/types.js';
import { sr } from '../shared/i18n/sr.js';

export type CmsSection = 'overview' | 'subjects' | 'students' | 'questions' | 'templates' | 'sessions' | 'grading' | 'results' | 'audit';
type Icon = ComponentType<{ size?: number | string; strokeWidth?: number; className?: string }>;
const links: Array<{ id: CmsSection; label: string; icon: Icon }> = [
  { id: 'overview', label: sr.pregled, icon: Home }, { id: 'subjects', label: sr.predmeti, icon: BookOpen }, { id: 'students', label: sr.studenti, icon: Users }, { id: 'questions', label: sr.pitanja, icon: Clipboard }, { id: 'templates', label: sr.sabloni, icon: Layers }, { id: 'sessions', label: sr.testovi, icon: Calendar }, { id: 'grading', label: sr.ocenjivanje, icon: Clipboard }, { id: 'results', label: sr.rezultati, icon: Trophy }, { id: 'audit', label: sr.dnevnik, icon: Shield },
];

export function CmsShell({ admin, section, onNavigate, onLogout, theme, onTheme, children }: { admin: Admin; section: CmsSection; onNavigate: (section: CmsSection) => void; onLogout: () => void; theme: string; onTheme: () => void; children: ReactNode }) {
  return (
    <div className="cms-layout">
      <aside className="cms-sidebar">
        <div className="flex items-start gap-2">
          <button className="cms-brand min-w-0 flex-1" type="button" onClick={() => onNavigate('overview')}>
            <span className="brand-mark"><GraduationCap size={19} /></span>
            <span><strong>Quick Quiz</strong><small>Administracija testova</small></span>
          </button>
          <div className="hidden shrink-0 items-center gap-1 max-md:flex">
            <Button variant="ghost" size="sm" icon={theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} aria-label={theme === 'dark' ? sr.svetlaTema : sr.tamnaTema} onClick={onTheme} />
            <Button variant="ghost" size="sm" icon={<LogOut size={16} />} aria-label={sr.odjava} onClick={onLogout} />
          </div>
        </div>
        <nav aria-label="Glavna navigacija administracije" className="cms-nav-list">
          {links.map(({ id, label, icon: IconComponent }) => (
            <button className={`cms-nav ${section === id ? 'active' : ''}`} key={id} type="button" onClick={() => onNavigate(id)}>
              <IconComponent size={17} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="admin-identity">
            <span className="admin-avatar">{(admin.displayName || admin.email).slice(0, 1).toUpperCase()}</span>
            <span><strong>{admin.displayName || 'Administrator'}</strong><small>{admin.email}</small></span>
          </div>
          <div className="sidebar-actions">
            <Button variant="secondary" size="sm" icon={theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} onClick={onTheme}>{theme === 'dark' ? sr.svetlaTema : sr.tamnaTema}</Button>
            <Button variant="secondary" size="sm" icon={<LogOut size={16} />} onClick={onLogout}>{sr.odjava}</Button>
          </div>
        </div>
      </aside>
      <main className="cms-main">{children}</main>
    </div>
  );
}
