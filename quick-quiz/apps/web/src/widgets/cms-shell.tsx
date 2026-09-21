import type { ComponentType, ReactNode } from 'react';
import { BookOpen, Button, Calendar, Clipboard, GraduationCap, Home, Layers, LogOut, Moon, Sun, Trophy, Users } from '@tapizlabs/ui';
import type { Admin } from '../shared/api/types.js';

export type CmsSection = 'overview' | 'subjects' | 'students' | 'questions' | 'templates' | 'sessions';
type Icon = ComponentType<{ size?: number | string; strokeWidth?: number; className?: string }>;
const links: Array<{ id: CmsSection | 'future'; label: string; icon: Icon }> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'questions', label: 'Question bank', icon: Clipboard },
  { id: 'templates', label: 'Exam templates', icon: Layers },
  { id: 'sessions', label: 'Sessions', icon: Calendar },
  { id: 'future', label: 'Results', icon: Trophy },
];

export function CmsShell({ admin, section, onNavigate, onLogout, theme, onTheme, children }: { admin: Admin; section: CmsSection; onNavigate: (section: CmsSection) => void; onLogout: () => void; theme: string; onTheme: () => void; children: ReactNode }) {
  return (
    <div className="cms-layout">
      <aside className="cms-sidebar">
        <div className="flex items-start gap-2">
          <button className="cms-brand min-w-0 flex-1" type="button" onClick={() => onNavigate('overview')}>
            <span className="brand-mark"><GraduationCap size={19} /></span>
            <span><strong>Quick Quiz</strong><small>Examination console</small></span>
          </button>
          <div className="hidden shrink-0 items-center gap-1 max-md:flex">
            <Button variant="ghost" size="sm" icon={theme === 'dark' ? Sun : Moon} aria-label={theme === 'dark' ? 'Use light mode' : 'Use dark mode'} onClick={onTheme} />
            <Button variant="ghost" size="sm" icon={LogOut} aria-label="Log out" onClick={onLogout} />
          </div>
        </div>
        <nav aria-label="CMS navigation" className="cms-nav-list">
          {links.map(({ id, label, icon: IconComponent }) => id === 'future' ? (
            <span className="cms-nav future" key={label}><IconComponent size={17} /><span>{label}</span><small>Later</small></span>
          ) : (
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
            <Button variant="ghost" size="sm" icon={theme === 'dark' ? Sun : Moon} onClick={onTheme}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</Button>
            <Button variant="ghost" size="sm" icon={LogOut} onClick={onLogout}>Log out</Button>
          </div>
        </div>
      </aside>
      <main className="cms-main">{children}</main>
    </div>
  );
}
