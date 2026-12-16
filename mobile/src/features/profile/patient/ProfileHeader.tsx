import { Image as RNImage, Animated } from "react-native";
import { Edit3 } from "lucide-react-native";
import { getInitials } from "@/utils/format";
import { haptics } from "@/utils/haptics";
import { ROUTES } from "@/constants/routes";
import {
  Box,
  Text,
  Heading,
  VStack,
  HStack,
  Pressable,
  Avatar,
  AvatarImage,
  AvatarFallbackText,
} from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";
import type { usePatientAccount } from "./usePatientAccount";

export function ProfileHeader({
  router,
  avatarData,
  scrollY,
  patientName,
  patientEmail,
  PROFILE_HEADER_MAX_HEIGHT,
  PROFILE_HEADER_MIN_HEIGHT,
  PROFILE_HEADER_SCROLL_DISTANCE,
}: Pick<ReturnType<typeof usePatientAccount>,
  "router" | "avatarData" | "scrollY" | "patientName" | "patientEmail" | "PROFILE_HEADER_MAX_HEIGHT" | "PROFILE_HEADER_MIN_HEIGHT" | "PROFILE_HEADER_SCROLL_DISTANCE"
>) {
  const headerHeight = scrollY.interpolate({
    inputRange: [0, PROFILE_HEADER_SCROLL_DISTANCE],
    outputRange: [PROFILE_HEADER_MAX_HEIGHT, PROFILE_HEADER_MIN_HEIGHT],
    extrapolate: "clamp",
  });
  const expandedOpacity = scrollY.interpolate({
    inputRange: [0, PROFILE_HEADER_SCROLL_DISTANCE * 0.65],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const expandedTranslateY = scrollY.interpolate({
    inputRange: [0, PROFILE_HEADER_SCROLL_DISTANCE],
    outputRange: [0, -28],
    extrapolate: "clamp",
  });
  const compactOpacity = scrollY.interpolate({
    inputRange: [PROFILE_HEADER_SCROLL_DISTANCE * 0.45, PROFILE_HEADER_SCROLL_DISTANCE],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  return (
    <Animated.View
      style={{
        height: headerHeight,
        overflow: "hidden",
        backgroundColor: "#4A3B6B",
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
      }}
    >
      <Animated.View
        style={{
          opacity: expandedOpacity,
          transform: [{ translateY: expandedTranslateY }],
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 20,
          alignItems: "center",
        }}
      >
        <HStack space="sm" className="w-full justify-between items-center mb-1">
          <Box className="w-8 h-8" />
          <RNImage
            source={require("@/../assets/icon.png")}
            style={{ width: 32, height: 32, borderRadius: 8 }}
            resizeMode="cover"
          />
        </HStack>

        <VStack space="sm" className="items-center">
          <Avatar size="2xl" className="border-2 border-white/20 bg-[#75618E]">
            {avatarData?.avatarUrl ? (
              <AvatarImage source={{ uri: avatarData.avatarUrl }} />
            ) : null}
            <AvatarFallbackText className="text-white text-xl font-bold">
              {getInitials(patientName)}
            </AvatarFallbackText>
          </Avatar>
          <Heading size="lg" bold className="text-white mt-1">
            {patientName}
          </Heading>
          <Text size="sm" className="text-white/90 font-medium">
            {patientEmail}
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ubah profil dan data medis"
            onPress={() => {
              haptics.light();
              router.push(ROUTES.PATIENT.EDIT_PROFILE);
            }}
            className="bg-white/15 px-4 py-2 rounded-full flex-row items-center gap-2 mt-1 active:opacity-80"
          >
            <AppIcon icon={Edit3} size={15} color="#FFFFFF" />
            <Text size="sm" className="font-semibold text-white">
              Ubah profil
            </Text>
          </Pressable>
        </VStack>
      </Animated.View>

      {/* Compact Folded Bar shown smoothly while scrolled */}
      <Animated.View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          opacity: compactOpacity,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 20,
        }}
      >
        <HStack className="items-center gap-3 flex-1 pr-3">
          <Avatar size="md" className="border border-white/30 bg-[#75618E]">
            {avatarData?.avatarUrl ? (
              <AvatarImage source={{ uri: avatarData.avatarUrl }} />
            ) : null}
            <AvatarFallbackText className="text-white text-sm font-bold">
              {getInitials(patientName)}
            </AvatarFallbackText>
          </Avatar>
          <VStack className="flex-1">
            <Text size="sm" bold className="text-white text-base" numberOfLines={1}>
              {patientName}
            </Text>
            <Text size="sm" className="text-white/80" numberOfLines={1}>
              {patientEmail}
            </Text>
          </VStack>
        </HStack>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ubah profil ringkas"
          onPress={() => {
            haptics.light();
            router.push(ROUTES.PATIENT.EDIT_PROFILE);
          }}
          className="bg-white/15 px-3.5 py-2 rounded-full flex-row items-center gap-1.5 active:opacity-80"
        >
          <AppIcon icon={Edit3} size={14} color="#FFFFFF" />
          <Text size="sm" className="font-semibold text-white">
            Ubah
          </Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}
