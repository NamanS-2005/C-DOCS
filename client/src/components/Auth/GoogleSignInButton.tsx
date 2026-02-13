import React, { useEffect, useRef } from 'react';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: any) => void;
          renderButton: (element: HTMLElement, config: any) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
  text?: 'signin_with' | 'signup_with' | 'continue_with';
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export function GoogleSignInButton({ onCredential, text = 'continue_with' }: GoogleSignInButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || initialized.current) return;

    function renderBtn() {
      if (!window.google || !buttonRef.current) return;
      initialized.current = true;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response: { credential: string }) => {
          onCredential(response.credential);
        },
      });

      window.google.accounts.id.renderButton(buttonRef.current, {
        type: 'standard',
        theme: 'filled_black',
        size: 'large',
        width: buttonRef.current.offsetWidth,
        text,
        shape: 'rectangular',
        logo_alignment: 'left',
      });
    }

    // The GIS script may already be loaded or still loading
    if (window.google?.accounts) {
      renderBtn();
    } else {
      // Poll until the script loads (it's loaded async in index.html)
      const interval = setInterval(() => {
        if (window.google?.accounts) {
          clearInterval(interval);
          renderBtn();
        }
      }, 100);
      return () => clearInterval(interval);
    }
  }, [onCredential, text]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div>
      <div className="relative flex items-center my-6">
        <div className="flex-1 border-t border-editor-border" />
        <span className="px-4 text-xs text-editor-muted uppercase tracking-wider">or</span>
        <div className="flex-1 border-t border-editor-border" />
      </div>
      <div ref={buttonRef} className="w-full flex justify-center [&>div]:!w-full" />
    </div>
  );
}
