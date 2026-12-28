import type { ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) { return <button className={`qq-button ${className}`} {...props} />; }
export function TextField(props: InputHTMLAttributes<HTMLInputElement>) { return <input className="qq-field" {...props} />; }
export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea className="qq-field" {...props} />; }
export function StatusBadge({ children }: { children: React.ReactNode }) { return <span className="qq-badge">{children}</span>; }
