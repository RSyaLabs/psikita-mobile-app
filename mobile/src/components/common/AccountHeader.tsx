import type { ReactNode } from "react";
import { Avatar, AvatarFallbackText, AvatarImage, HStack, Text, VStack } from "@/components/ui";
import { getInitials } from "@/utils/format";

interface Props {
  name: string;
  subtitle?: string;
  avatarUrl?: string | null;
  children?: ReactNode;
}

export function AccountHeader({ name, subtitle, avatarUrl, children }: Props) {
  return (
    <HStack space="md" className="items-center py-2">
      <Avatar className="w-16 h-16 rounded-full border-2 border-primary/20 bg-primary/10 items-center justify-center">
        {avatarUrl ? (
          <AvatarImage source={{ uri: avatarUrl }} alt={name} />
        ) : (
          <AvatarFallbackText className="text-xl font-bold text-primary">{getInitials(name) || "P"}</AvatarFallbackText>
        )}
      </Avatar>
      <VStack className="flex-1 min-w-0">
        <Text size="xl" bold className="text-foreground leading-tight">{name}</Text>
        {!!subtitle && <Text size="sm" className="text-muted-foreground font-medium mt-0.5">{subtitle}</Text>}
        {children}
      </VStack>
    </HStack>
  );
}
