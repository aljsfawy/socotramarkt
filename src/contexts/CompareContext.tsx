import React, { createContext, useContext, useState } from 'react';
import type { Listing } from '../types/database';
import { useToast } from './ToastContext';

interface CompareContextValue {
  items: Listing[];
  modalOpen: boolean;
  isComparing: (id: string) => boolean;
  toggleCompare: (listing: Listing) => void;
  removeCompare: (id: string) => void;
  clearCompare: () => void;
  openCompareModal: () => void;
  closeCompareModal: () => void;
}

const CompareContext = createContext<CompareContextValue>({
  items: [],
  modalOpen: false,
  isComparing: () => false,
  toggleCompare: () => {},
  removeCompare: () => {},
  clearCompare: () => {},
  openCompareModal: () => {},
  closeCompareModal: () => {},
});

export const useCompare = () => useContext(CompareContext);

export const CompareProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const toast = useToast();
  const [items, setItems] = useState<Listing[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const isComparing = (id: string) => items.some((x) => x.id === id);

  const toggleCompare = (listing: Listing) => {
    setItems((prev) => {
      if (prev.some((x) => x.id === listing.id)) {
        return prev.filter((x) => x.id !== listing.id);
      }
      if (prev.length >= 3) {
        toast.info('يمكنك مقارنة حتى 3 إعلانات في نفس الوقت');
        return prev;
      }
      toast.success('تمت الإضافة لقائمة المقارنة', listing.title);
      return [...prev, listing];
    });
  };

  const removeCompare = (id: string) =>
    setItems((prev) => prev.filter((x) => x.id !== id));

  const clearCompare = () => {
    setItems([]);
    setModalOpen(false);
  };

  return (
    <CompareContext.Provider
      value={{
        items,
        modalOpen,
        isComparing,
        toggleCompare,
        removeCompare,
        clearCompare,
        openCompareModal: () => setModalOpen(true),
        closeCompareModal: () => setModalOpen(false),
      }}
    >
      {children}
    </CompareContext.Provider>
  );
};
