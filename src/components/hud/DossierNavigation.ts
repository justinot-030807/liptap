import { createContext } from 'react';

export const DossierNavigation = createContext<{
  mcId: string | null;
  open?: (mcId: string) => void;
}>({ mcId: null });
