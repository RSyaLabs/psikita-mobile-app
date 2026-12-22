import { EnglishLegalLinks } from "@/features/auth/registration/EnglishLegalLinks";
import React from "react";
import { View, Image, ActivityIndicator, Alert, Linking } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Text, Heading, VStack, HStack, Box, Button, ButtonText, ScrollView, Pressable } from "@/components/ui";
import { useAuth, getHomeRouteForRole } from "@/hooks/useAuth";
import { ROUTES } from "@/constants/routes";
import { colors } from "@/theme/colors";
import { WEB_BASE_URL } from "@/api/client";
import { haptics } from "@/utils/haptics";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight } from "lucide-react-native";

export default function IndexGatewayScreen() {
  const router = useRouter();
  const { status, user, isAuthenticated } = useAuth();


  const openUrl = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => Alert.alert("Tautan gagal dibuka", "Coba lagi."));
  };

  if (status === "loading") {
    return (
      <View
        className="flex-1 items-center justify-center bg-background px-6"
        style={{ backgroundColor: colors.sera.cream }}
      >
        <VStack space="lg" className="items-center">
          <Box className="w-24 h-24 rounded-3xl overflow-hidden items-center justify-center bg-card border border-border">
            <Image
              source={require("../assets/icon.png")}
              style={{ width: 76, height: 76 }}
              resizeMode="contain"
            />
          </Box>
          <VStack space="sm" className="items-center justify-center flex-wrap">
            <Heading size="2xl" bold className="text-foreground tracking-tight">
              SeraPhany
            </Heading>
            <Text size="sm" className="text-muted-foreground text-center">
              Ruang untuk bercerita
            </Text>
          </VStack>
          <Box className="mt-4 flex-row items-center gap-2">
            <ActivityIndicator size="small" color={colors.sera.purple} />
            <Text size="sm" className="text-muted-foreground">
              Menyiapkan ruang aman...
            </Text>
          </Box>
        </VStack>
      </View>
    );
  }

  if (isAuthenticated && user) {
    const targetRoute = getHomeRouteForRole(user.role);
    return <Redirect href={targetRoute as any} />;
  }

  // Screen 2: MS1 · Halaman awal (1:1 Wireframe Layout)
  return (
    <SafeAreaView className="flex-1 bg-[#FAF8F5]">
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 22,
          paddingTop: 20,
          paddingBottom: 28,
          flexGrow: 1,
          justifyContent: "space-between",
        }}
        showsVerticalScrollIndicator={false}
      >
        <Box className="w-full max-w-[440px] self-center">
          {/* MS1 Top Brand Row */}
          <HStack space="sm" className="items-center mb-6">
            <Box className="w-11 h-11 rounded-2xl overflow-hidden items-center justify-center bg-white border border-[#E5E0D8]">
              <Image
                source={require("../assets/icon.png")}
                style={{ width: 34, height: 34 }}
                resizeMode="contain"
              />
            </Box>
            <Heading size="xl" bold className="text-[#262130] tracking-tight">
              SeraPhany
            </Heading>
          </HStack>

          {/* MS1 Value Proposition */}
          <VStack space="sm" className="mb-6">
            <Heading size="2xl" bold className="text-[#262130] tracking-tight leading-tight">
              Ruang untuk bercerita
            </Heading>
          </VStack>

          {/* MS1 Primary & Secondary CTAs */}
          <VStack space="sm" className="gap-3">
            <Button
              size="lg"
              className="w-full min-h-[52px] h-auto py-3 bg-[#4A3B6B] rounded-xl flex-row items-center justify-center"
              onPress={() => {
                haptics.medium();
                router.push({ pathname: ROUTES.AUTH.LOGIN, params: { redirect: "consultation" } });
              }}
            >
              <ButtonText className="text-white font-bold text-base mr-2 shrink text-center">
                Masuk untuk konsultasi
              </ButtonText>
              <ArrowRight size={18} color="#FFFFFF" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="w-full min-h-[52px] h-auto py-3 border-[1.5px] border-[#DDD7CF] bg-white rounded-xl items-center justify-center"
              onPress={() => {
                haptics.light();
                router.push({
                  pathname: ROUTES.AUTH.LOGIN,
                  params: { redirect: ROUTES.PATIENT.SELF_SCREENING },
                });
              }}
            >
              <ButtonText className="text-[#262130] font-semibold text-base">
                Masuk untuk tes mandiri
              </ButtonText>
            </Button>

            <HStack space="sm" className="items-center justify-center flex-wrap pt-2">
              <Text size="sm" className="text-[#555060]">
                Belum punya akun?
              </Text>
              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push(ROUTES.AUTH.REGISTER);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text size="sm" bold className="text-[#4A3B6B] underline">
                  Daftar Pasien Baru
                </Text>
              </Pressable>
            </HStack>
            <Pressable accessibilityRole="button" onPress={() => router.push(ROUTES.AUTH.LOGIN)}
              className="min-h-[48px] items-center justify-center">
              <Text size="sm" bold className="text-primary">Masuk sebagai praktisi</Text>
            </Pressable>
          </VStack>
        </Box>

        {/* MS1 Dashed Divider + Legal Footer */}
        <VStack
          space="sm"
          className="w-full max-w-[440px] self-center items-center border-t border-dashed border-[#D6CFC7] pt-4 mt-8"
        >
          <HStack space="sm" className="items-center justify-center flex-wrap">
            <Text
              size="sm"
              onPress={() => openUrl(`${WEB_BASE_URL}/syarat-layanan`)}
              className="text-[#262130] underline"
            >
              Syarat Layanan
            </Text>
            <Text size="sm" className="text-[#75618E]">•</Text>
            <Text
              size="sm"
              onPress={() => openUrl(`${WEB_BASE_URL}/kebijakan-privasi`)}
              className="text-[#262130] underline"
            >
              Kebijakan Privasi
            </Text>
          </HStack>
          <EnglishLegalLinks openUrl={openUrl} />
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
