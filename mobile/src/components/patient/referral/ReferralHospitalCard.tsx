import React from "react";
import { FileText, MapPin } from "lucide-react-native";
import {
  Card,
  VStack,
  HStack,
  Box,
  Text,
  Heading,
} from "@/components/ui";
import { AppIcon } from "@/components/common/AppIcon";

interface ReferralHospitalCardProps {
  hospitalName?: string;
  department?: string;
  statusLabel: string;
  reasonText?: string;
  diagnosisIcd?: string;
  referralNumber?: string;
}

export function ReferralHospitalCard({
  hospitalName = "Rujukan rumah sakit belum tersedia",
  department = "Poliklinik belum tersedia",
  statusLabel,
  reasonText,
  diagnosisIcd,
  referralNumber,
}: ReferralHospitalCardProps) {
  return (
    <Card className="bg-card rounded-3xl p-5 mb-3.5 border border-border">
      <VStack space="md">
        <HStack space="md" className="items-center justify-between pb-3 border-b border-border">
          <HStack space="sm" className="items-center">
            <Box className="w-10 h-10 rounded-2xl bg-muted items-center justify-center">
              <AppIcon icon={FileText} size={20} tone="primary" />
            </Box>
            <VStack space="xs">
              <Text size="sm" bold className="text-foreground">
                Surat Rujukan Digital
              </Text>
              {!!referralNumber && (
                <Text size="sm" className="text-muted-foreground font-medium">
                  Nomor rujukan {referralNumber}
                </Text>
              )}
            </VStack>
          </HStack>
          <Box className="bg-primary/10 px-3 py-1 rounded-full">
            <Text size="sm" bold className="text-primary font-bold">
              {statusLabel}
            </Text>
          </Box>
        </HStack>

        {/* Hospital & Department */}
        <VStack space="xs">
          <Text size="sm" className="text-muted-foreground font-medium">
            Fasilitas Kesehatan Tujuan
          </Text>
          <HStack space="xs" className="items-center">
            <AppIcon icon={MapPin} size={16} tone="primary" />
            <Heading size="sm" bold className="text-foreground">
              {hospitalName}
            </Heading>
          </HStack>
          <Text size="sm" className="text-muted-foreground pl-6 font-medium">
            {department}
          </Text>
        </VStack>

        {/* Referral Reason & Optional Server-Provided ICD-10 */}
        <Box className="bg-muted rounded-2xl p-3.5 border border-border gap-2">
          <Box>
            <Text size="sm" className="text-muted-foreground font-medium mb-1">
              Alasan Rujukan
            </Text>
            <Text size="sm" bold className="text-foreground font-bold">
              {reasonText || "Alasan rujukan belum tersedia"}
            </Text>
          </Box>
          {Boolean(diagnosisIcd) && (
            <Box className="pt-2 border-t border-border">
              <Text size="sm" className="text-muted-foreground font-medium mb-1">
                Diagnosis ICD-10
              </Text>
              <Text size="sm" bold className="text-foreground font-bold">
                {diagnosisIcd}
              </Text>
            </Box>
          )}
        </Box>
      </VStack>
    </Card>
  );
}
