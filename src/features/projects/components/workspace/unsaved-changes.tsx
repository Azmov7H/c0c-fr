'use client';

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';
import { useTranslations } from 'next-intl';

/**
 * WP3 — one dirty flag for the mounted Content surface. Radix tab changes are
 * controlled, so `beforeunload` alone cannot protect an in-app tab switch;
 * `WorkspaceTabs` reads the same flag and asks before it changes the tab.
 */
interface UnsavedChangesValue {
    isDirty: boolean;
    setDirty: (dirty: boolean) => void;
    confirmLeave: () => boolean;
}

const INACTIVE: UnsavedChangesValue = {
    isDirty: false,
    setDirty: () => undefined,
    confirmLeave: () => true,
};

const UnsavedChangesContext = createContext<UnsavedChangesValue | null>(null);

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
    const t = useTranslations('workspace');
    const [isDirty, setDirty] = useState(false);

    const confirmLeave = useCallback(() => {
        if (!isDirty) return true;
        return window.confirm(t('content.unsavedMessage'));
    }, [isDirty, t]);

    const value = useMemo(
        () => ({ isDirty, setDirty, confirmLeave }),
        [isDirty, confirmLeave]
    );

    return <UnsavedChangesContext.Provider value={value}>{children}</UnsavedChangesContext.Provider>;
}

export function useUnsavedChanges(): UnsavedChangesValue {
    return useContext(UnsavedChangesContext) ?? INACTIVE;
}

/**
 * Registers a mounted editor as dirty and protects both browser unload and
 * same-origin client-side anchor navigation. Modified clicks, downloads and
 * external links are left alone.
 */
export function useUnsavedChangesBlock(dirty: boolean) {
    const { setDirty, confirmLeave } = useUnsavedChanges();

    useEffect(() => {
        setDirty(dirty);
        return () => setDirty(false);
    }, [dirty, setDirty]);

    useEffect(() => {
        if (!dirty) return;
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [dirty]);

    useEffect(() => {
        if (!dirty) return;
        const onClick = (event: MouseEvent) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }
            const target = event.target;
            if (!(target instanceof Element)) return;
            const anchor = target.closest('a[href]');
            if (!(anchor instanceof HTMLAnchorElement)) return;
            if (anchor.target && anchor.target !== '_self') return;
            if (anchor.hasAttribute('download')) return;

            const destination = new URL(anchor.href, window.location.href);
            if (destination.origin !== window.location.origin) return;
            if (!confirmLeave()) {
                event.preventDefault();
                event.stopPropagation();
            }
        };
        document.addEventListener('click', onClick, true);
        return () => document.removeEventListener('click', onClick, true);
    }, [dirty, confirmLeave]);
}
