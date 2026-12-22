import { patientDestination } from "@/features/notifications/patientDestination";
import React from "react";
import { Alert } from "react-native";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { NotificationListView, NotificationSettingsView } from "@/components/patient/notifications";
import { loadInbox, markRead } from "@/features/notifications/service";
import { useAuth } from "@/hooks/useAuth";
import { safeNavigateBack } from "@/utils/navigation";
import { ROUTES } from "@/constants/routes";

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const settings = view === "settings";
  const inbox = useInfiniteQuery({
    queryKey: ["inbox", user?.id],
    enabled: !!user?.id && !settings,
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) => loadInbox(pageParam, signal),
    getNextPageParam: page => page.nextCursor || undefined,
    retry: false,
  });
  const read = useMutation({
    mutationFn: markRead,
    onSuccess: () => inbox.refetch(),
    onError: () => Alert.alert("Notifikasi belum ditandai dibaca", "Silakan coba lagi."),
  });
  const rows = inbox.data?.pages.flatMap(page => page.items) ?? [];
  const unique = [...new Map(rows.map(row => [row.id, row])).values()];
  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      {settings ? (
        <NotificationSettingsView onBack={() => safeNavigateBack(router, ROUTES.PATIENT.NOTIFICATIONS)} />
      ) : (
        <NotificationListView
          items={unique.map(row => ({
            id: row.id, title: row.title, subtitle: row.body,
            category: row.readAt ? "SEBELUMNYA" : "BARU",
          }))}
          unreadCount={inbox.data?.pages[0]?.unreadCount}
          loading={inbox.isFetching}
          isUnavailable={inbox.isError}
          nextPageError={inbox.isFetchNextPageError}
          onRefresh={() => void inbox.refetch()}
          onMore={inbox.hasNextPage ? () => void inbox.fetchNextPage() : undefined}
          onBack={() => safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD)}
          onOpenSettings={() => router.push({ pathname: ROUTES.PATIENT.NOTIFICATIONS, params: { view: "settings" } })}
          onSelectNotification={item => {
            const row = unique.find(entry => entry.id === item.id);
            const target = row && patientDestination(row);
            Alert.alert(item.title, item.subtitle, target ? [
              { text: "Tutup", style: "cancel" },
              { text: target.label, onPress: () => router.push(target.href) },
            ] : undefined);
            if (item.category === "BARU") read.mutate(item.id);
          }}
        />
      )}
    </SafeAreaView>
  );
}
