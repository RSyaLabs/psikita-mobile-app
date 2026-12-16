import React, { useState } from "react";
import { TextInput } from "react-native";
import { Send, Paperclip } from "lucide-react-native";
import { Box, HStack, Pressable } from "@/components/ui";
import { haptics } from "@/utils/haptics";

import { chatDraftStore } from "@/features/consultation/chatDrafts";

export interface ChatInputBarProps {
  placeholder?: string;
  disabled?: boolean;
  draftKey?: string;
  onSendMessage: (text: string) => boolean | void | Promise<boolean | void>;
  onAttach?: () => void;
}

export function ChatInputBar({
  placeholder = "Tulis pesan...",
  disabled = false,
  draftKey,
  onSendMessage,
  onAttach,
}: ChatInputBarProps) {
  const [inputText, setInputText] = useState(() =>
    draftKey ? chatDraftStore.get(draftKey) ?? "" : "",
  );
  const [isSending, setIsSending] = useState(false);

  const handleChangeText = (text: string) => {
    setInputText(text);
    if (draftKey) {
      if (text) {
        chatDraftStore.set(draftKey, text);
      } else {
        chatDraftStore.delete(draftKey);
      }
    }
  };

  const sending = React.useRef(false);
  const handleSend = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || disabled || sending.current) return;
    sending.current = true;
    haptics.selection();
    setIsSending(true);
    try {
      const result = await onSendMessage(trimmed);
      if (result !== false) {
        setInputText("");
        if (draftKey) chatDraftStore.delete(draftKey);
      }
    } catch {
      // Preserve unsent input so the user can retry without retyping.
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  };

  return (
    <Box className="px-4 py-2.5 bg-card border-t border-border">
      <HStack space="xs" className="items-center">
        {onAttach && (
          <Pressable
            onPress={() => {
              haptics.light();
              onAttach();
            }}
            disabled={disabled || isSending}
            accessibilityRole="button"
            accessibilityLabel="Lampiran dokumen atau foto"
            className="w-11 h-11 items-center justify-center rounded-full border border-border bg-background active:bg-muted"
          >
            <Paperclip size={18} color="#75618E" />
          </Pressable>
        )}

        <TextInput
          value={inputText}
          onChangeText={handleChangeText}
          placeholder={placeholder}
          placeholderTextColor="#75618E"
          editable={!disabled && !isSending}
          multiline={false}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          accessibilityLabel="Tulis pesan"
          className="flex-1 h-[50px] bg-background border border-border rounded-full px-4 text-foreground text-base leading-normal"
        />

        <Pressable
          onPress={handleSend}
          disabled={disabled || isSending || !inputText.trim()}
          accessibilityRole="button"
          accessibilityLabel="Kirim pesan"
          className={`w-11 h-11 rounded-full items-center justify-center ${
            inputText.trim() && !disabled && !isSending
              ? "bg-primary active:opacity-90"
              : "bg-muted border border-border"
          }`}
        >
          <Send
            size={18}
            color={
              inputText.trim() && !disabled && !isSending
                ? "#FFFFFF"
                : "#75618E"
            }
          />
        </Pressable>
      </HStack>
    </Box>
  );
}
