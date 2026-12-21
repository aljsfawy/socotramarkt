import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Headphones, MessageSquare, Store as StoreIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ChatWorkspace } from '../components/chat/ChatWorkspace';
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { PageTransition } from '../components/motion/MotionPrimitives';

type ChatModeTab = 'customer' | 'store' | 'admin';

export const MessagesPage: React.FC = () => {
  const { managedStores, canModerate } = useAuth();
  const [searchParams] = useSearchParams();
  const initialConv = searchParams.get('conv');
  const initialTab = (searchParams.get('mode') as ChatModeTab) || 'customer';

  const [modeTab, setModeTab] = useState<ChatModeTab>(
    initialTab === 'admin' && canModerate
      ? 'admin'
      : initialTab === 'store' && managedStores.length > 0
      ? 'store'
      : 'customer'
  );
  const [selectedStoreId, setSelectedStoreId] = useState(
    managedStores[0]?.id || ''
  );

  const availableTabs: {
    id: ChatModeTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'customer',
      label: 'محادثاتي كزبون',
      icon: <MessageSquare className="h-4 w-4" />,
    },
    ...(managedStores.length > 0
      ? [
          {
            id: 'store' as const,
            label: 'دردشات متجري',
            icon: <StoreIcon className="h-4 w-4" />,
          },
        ]
      : []),
    ...(canModerate
      ? [
          {
            id: 'admin' as const,
            label: 'دردشة إدارة المنصة',
            icon: <Headphones className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <PageTransition className="container-market py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#123D32] sm:text-3xl">
            مركز المحادثات الفورية
          </h1>
          <p className="mt-1 text-sm text-[#616E6A]">
            تواصل مباشرة وبشكل فوري داخل المنصة مع مدير سوق سقطرى أو أصحاب
            المتاجر والمكاتب العقارية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {availableTabs.length > 1 && (
            <AnimatedTabs
              layoutId="messages-mode-tabs"
              activeTab={modeTab}
              onChange={setModeTab}
              tabs={availableTabs}
            />
          )}

          {modeTab === 'store' && managedStores.length > 1 && (
            <select
              value={selectedStoreId || managedStores[0]?.id}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="input-field w-48"
            >
              {managedStores.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <ChatWorkspace
        mode={modeTab}
        storeId={
          modeTab === 'store'
            ? selectedStoreId || managedStores[0]?.id
            : undefined
        }
        initialConversationId={initialConv}
        heightClass="h-[640px]"
      />
    </PageTransition>
  );
};
