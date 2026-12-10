import { createContext } from 'react';

export const LinkOpenerContext = createContext<((url: string) => void) | undefined>(undefined);
