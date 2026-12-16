import React from "react";
import { Pressable, Text } from "@/components/ui";
import { NotificationSettingsView } from "@/components/patient/notifications/NotificationSettingsView";

export interface PractitionerSettingsViewProps {
  onBack: () => void;
  onDeleteAccount?: () => void;
}

export function PractitionerSettingsView({ onBack, onDeleteAccount }: PractitionerSettingsViewProps) {
  return (
    <NotificationSettingsView onBack={onBack} practitioner>
      {onDeleteAccount && (
        <Pressable accessibilityRole="button" className="p-4 border border-destructive rounded-xl"
          onPress={onDeleteAccount}>
          <Text bold className="text-destructive">Hapus Akun</Text>
        </Pressable>
      )}
    </NotificationSettingsView>
  );
}
