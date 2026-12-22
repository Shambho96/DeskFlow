import React from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, Loader2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export const Toaster: React.FC<ToasterProps> = props => {
  const { theme } = useTheme();

  return (
    <Sonner
      theme={theme}
      position="top-right"
      className="toaster group"
      icons={{
        success: <CheckCircle2 className="w-4 h-4 text-[var(--primary)]" />,
        error: <AlertCircle className="w-4 h-4 text-[var(--destructive)]" />,
        warning: <AlertTriangle className="w-4 h-4 text-[var(--chart-3)]" />,
        info: <Info className="w-4 h-4 text-[var(--primary)]" />,
        loading: <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />,
      }}
      toastOptions={{
        style: {
          background: 'var(--card)',
          color: 'var(--foreground)',
          border: '1px solid var(--border)',
          borderRadius: '0.75rem',
          fontSize: '0.75rem',
          fontWeight: 600,
        },
      }}
      {...props}
    />
  );
};
