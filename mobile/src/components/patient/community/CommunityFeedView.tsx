import { CommunityHelp } from "./CommunityHelp";
import { postAuthor } from "./postAuthor";
import React from "react";
import { Box, Text, Heading, VStack, HStack, Pressable, ScrollView } from "@/components/ui";
import { Plus } from "lucide-react-native";
import { PostDto } from "@/api/community.service";
import { haptics } from "@/utils/haptics";
import { formatCommunityDate } from "./formatCommunityDate";

interface CommunityFeedViewProps {
  posts: PostDto[];
  isLoading?: boolean;
  activeFilter?: "semua" | "postinganmu";
  onFilterChange?: (filter: "semua" | "postinganmu") => void;
  onSelectPost: (post: PostDto) => void;
  onCreatePost: () => void;
  onOpenCrisis: () => void;
  onRefresh?: () => void;
}

export function CommunityFeedView({
  posts,
  isLoading,
  activeFilter = "semua",
  onFilterChange,
  onSelectPost,
  onCreatePost,
  onOpenCrisis,
  onRefresh,
}: CommunityFeedViewProps) {
  const displayPosts = posts ?? [];

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 132 }}
      showsVerticalScrollIndicator={false}
    >
      <VStack space="md" className="max-w-[640px] w-full self-center">
        {/* Header (Screen 57 · FD1) */}
        <HStack className="items-start justify-between gap-2 pt-2">
          <VStack space="xs" className="flex-1">
            <Heading size="xl" bold className="text-foreground text-2xl">
              Komunitas
            </Heading>
          </VStack>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buat posting baru"
            onPress={() => {
              haptics.medium();
              onCreatePost();
            }}
            className="flex-row items-center justify-center gap-1.5 min-h-[48px] px-4 rounded-full bg-primary border-[1.5px] border-primary active:opacity-80"
          >
            <Plus size={16} color="#FFFFFF" />
            <Text size="sm" className="text-sm font-semibold text-white">
              Posting
            </Text>
          </Pressable>
        </HStack>

        {/* Filter Pills */}
        <HStack space="xs" className="gap-2 flex-wrap">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tampilkan semua posting"
            onPress={() => {
              haptics.selection();
              onFilterChange?.("semua");
            }}
            className={`min-h-[48px] px-4 rounded-full items-center justify-center ${
              activeFilter === "semua"
                ? "bg-[#EEEEEE] border-2 border-foreground"
                : "bg-card border-[1.5px] border-border"
            }`}
          >
            <Text
              size="sm"
              className={`text-sm ${
              activeFilter === "semua"
                  ? "font-bold text-foreground"
                  : "font-semibold text-muted-foreground"
              }`}
            >
              Semua
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tampilkan postingan saya"
            onPress={() => {
              haptics.selection();
              onFilterChange?.("postinganmu");
            }}
            className={`min-h-[48px] px-4 rounded-full items-center justify-center ${
              activeFilter === "postinganmu"
                ? "bg-[#EEEEEE] border-2 border-foreground"
                : "bg-card border-[1.5px] border-border"
            }`}
          >
            <Text
              size="sm"
              className={`text-sm ${
              activeFilter === "postinganmu"
                  ? "font-bold text-foreground"
                  : "font-semibold text-muted-foreground"
              }`}
            >
              Postingan Anda
            </Text>
          </Pressable>
        </HStack>

        <VStack>
          <Text size="sm" className="text-muted-foreground">
            Cerita pengguna tidak menggantikan konsultasi.
          </Text>
          <CommunityHelp onPress={onOpenCrisis} />
        </VStack>
        {isLoading && !displayPosts.length && <Text accessibilityLiveRegion="polite">Memuat posting…</Text>}

        {/* Post List */}
        <VStack space="sm" className="gap-3">
          {displayPosts.map((post) => {
            const author = postAuthor(post);
            const categoryLabel = (post.category || "PENGALAMAN").toUpperCase();

            return (
              <Pressable
                key={post.id}
                accessibilityRole="button"
                accessibilityLabel={`Posting dari ${author}`}
                onPress={() => {
                  haptics.light();
                  onSelectPost(post);
                }}
                className="bg-card border-[1.5px] border-border rounded-2xl p-4 active:border-primary"
              >
                {/* Author Info & Category Badge */}
                <HStack className="items-center justify-between flex-wrap gap-2 mb-2.5">
                  <HStack className="items-center gap-2.5 flex-1 min-w-[128px]">
                    <Box className="w-8 h-8 rounded-full border-[1.5px] border-dashed border-[#555555] bg-muted/30 items-center justify-center">
                      <Text size="sm" bold className="text-sm text-foreground">
                        {author.charAt(0).toUpperCase()}
                      </Text>
                    </Box>
                    <VStack className="flex-1">
                      <Text size="sm" bold className="text-sm text-foreground" numberOfLines={1}>
                        {author}
                      </Text>
                      <Text size="sm" className="text-sm text-muted-foreground">
                        {formatCommunityDate(post.createdAt)}
                      </Text>
                    </VStack>
                  </HStack>
                  <Box className="border-[1.5px] border-[#333333] rounded-xl px-2.5 py-0.5 bg-background">
                    <Text size="sm" bold className="text-sm text-foreground font-bold tracking-wider">
                      {categoryLabel}
                    </Text>
                  </Box>
                </HStack>

                {/* Post Body (Max 280 Chars) */}
                <Text size="sm" className="text-sm text-foreground leading-relaxed mb-3">
                  {post.content}
                </Text>

                {/* Footer Action */}
                <HStack className="items-center justify-between border-t border-border/40 pt-2.5">
                  <Text size="sm" className="text-sm font-semibold text-muted-foreground">
                    Lihat balasan ›
                  </Text>
                </HStack>
              </Pressable>
            );
          })}
        </VStack>

        {onRefresh && displayPosts.length > 0 && (
          <Pressable accessibilityRole="button" onPress={onRefresh}
            className="min-h-[48px] items-center justify-center rounded-xl border border-border">
            <Text bold className="text-primary">Perbarui posting</Text>
          </Pressable>
        )}
      </VStack>
    </ScrollView>
  );
}
