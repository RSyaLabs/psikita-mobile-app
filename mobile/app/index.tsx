import React from "react";
import { View, Image, ActivityIndicator, Linking } from "react-native";
import { Redirect, useRouter, useLocalSearchParams } from "expo-router";
import { Text, Heading, VStack, HStack, Box, Button, ButtonText, ScrollView, Pressable } from "@/components/ui";
import { useAuth, getHomeRouteForRole } from "@/hooks/useAuth";
import { ROUTES } from "@/constants/routes";
import { colors } from "@/theme/colors";
import { WEB_BASE_URL } from "@/api/client";
import { haptics } from "@/utils/haptics";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, ShieldCheck, HeartHandshake, Stethoscope } from "lucide-react-native";

export default function IndexGatewayScreen() {
  const router = useRouter();
  const { preview, guest, view } = useLocalSearchParams<{
    preview?: string;
    guest?: string;
    view?: string;
  }>();
  const { status, user, isAuthenticated } = useAuth();

  const isPublicPreview = Boolean(__DEV__) || preview === "true" || guest === "true";

  const openUrl = (url: string) => {
    haptics.light();
    Linking.openURL(url).catch(() => {});
  };

  // Screen 1: Peta Alur Sebab-Akibat
  if (isPublicPreview && view === "peta") {
    return (
      <SafeAreaView className="flex-1 bg-[#FAF8F5]">
        <ScrollView className="flex-1 px-5 py-4">
          <VStack space="md" className="pb-10">
            <Box className="border-b border-[#EBE7E0] pb-3">
              <Heading size="xl" bold className="text-[#262130]">
                Peta Alur Sebab-Akibat
              </Heading>
              <Text size="sm" className="text-[#75618E] mt-1">
                Arsitektur & alur end-to-end layanan kesehatan jiwa SeraPhany
              </Text>
            </Box>

            <VStack space="sm">
              <Box className="p-4 rounded-xl bg-white border border-[#EBE7E0] shadow-sm">
                <HStack space="sm" className="items-center">
                  <ShieldCheck size={20} color="#4A3B6B" />
                  <Heading size="md" className="text-[#262130] font-bold">
                    1. Autentikasi & Verifikasi Identitas
                  </Heading>
                </HStack>
                <Text size="sm" className="text-[#555060] mt-1">
                  Pendaftaran akun aman, verifikasi OTP, & verifikasi identitas e-KTP untuk perlindungan rekam medis.
                </Text>
              </Box>

              <Box className="p-4 rounded-xl bg-white border border-[#EBE7E0] shadow-sm">
                <HStack space="sm" className="items-center">
                  <HeartHandshake size={20} color="#4A3B6B" />
                  <Heading size="md" className="text-[#262130] font-bold">
                    2. Triase Klinis & Matching
                  </Heading>
                </HStack>
                <Text size="sm" className="text-[#555060] mt-1">
                  Skrining cepat PHQ-9 & GAD-7, alur krisis darurat, matching otomatis ke psikolog tersertifikasi.
                </Text>
              </Box>

              <Box className="p-4 rounded-xl bg-white border border-[#EBE7E0] shadow-sm">
                <HStack space="sm" className="items-center">
                  <Stethoscope size={20} color="#4A3B6B" />
                  <Heading size="md" className="text-[#262130] font-bold">
                    3. Konsultasi & Portal Praktisi
                  </Heading>
                </HStack>
                <Text size="sm" className="text-[#555060] mt-1">
                  Ruang sesi terenkripsi, war room penawaran kasus, perpanjangan waktu, & diagnosis care plan.
                </Text>
              </Box>
            </VStack>

            <Button
              className="w-full bg-[#4A3B6B] rounded-xl py-3.5 mt-2"
              onPress={() => router.push(ROUTES.AUTH.LOGIN as any)}
            >
              <ButtonText className="text-white font-semibold text-center text-base">
                Lanjut ke Halaman Masuk
              </ButtonText>
            </Button>
          </VStack>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!isPublicPreview && status === "loading") {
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
          <VStack space="sm" className="items-center">
            <Heading size="2xl" bold className="text-foreground tracking-tight">
              SeraPhany
            </Heading>
            <Text size="sm" className="text-muted-foreground text-center">
              Ruang aman untuk bercerita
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

  if (!isPublicPreview && isAuthenticated && user) {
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

          {/* MS1 Hero Illustration Card */}
          <Box className="w-full rounded-2xl border border-[#DDD7CF] bg-white p-5 mb-6 items-center justify-center">
            <Box className="w-20 h-20 rounded-2xl bg-[#4A3B6B]/10 items-center justify-center mb-3">
              <Image
                source={require("../assets/icon.png")}
                style={{ width: 56, height: 56 }}
                resizeMode="contain"
              />
            </Box>
            <HStack space="sm" className="items-center justify-center flex-wrap gap-2">
              <Box className="px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E5E0D8] flex-row items-center gap-1.5">
                <ShieldCheck size={14} color="#4A3B6B" />
                <Text size="sm" className="text-[#262130] font-medium">
                  Privat & Terenkripsi
                </Text>
              </Box>
              <Box className="px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#E5E0D8] flex-row items-center gap-1.5">
                <HeartHandshake size={14} color="#4A3B6B" />
                <Text size="sm" className="text-[#262130] font-medium">
                  Psikolog Berizin
                </Text>
              </Box>
            </HStack>
          </Box>

          {/* MS1 Value Proposition */}
          <VStack space="sm" className="mb-6">
            <Heading size="2xl" bold className="text-[#262130] tracking-tight leading-tight">
              Ruang aman untuk bercerita
            </Heading>
            <Text size="md" className="text-[#555060] leading-relaxed">
              Kenali kondisimu, temukan psikolog atau psikiater yang sesuai, dan mulai sesi konsultasi dengan tenang.
            </Text>
          </VStack>

          {/* MS1 Primary & Secondary CTAs */}
          <VStack space="sm" className="gap-3">
            <Button
              size="lg"
              className="w-full h-[52px] bg-[#4A3B6B] rounded-xl flex-row items-center justify-center"
              onPress={() => {
                haptics.medium();
                router.push({
                  pathname: ROUTES.PATIENT.TRIAGE,
                  params: { guest: "true" },
                } as any);
              }}
            >
              <ButtonText className="text-white font-bold text-base mr-2">
                Cari Tahu Kondisimu
              </ButtonText>
              <ArrowRight size={18} color="#FFFFFF" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="w-full h-[52px] border-[1.5px] border-[#DDD7CF] bg-white rounded-xl items-center justify-center"
              onPress={() => {
                haptics.light();
                router.push(ROUTES.AUTH.LOGIN as any);
              }}
            >
              <ButtonText className="text-[#262130] font-semibold text-base">
                Masuk dengan Akun
              </ButtonText>
            </Button>

            <HStack space="sm" className="items-center justify-center pt-2">
              <Text size="sm" className="text-[#555060]">
                Belum punya akun?
              </Text>
              <Pressable
                onPress={() => {
                  haptics.light();
                  router.push(ROUTES.AUTH.REGISTER as any);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text size="sm" bold className="text-[#4A3B6B] underline">
                  Daftar Pasien Baru
                </Text>
              </Pressable>
            </HStack>
          </VStack>
        </Box>

        {/* MS1 Dashed Divider + Legal Footer */}
        <VStack
          space="sm"
          className="w-full max-w-[440px] self-center items-center border-t border-dashed border-[#D6CFC7] pt-4 mt-8"
        >
          <HStack space="sm" className="items-center">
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
          <HStack space="sm" className="items-center">
            <Text size="sm" className="text-[#75618E]">English:</Text>
            <Text
              size="sm"
              onPress={() => openUrl(`${WEB_BASE_URL}/en/terms-of-service`)}
              className="text-[#555060] underline"
            >
              Terms of Service
            </Text>
            <Text size="sm" className="text-[#75618E]">•</Text>
            <Text
              size="sm"
              onPress={() => openUrl(`${WEB_BASE_URL}/en/privacy-policy`)}
              className="text-[#555060] underline"
            >
              Privacy Policy
            </Text>
          </HStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
