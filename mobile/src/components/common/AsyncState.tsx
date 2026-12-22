import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import {
  Box,
  Button,
  ButtonText,
  Card,
  Heading,
  Pressable,
  Spinner,
  ScrollView,
  Text,
  VStack,
} from "@/components/ui";

type StateRole = "progressbar" | "summary" | "alert";

interface AsyncStateProps {
  label?: string;
  description?: string;
  testID?: string;
  className?: string;
  actionLabel?: string;
  onAction?: () => void;
  fullScreen?: boolean;
  onBack?: () => void;
}

interface ErrorStateProps extends AsyncStateProps {
  errorLabel?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

interface StateShellProps extends AsyncStateProps {
  label: string;
  role: StateRole;
  busy?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}

function StateShell({
  label,
  description,
  testID,
  className = "",
  role,
  busy = false,
  action,
  fullScreen = false,
  onBack,
  children,
}: StateShellProps) {
  const stack = (
    <VStack space="sm" className={fullScreen ? "w-full max-w-[480px] self-center" : undefined}>
      <Card
        testID={testID}
        accessible
        accessibilityRole={role}
        accessibilityLabel={label}
        accessibilityHint={description}
        accessibilityState={busy ? { busy: true } : undefined}
        accessibilityLiveRegion={role === "alert" ? "assertive" : "polite"}
        className={`items-center justify-center gap-2 rounded-lg border border-border bg-card p-6 ${className}`}
      >
        {children}
      </Card>
      {action}
    </VStack>
  );

  if (!fullScreen) {
    return stack;
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {onBack ? (
        <Box className="px-5 py-3 border-b border-border bg-card flex-row items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={onBack}
            className="w-10 h-10 rounded-xl border border-border/80 bg-card items-center justify-center"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <ArrowLeft size={20} color="#262130" />
          </Pressable>
        </Box>
      ) : null}
      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }}>
        {stack}
      </ScrollView>
    </SafeAreaView>
  );
}

export function LoadingState({
  label = "Memuat data",
  description,
  testID,
  className,
  fullScreen,
  onBack,
}: AsyncStateProps) {
  return (
    <StateShell
      label={label}
      description={description}
      testID={testID}
      className={className}
      role="progressbar"
      busy
      fullScreen={fullScreen}
      onBack={onBack}
    >
      <Spinner size="large" className="text-primary" aria-label={label} />
      <Heading level={2} size="sm" bold className="text-center text-foreground">
        {label}
      </Heading>
      {description ? (
        <Text size="sm" className="text-center text-muted-foreground">
          {description}
        </Text>
      ) : null}
    </StateShell>
  );
}

export function EmptyState({
  label = "Belum ada data",
  description,
  testID,
  className,
  actionLabel,
  onAction,
  fullScreen,
  onBack,
}: AsyncStateProps) {
  const action =
    actionLabel && onAction ? (
      <Button
        size={fullScreen ? "lg" : "sm"}
        variant={fullScreen ? "default" : "outline"}
        onPress={onAction}
        accessibilityLabel={actionLabel}
        className={fullScreen ? "w-full h-auto min-h-[48px] py-3 rounded-xl bg-primary" : "self-center min-h-[48px]"}
      >
        <ButtonText className={fullScreen ? "text-white text-center" : undefined}>{actionLabel}</ButtonText>
      </Button>
    ) : null;

  return (
    <StateShell
      label={label}
      description={description}
      testID={testID}
      className={className}
      role="summary"
      action={action}
      fullScreen={fullScreen}
      onBack={onBack}
    >
      <Heading level={2} size="sm" bold className="text-center text-foreground">
        {label}
      </Heading>
      {description ? (
        <Text size="sm" className="text-center text-muted-foreground">
          {description}
        </Text>
      ) : null}
    </StateShell>
  );
}

export function ErrorState({
  label,
  errorLabel,
  description,
  onRetry,
  retryLabel = "Coba lagi",
  testID,
  className,
  fullScreen,
  onBack,
}: ErrorStateProps) {
  const resolvedLabel = errorLabel ?? label ?? "Terjadi kendala";
  const action = onRetry ? (
    <Button
      size={fullScreen ? "lg" : "sm"}
      variant={fullScreen ? "default" : "outline"}
      onPress={onRetry}
      accessibilityLabel={retryLabel}
      className={fullScreen ? "w-full h-auto min-h-[48px] py-3 rounded-xl bg-primary" : "self-center min-h-[48px]"}
    >
      <ButtonText className={fullScreen ? "text-white text-center" : undefined}>{retryLabel}</ButtonText>
    </Button>
  ) : null;

  return (
    <StateShell
      label={resolvedLabel}
      description={description}
      testID={testID}
      className={className}
      role="alert"
      action={action}
      fullScreen={fullScreen}
      onBack={onBack}
    >
      <Heading
        level={2}
        size="sm"
        bold
        className="text-center text-destructive"
      >
        {resolvedLabel}
      </Heading>
      {description ? (
        <Text size="sm" className="text-center text-muted-foreground">
          {description}
        </Text>
      ) : null}
    </StateShell>
  );
}

export function UnavailableState({
  label = "Fitur belum tersedia",
  description,
  testID,
  className,
  fullScreen,
  onBack,
}: AsyncStateProps) {
  return (
    <StateShell
      label={label}
      description={description}
      testID={testID}
      className={className}
      role="alert"
      fullScreen={fullScreen}
      onBack={onBack}
    >
      <Heading level={2} size="sm" bold className="text-center text-foreground">
        {label}
      </Heading>
      {description ? (
        <Text size="sm" className="text-center text-muted-foreground">
          {description}
        </Text>
      ) : null}
    </StateShell>
  );
}
