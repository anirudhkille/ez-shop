import { type RefObject, useEffect, useRef } from "react";

import { Link } from "react-router";

import { X } from "lucide-react";

import { navLinks } from "../lib/nav-links";

interface MobileNavProps {
  isOpen: boolean;
  name: string | null;
  cartCount: number;
  onOpenSearch: () => void;
  onClose: () => void;
  onLogout: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}

const rowClass =
  "font-body text-muted-foreground hover:text-foreground border-brand-border/50 flex w-full items-center border-b py-3 text-left text-sm font-medium transition-colors";

interface MobileNavPanelProps {
  name: string | null;
  cartCount: number;
  onOpenSearch: () => void;
  onClose: () => void;
  onLogout: () => void;
  panelRef: RefObject<HTMLDialogElement | null>;
  closeButtonRef: RefObject<HTMLButtonElement | null>;
}

function MobileNavPanel({
  name,
  cartCount,
  onOpenSearch,
  onClose,
  onLogout,
  panelRef,
  closeButtonRef,
}: MobileNavPanelProps) {
  return (
    <div className="lg:hidden">
      <div className="fixed inset-0 z-50">
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          className="bg-foreground/40 absolute inset-0"
        />

        <dialog
          ref={panelRef}
          open
          aria-modal="true"
          aria-label="Mobile navigation"
          className="bg-card border-brand-border text-foreground absolute inset-y-0 right-0 left-auto m-0 flex h-full max-h-none w-80 max-w-[85vw] flex-col border-y-0 border-r-0 border-l p-0"
        >
          <div className="border-brand-border flex items-center justify-between border-b px-6 py-4">
            <span className="font-display text-foreground text-lg font-bold tracking-widest uppercase">
              Menu
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="bg-muted text-muted-foreground hover:text-foreground flex h-10 w-10 items-center justify-center rounded-full transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="flex flex-1 flex-col overflow-y-auto px-6 py-4">
            <button
              type="button"
              onClick={() => {
                onOpenSearch();
                onClose();
              }}
              className={rowClass}
            >
              Search products
            </button>

            {navLinks.map((link) => (
              <Link
                key={link.label}
                to={link.href}
                onClick={onClose}
                className={rowClass}
              >
                {link.label}
              </Link>
            ))}

            <Link to="/cart" onClick={onClose} className={rowClass}>
              Cart {cartCount}
            </Link>

            {name ? (
              <>
                <Link to="/account" onClick={onClose} className={rowClass}>
                  My Account ({name})
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="font-body text-destructive hover:text-destructive/80 py-3 text-left text-sm font-medium transition-colors"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={onClose} className={rowClass}>
                  Login
                </Link>
                <Link
                  to="/signup"
                  onClick={onClose}
                  className="font-body text-brand-orange hover:text-brand-orange/80 py-3 text-sm font-medium transition-colors"
                >
                  Create account
                </Link>
              </>
            )}
          </nav>
        </dialog>
      </div>
    </div>
  );
}

export function MobileNav({
  isOpen,
  name,
  cartCount,
  onOpenSearch,
  onClose,
  onLogout,
  returnFocusRef,
}: MobileNavProps) {
  const panelRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const returnFocusTarget = returnFocusRef?.current ?? previouslyFocused;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusTarget?.focus();
    };
  }, [isOpen, returnFocusRef]);

  if (!isOpen) return null;

  return (
    <MobileNavPanel
      name={name}
      cartCount={cartCount}
      onOpenSearch={onOpenSearch}
      onClose={onClose}
      onLogout={onLogout}
      panelRef={panelRef}
      closeButtonRef={closeButtonRef}
    />
  );
}
