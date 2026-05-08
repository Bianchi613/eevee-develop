'use client';

import React from 'react';

export const WorkspaceContext = React.createContext<
  Record<string, never> | undefined
>(undefined);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceContext.Provider value={{}}>{children}</WorkspaceContext.Provider>
  );
}
