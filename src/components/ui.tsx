import React from 'react';
import { cn } from '../lib/utils';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'accent' | 'glass';
  hover?: boolean;
  [key: string]: any;
}

export const Card = ({ children, className, variant = 'default', hover = true, ...props }: CardProps) => {
  return (
    <div 
      className={cn(
        "ui-card",
        variant === 'accent' && "border-brand-primary/20 bg-brand-primary/5",
        variant === 'glass' && "bg-white/5 backdrop-blur-md",
        hover && "ui-card-hover",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

interface ButtonProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'primary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  [key: string]: any;
}

export const Button = ({ children, className, variant = 'primary', size = 'md', ...props }: ButtonProps) => {
  const variants = {
    primary: "ui-button-primary",
    ghost: "ui-button-ghost",
    danger: "bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20",
    success: "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20",
  };

  const sizes = {
    sm: "px-3 py-1 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-base",
    icon: "p-2",
  };

  return (
    <button 
      className={cn(
        "flex items-center justify-center gap-2 rounded-md font-bold transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const Badge = ({ children, className, variant = 'default' }: { children: React.ReactNode, className?: string, variant?: 'default' | 'primary' | 'secondary' | 'danger' }) => {
  const variants = {
    default: "border-white/10 text-white/60 bg-white/5",
    primary: "border-brand-primary/20 text-brand-primary bg-brand-primary/10",
    secondary: "border-brand-secondary/20 text-brand-secondary bg-brand-secondary/10",
    danger: "border-red-500/20 text-red-400 bg-red-500/10",
  };

  return (
    <span className={cn("ui-badge", variants[variant], className)}>
      {children}
    </span>
  );
};

export const Label = ({ children, className }: { children: React.ReactNode, className?: string }) => (
  <span className={cn("ui-label", className)}>{children}</span>
);
