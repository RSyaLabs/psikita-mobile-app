import { formatRupiah } from "@/utils/format";
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, ButtonText, Card, Heading, Text, VStack } from "@/components/ui";
import { CrisisHelpModal } from "@/components/modals";
import { packageOptions, requestQuote, selectPackage, type PackageQuote } from "@/api/matchingPackages";
import type { MatchingResponseDto } from "@/types/api";

export function ReviewPanel({ escalated, home }: { escalated: boolean; home: () => void }) {
  const [open, setOpen] = React.useState(false);
  return <VStack space="lg">
    <Heading>{escalated ? "Bantuan darurat" : "Menunggu tinjauan tim klinis"}</Heading>
    <Text>{escalated ? "Pencarian praktisi tidak berjalan otomatis." : "Status akan diperbarui otomatis. Anda bisa kembali ke Beranda."}</Text>
    <Button className="min-h-[48px]" onPress={() => setOpen(true)}><ButtonText>Buka bantuan darurat</ButtonText></Button>
    <Button className="min-h-[48px]" variant="outline" onPress={home}><ButtonText>Kembali ke Beranda</ButtonText></Button>
    <CrisisHelpModal isOpen={open} onClose={() => setOpen(false)}
      onContinueConsultation={() => setOpen(false)} onBackToHome={home} />
  </VStack>;
}

export function PackagePanel({ ticket, refresh, home, cancel, cancelling }: {
  ticket: MatchingResponseDto; refresh: () => Promise<unknown>; home: () => void;
  cancel: () => void; cancelling: boolean;
}) {
  const options = useQuery({
    queryKey: ["packageOptions", ticket.patientId, ticket.id, ticket.updatedAt],
    queryFn: ({ signal }) => packageOptions(ticket.id, signal),
    retry: false,
  });
  const [price, setPrice] = React.useState<PackageQuote>();
  React.useEffect(() => {
    if (!price) return;
    const timer = setTimeout(() => {
      if (lock.current) return;
      setPrice(undefined);
      setError("Harga kedaluwarsa. Pilih paket untuk melihat harga terbaru.");
    }, Math.max(0, Date.parse(price.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [price]);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const lock = React.useRef(false);
  const disabled = busy || cancelling;
  async function run(action: () => Promise<unknown>) {
    if (lock.current || cancelling) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setPrice(undefined);
      setError("Paket belum terkonfirmasi. Periksa kembali status dan harga.");
      await refresh();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <VStack space="lg">
    <Heading>Pilih paket konsultasi</Heading>
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {price ? <Card className="gap-4 p-4">
      <Heading>{price.product.name}</Heading>
      <Text>{price.product.description}</Text>
      <Text bold>{formatRupiah(price.amount)}</Text>
      <Text>Harga berlaku sampai {new Date(price.expiresAt).toLocaleTimeString("id-ID")}. Pembayaran dilakukan setelah praktisi ditemukan.</Text>
      <Button className="min-h-[48px]" isDisabled={disabled} onPress={() => run(async () => {
        await selectPackage(ticket, price);
        setPrice(undefined);
        await refresh();
      })}><ButtonText>{busy ? "Memeriksa…" : "Pilih dan cari praktisi"}</ButtonText></Button>
      <Button className="min-h-[48px]" variant="outline" isDisabled={disabled} onPress={() => setPrice(undefined)}><ButtonText>Ganti paket</ButtonText></Button>
    </Card> : options.isError || options.isPaused || !options.data?.length ? <>
      <Text>{options.isFetching ? "Memuat paket…" : options.isError || options.isPaused ? "Paket belum bisa dimuat." : "Belum ada paket tersedia."}</Text>
      <Button className="min-h-[48px]" isDisabled={disabled || options.isFetching} onPress={() => options.refetch()}><ButtonText>Periksa lagi</ButtonText></Button>
    </> : options.data.map(item => <Card key={item.id} className="gap-3 p-4">
      <Heading>{item.name}</Heading>
      <Text>{item.description}</Text>
      <Button className="min-h-[48px]" isDisabled={disabled} accessibilityLabel={`Lihat harga ${item.name}`}
        onPress={() => run(async () => setPrice(await requestQuote(ticket, item)))}>
        <ButtonText>Lihat harga</ButtonText>
      </Button>
    </Card>)}
    <Button className="min-h-[48px]" variant="outline" isDisabled={disabled} onPress={home}><ButtonText>Kembali ke Beranda</ButtonText></Button>
    <Button className="min-h-[48px]" variant="link" isDisabled={disabled} onPress={cancel}><ButtonText>Batalkan permintaan</ButtonText></Button>
  </VStack>;
}
