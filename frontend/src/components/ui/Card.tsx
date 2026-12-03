import { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
}

export function Card({ children, interactive = false, className = '', ...props }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-finanz-border bg-finanz-card p-5 shadow-card ${
        interactive ? 'transition-all duration-150 hover:border-slate-600/40 hover:bg-finanz-cardHover' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

