import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { ThemeContext, type Theme } from './ThemeContext';

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => {
    ready: Promise<void>;
    finished?: Promise<void>;
  };
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('DeskFloow_theme');
    return (saved as Theme) || 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('DeskFloow_theme', theme);
  }, [theme]);

  const toggleTheme = (event?: React.MouseEvent<HTMLElement>) => {
    const nextTheme: Theme = theme === 'light' ? 'dark' : 'light';
    const doc = document as ViewTransitionDoc;
    const root = document.documentElement;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!doc.startViewTransition || prefersReducedMotion) {
      setTheme(nextTheme);
      return;
    }

    // Anchor circular reveal to the clicked toggle button (or top-right corner fallback)
    let x = window.innerWidth - 48;
    let y = 28;
    if (event?.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }
    } else if (event && (event.clientX > 0 || event.clientY > 0)) {
      x = event.clientX;
      y = event.clientY;
    }

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    // Pause CSS transitions so the new snapshot captures 100% settled colors/borders with zero flash
    root.classList.add('theme-transitioning');

    let transition: { ready: Promise<void>; finished?: Promise<void> };
    try {
      transition = doc.startViewTransition(() => {
        flushSync(() => {
          setTheme(nextTheme);
        });
        if (nextTheme === 'dark') {
          root.classList.add('dark');
        } else {
          root.classList.remove('dark');
        }
      });
    } catch {
      root.classList.remove('theme-transitioning');
      setTheme(nextTheme);
      return;
    }

    void transition.ready
      .then(() => {
        const anim = root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 360,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
        return anim.finished;
      })
      .catch(() => {})
      .finally(() => {
        root.classList.remove('theme-transitioning');
      });

    if (transition.finished) {
      void transition.finished.finally(() => {
        root.classList.remove('theme-transitioning');
      });
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
