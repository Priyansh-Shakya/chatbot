import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/core/auth/AuthProvider";
import { chatsRepo } from "../data/chatsRepository";
import { DEFAULT_CHAT_SETTINGS, type Chat, type ChatUpdate } from "../domain/types";

export function useChats(limit = 20) {
  const { userId } = useAuth();
  return useInfiniteQuery({
    queryKey: ["chats", userId, limit],
    enabled: !!userId,
    queryFn: ({ pageParam }) => chatsRepo.list(limit, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export function useCreateChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: chatsRepo.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chats"] }),
  });
}

export function useChat(id: string) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ["chat", userId, id],
    enabled: !!userId,
    queryFn: () => chatsRepo.get(id),
    retry: false,
  });
}

/** Optimistic: settings toggles feel instant, and roll back if the server refuses. */
export function useUpdateChat(id: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ["chat", userId, id];
  return useMutation({
    mutationFn: (body: ChatUpdate) => chatsRepo.update(id, body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Chat>(key);
      if (prev) {
        const { settings, ...rest } = body;
        qc.setQueryData<Chat>(key, {
          ...prev,
          ...rest,
          settings: { ...(prev.settings ?? DEFAULT_CHAT_SETTINGS), ...settings },
        });
      }
      return { prev };
    },
    onError: (_e, _b, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSuccess: (chat) => qc.setQueryData(key, chat),
    onSettled: () => qc.invalidateQueries({ queryKey: ["chats"] }),
  });
}

export function useDeleteChat(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => chatsRepo.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["chats"] }),
  });
}
