import React from "react";
import { Box, Text, Heading, VStack, HStack } from "@/components/ui";

interface DoctorAboutCardProps {
  aboutText?: string;
  tags?: string[];
}

export function DoctorAboutCard({
  aboutText = "Informasi latar belakang praktisi akan ditampilkan saat tersedia dari server.",
  tags = [],
}: DoctorAboutCardProps) {
  return (
    <VStack space="xs" className="mt-4">
      <Heading size="sm" bold className="text-foreground px-1">
        Tentang Praktisi
      </Heading>
      <Box className="bg-card rounded-xl p-4 border border-border/80 shadow-xs">
        <Text size="sm" className="text-muted-foreground font-medium leading-relaxed">
          {aboutText}
        </Text>
        {tags.length > 0 && (
          <HStack space="xs" className="mt-3 flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Box key={tag} className="bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/15">
                <Text size="sm" className="text-primary font-semibold">
                  {tag}
                </Text>
              </Box>
            ))}
          </HStack>
        )}
      </Box>
    </VStack>
  );
}
