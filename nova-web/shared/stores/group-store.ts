"use client";

import { create } from "zustand";
import { api, type GroupDTO, type GroupMemberDTO } from "@shared/lib/api";

interface GroupState {
  groups: Map<string, GroupDTO>;
  members: Map<string, GroupMemberDTO[]>;
  loading: boolean;

  loadGroups: () => Promise<void>;
  createGroup: (name: string, description: string, members: string[]) => Promise<GroupDTO>;
  deleteGroup: (groupId: string) => Promise<void>;
  loadMembers: (groupId: string) => Promise<void>;
  addMember: (groupId: string, fingerprint: string) => Promise<void>;
  removeMember: (groupId: string, fingerprint: string) => Promise<void>;
  leaveGroup: (groupId: string) => Promise<void>;
  createInvite: (groupId: string, includeHistory: boolean, historyCount?: number) => Promise<string>;
  joinByInvite: (inviteId: string) => Promise<GroupDTO>;
}

export const useGroupStore = create<GroupState>()((set, get) => ({
  groups: new Map(),
  members: new Map(),
  loading: false,

  loadGroups: async () => {
    set({ loading: true });
    try {
      const { groups } = await api.group.list(200);
      const map = new Map<string, GroupDTO>();
      for (const g of groups ?? []) {
        map.set(g.groupId, g);
      }
      set({ groups: map });
    } finally {
      set({ loading: false });
    }
  },

  createGroup: async (name, description, memberFps) => {
    const group = await api.group.create(name, description, 200, memberFps);
    set((state) => {
      const next = new Map(state.groups);
      next.set(group.groupId, group);
      return { groups: next };
    });
    return group;
  },

  deleteGroup: async (groupId) => {
    await api.group.remove(groupId);
    set((state) => {
      const next = new Map(state.groups);
      next.delete(groupId);
      const members = new Map(state.members);
      members.delete(groupId);
      return { groups: next, members };
    });
  },

  loadMembers: async (groupId) => {
    const { members } = await api.group.getMembers(groupId);
    set((state) => {
      const next = new Map(state.members);
      next.set(groupId, members ?? []);
      return { members: next };
    });
  },

  addMember: async (groupId, fingerprint) => {
    await api.group.addMember(groupId, fingerprint);
    await get().loadMembers(groupId);
  },

  removeMember: async (groupId, fingerprint) => {
    await api.group.removeMember(groupId, fingerprint);
    set((state) => {
      const next = new Map(state.members);
      const current = next.get(groupId) ?? [];
      next.set(groupId, current.filter((m) => m.fingerprint !== fingerprint));
      return { members: next };
    });
  },

  leaveGroup: async (groupId) => {
    await api.group.leave(groupId);
    set((state) => {
      const next = new Map(state.groups);
      next.delete(groupId);
      return { groups: next };
    });
  },

  createInvite: async (groupId, includeHistory, historyCount = 100) => {
    const invite = await api.group.createInvite(groupId, includeHistory, historyCount);
    return invite.inviteId;
  },

  joinByInvite: async (inviteId) => {
    const group = await api.group.joinByInvite(inviteId);
    set((state) => {
      const next = new Map(state.groups);
      next.set(group.groupId, group);
      return { groups: next };
    });
    return group;
  },
}));
