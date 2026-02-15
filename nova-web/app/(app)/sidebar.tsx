"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { uuid } from "@shared/lib/uuid";
import { usePanic } from "@shared/hooks/use-panic";
import { useMobileNavStore } from "@shared/stores/mobile-nav-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import { useChatStore } from "@shared/stores/chat-store";
import { chatHref } from "@shared/stores/chat-helpers";
import { CreateGroupModal } from "@features/groups/create-group-modal";
import { GlobalSearch, type SearchResult } from "@features/search/global-search";
import { AddContactModal } from "@features/search/add-contact-modal";
import { SidebarHeader } from "./sidebar-header";
import { SidebarChatList } from "./sidebar-chat-list";
import { SidebarTabBar } from "./sidebar-tab-bar";

export function Sidebar() {
  const [query, setQuery] = useState("");
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);

  const executePanic = usePanic();
  const router = useRouter();
  const { closeSidebar, sidebarCollapsed: collapsed } = useMobileNavStore();
  const addContact = useContactsStore((s) => s.addContact);
  const createGroup = useChatStore((s) => s.createGroup);

  const handleCreateGroup = useCallback(
    (groupName: string, members: string[]) => {
      const chatId = `grp_${uuid().slice(0, 8)}`;
      createGroup(chatId, groupName, members);
      router.push(chatHref(chatId));
      closeSidebar();
    },
    [createGroup, router, closeSidebar],
  );

  const handleSearchSelect = useCallback(
    (result: SearchResult) => {
      if (result.type === "contact" || result.type === "message") {
        router.push(chatHref(result.id));
        closeSidebar();
      }
    },
    [router, closeSidebar],
  );

  const handleAddContact = useCallback(
    (fp: string) => {
      addContact({
        fingerprint: fp,
        displayName: "",
        publicKey: "",
        addedAt: Date.now(),
        verified: false,
      });
      router.push(chatHref(fp));
      closeSidebar();
    },
    [addContact, router, closeSidebar],
  );

  return (
    <div className="flex flex-col h-full sidebar-glass">
      <SidebarHeader
        query={query}
        setQuery={setQuery}
        collapsed={collapsed}
        onSearchOpen={() => setSearchOpen(true)}
        onAddContact={() => setAddContactOpen(true)}
        onCreateGroup={() => setGroupModalOpen(true)}
        onCloseMobile={closeSidebar}
      />

      <SidebarChatList query={query} collapsed={collapsed} onNav={closeSidebar} />

      <SidebarTabBar collapsed={collapsed} onNav={closeSidebar} onPanic={executePanic} />

      <CreateGroupModal
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        onCreate={handleCreateGroup}
      />

      <GlobalSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={handleSearchSelect}
      />

      <AddContactModal
        open={addContactOpen}
        onClose={() => setAddContactOpen(false)}
        onAdd={handleAddContact}
      />
    </div>
  );
}
