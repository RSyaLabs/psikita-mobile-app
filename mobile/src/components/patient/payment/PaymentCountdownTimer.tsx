import React, { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react-native";
import { Box, Text, HStack, Badge, BadgeText } from "@/components/ui";

export interface PaymentCountdownTimerProps {
  deadlineText?: string;
  deadlineMs?: number;
  onExpire?: () => void;
}

export function PaymentCountdownTimer({
  deadlineText = "-",
  deadlineMs,
  onExpire,
}: PaymentCountdownTimerProps) {
  const [now, setNow] = useState(Date.now);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const expired = useRef<number>();
  useEffect(() => {
    if (deadlineMs == null || !Number.isFinite(deadlineMs)) return;
    let timer: ReturnType<typeof setTimeout>;
    function tick(deadline: number) {
      const time = Date.now();
      setNow(time);
      if (time < deadline) {
        timer = setTimeout(() => tick(deadline), Math.min(1000, deadline - time));
      } else if (expired.current !== deadline) {
        expired.current = deadline;
        onExpireRef.current?.();
      }
    }
    tick(deadlineMs);
    return () => clearTimeout(timer);
  }, [deadlineMs]);

  if (deadlineMs == null || !Number.isFinite(deadlineMs)) return null;
  const secondsRemaining = Math.max(0, Math.ceil((deadlineMs - now) / 1000));
  const hours = Math.floor(secondsRemaining / 3600);
  const minutes = Math.floor((secondsRemaining % 3600) / 60);
  const seconds = secondsRemaining % 60;

  const formattedHours = String(hours).padStart(2, "0");
  const formattedMinutes = String(minutes).padStart(2, "0");
  const formattedSeconds = String(seconds).padStart(2, "0");

  const formattedTimer = `${formattedHours}:${formattedMinutes}:${formattedSeconds}`;

  return (
    <Box className="border border-border bg-card rounded-2xl p-3.5 flex-row items-center justify-between">
      <HStack space="xs" className="items-center flex-1 mr-2">
        <Clock size={16} color="#75618E" />
        <Text size="sm" className="text-foreground font-medium">
          Bayar sebelum {deadlineText}
        </Text>
      </HStack>
      <Badge
        variant="outline"
        className="bg-muted px-2.5 py-1 rounded-full border border-border"
      >
        <BadgeText className="text-sm font-bold text-foreground">
          Sisa {formattedTimer}
        </BadgeText>
      </Badge>
    </Box>
  );
}
