"use client";

import { createPortal } from "react-dom";
import ConfirmModal from "@/components/ui/ConfirmModal";
import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { Users, UserCheck, Eye, Edit, Pencil, Trash2, Plus, Download, FileText, Search, RotateCcw, GraduationCap, ClipboardList, CheckCircle2, Award, ArrowDownRight, ClipboardCheck } from "lucide-react";
import { getMagangList, getMagangById, deleteMagang, updateMagang, getBidangs, getMagangNdaTemplate } from "@/services/api";
import { IdentitasMagangFields, emptyIdentitasMagang, appendIdentitasMagang } from "@/components/magang/IdentitasMagangFields";
import { FormPendaftaranMagang } from "@/components/magang/FormPendaftaranMagang";
import { FormValidasiMagang } from "@/components/magang/FormValidasiMagang";
import { Modal } from "@/components/ui/Modal";
import { MagangDetailPeserta } from "@/components/magang/MagangDetailPeserta";
import { SalinLinkPendaftaranMagang } from "@/components/magang/SalinLinkPendaftaranMagang";
import { gayaKopSuratMagang, kopSuratMagang } from "@/components/magang/kopSuratMagang";
import { SortMagang, sortMagang } from "@/components/magang/sortMagang";
import { useAuthStore } from "@/store/useAuthStore";
import { isMagangPeriodEnded, terbitkanDrafSertifikatMagang } from "@/services/magangWorkflow";

const kartuStatusMagang = [
  { value: "Diterima", label: "Total Peserta Magang", Icon: Users, accent: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300", stripe: "from-amber-500 to-yellow-400" },
  { value: "Sedang magang", label: "Sedang Aktif Magang", Icon: UserCheck, accent: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300", stripe: "from-emerald-500 to-teal-400" },
  { value: "Menunggu seleksi", label: "Pendaftar Magang", Icon: ClipboardList, accent: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300", stripe: "from-blue-500 to-indigo-400" },
  { value: "Menunggu evaluasi", label: "Menunggu Evaluasi Mentor", Icon: ClipboardCheck, accent: "bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300", stripe: "from-violet-500 to-purple-400" },
] as const;

const statusMagang = [
  "Diterima", "Sedang magang", "Menunggu seleksi", "Menunggu evaluasi",
  "Belum mulai", "Selesai magang", "Menunggu validasi NDA", "Ditolak",
] as const;

type FilterStatusMagang = typeof statusMagang[number] | "all";

function sesuaiStatusMagang(item: {
  status_magang?: string;
  status_seleksi?: string;
  nda_file?: string | null;
  nda_validated_at?: string | null;
  dinilai_at?: string | null;
}, status: FilterStatusMagang) {
  switch (status) {
    case "all": return true;
    case "Diterima": return item.status_seleksi === "diterima";
    case "Menunggu seleksi": return item.status_seleksi === "menunggu";
    case "Ditolak": return item.status_seleksi === "ditolak";
    case "Menunggu evaluasi": return item.status_magang === "Selesai magang" && !item.dinilai_at;
    case "Menunggu validasi NDA": return item.status_seleksi === "diterima" && Boolean(item.nda_file) && !item.nda_validated_at;
    default: return item.status_magang === status;
  }
}

const formatDate = (dateString: string) => {
  if (!dateString) return "-";
  try {
    const cleanStr = dateString.includes("T") ? dateString.split("T")[0] : dateString;
    const parts = cleanStr.split("-");
    if (parts.length === 3 && parts[0].length === 4) {
      const [year, month, day] = parts;
      return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year}`;
    }
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return dateString;
  }
};

const numberToWords = (n: number): string => {
  const units = ["", "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas"];
  if (n < 12) return units[n];
  if (n < 20) return numberToWords(n - 10) + " Belas";
  if (n < 100) return numberToWords(Math.floor(n / 10)) + " Puluh" + (n % 10 !== 0 ? " " + numberToWords(n % 10) : "");
  if (n < 200) return "Seratus" + (n % 100 !== 0 ? " " + numberToWords(n % 100) : "");
  if (n < 1000) return numberToWords(Math.floor(n / 100)) + " Ratus" + (n % 100 !== 0 ? " " + numberToWords(n % 100) : "");
  if (n < 2000) return "Seribu" + (n % 1000 !== 0 ? " " + numberToWords(n % 1000) : "");
  if (n < 10000) return numberToWords(Math.floor(n / 1000)) + " Ribu" + (n % 1000 !== 0 ? " " + numberToWords(n % 1000) : "");
  return String(n);
};

const formatIndonesianFullDateText = (dateString: string) => {
  if (!dateString) return "-";
  const date = new Date(dateString + "T00:00:00");
  if (isNaN(date.getTime())) return "-";

  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const dayName = days[date.getDay()];
  const dayNum = date.getDate();
  const monthName = months[date.getMonth()];
  const yearNum = date.getFullYear();

  const dayWords = numberToWords(dayNum);
  const yearWords = numberToWords(yearNum);

  return `${dayName} tanggal ${dayWords} Bulan ${monthName} tahun ${yearWords} (${dayNum} ${monthName} ${yearNum})`;
};

const escapePrintHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const formatCertificatePeriod = (tglMulaiStr: string, tglSelesaiStr: string) => {
  if (!tglMulaiStr || !tglSelesaiStr) return "-";
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const cleanMulai = tglMulaiStr.includes("T") ? tglMulaiStr.split("T")[0] : tglMulaiStr;
  const cleanSelesai = tglSelesaiStr.includes("T") ? tglSelesaiStr.split("T")[0] : tglSelesaiStr;

  const startDate = new Date(cleanMulai + "T00:00:00");
  const endDate = new Date(cleanSelesai + "T00:00:00");

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    return `${cleanMulai} s.d ${cleanSelesai}`;
  }

  const startDay = startDate.getDate();
  const startMonth = months[startDate.getMonth()];
  const startYear = startDate.getFullYear();

  const endDay = endDate.getDate();
  const endMonth = months[endDate.getMonth()];
  const endYear = endDate.getFullYear();

  if (startYear === endYear) {
    if (startMonth === endMonth) {
      return `${startDay} s.d ${endDay} ${endMonth} ${endYear}`;
    }
    return `${startDay} ${startMonth} s.d ${endDay} ${endMonth} ${endYear}`;
  }

  return `${startDay} ${startMonth} ${startYear} s.d ${endDay} ${endMonth} ${endYear}`;
};

async function createCertificatePdf(htmlContent: string): Promise<Blob> {
  const frame = document.createElement("iframe");
  frame.title = "Pratinjau sertifikat magang";
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;left:-12000px;top:0;width:1123px;height:794px;border:0";
  document.body.append(frame);
  let rendererFontFace: FontFace | null = null;

  try {
    const loaded = new Promise<void>((resolve, reject) => {
      frame.addEventListener("load", () => resolve(), { once: true });
      frame.addEventListener("error", () => reject(new Error("Gagal memuat template sertifikat.")), { once: true });
    });
    frame.srcdoc = htmlContent;
    await loaded;

    const frameDocument = frame.contentDocument;
    if (!frameDocument?.body) throw new Error("Template sertifikat tidak dapat dibaca.");
    const recipientNameElement = frameDocument.querySelector<HTMLElement>(".recipient-name");
    const recipientName = recipientNameElement?.textContent?.trim();
    if (!recipientName || !recipientNameElement) throw new Error("Nama peserta pada sertifikat tidak ditemukan.");
    const fontUrl = new URL("/fonts/GreatVibes-Regular.ttf", window.location.origin).href;
    rendererFontFace = new FontFace("Great Vibes", `url("${fontUrl}")`, { style: "normal", weight: "400" });
    await rendererFontFace.load();
    document.fonts.add(rendererFontFace);
    const [greatVibesFaces, poppinsRegularFaces, poppinsBoldFaces] = await Promise.all([
      frameDocument.fonts.load('400 58pt "Great Vibes"', recipientName),
      frameDocument.fonts.load('400 16pt "Poppins"', "Sertifikat"),
      frameDocument.fonts.load('700 49pt "Poppins"', "Sertifikat"),
    ]);
    await frameDocument.fonts.ready;
    if (!greatVibesFaces.length || !poppinsRegularFaces.length || !poppinsBoldFaces.length) {
      throw new Error("Font Poppins atau Great Vibes gagal dimuat. Sertifikat tidak dapat dibuat tanpa font yang benar.");
    }
    const nameMeasureContext = frameDocument.createElement("canvas").getContext("2d");
    if (!nameMeasureContext) throw new Error("Ukuran nama peserta tidak dapat dihitung.");
    const maxNameFontSize = 58;
    const maxNameWidth = 790;
    nameMeasureContext.font = `400 ${maxNameFontSize}pt "Great Vibes"`;
    const nameWidth = nameMeasureContext.measureText(recipientName).width;
    const fittedNameFontSize = Math.min(maxNameFontSize, maxNameFontSize * maxNameWidth / nameWidth);
    recipientNameElement.style.fontSize = `${fittedNameFontSize}pt`;
    recipientNameElement.style.whiteSpace = "nowrap";
    await Promise.all(Array.from(frameDocument.images, image => image.decode()));

    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import("html2canvas"),
      import("jspdf"),
    ]);
    const canvas = await html2canvas(frameDocument.body, {
      backgroundColor: "#ffffff",
      height: 794,
      onclone: async clonedDocument => {
        const clonedFonts = await clonedDocument.fonts.load('400 58pt "Great Vibes"', recipientName);
        await clonedDocument.fonts.ready;
        if (!clonedFonts.length) throw new Error("Font Great Vibes gagal dimuat pada proses render PDF.");
      },
      scale: 2,
      useCORS: true,
      width: 1123,
      windowHeight: 794,
      windowWidth: 1123,
    });
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.96), "JPEG", 0, 0, 297, 210, undefined, "FAST");
    return pdf.output("blob");
  } finally {
    if (rendererFontFace) document.fonts.delete(rendererFontFace);
    frame.remove();
  }
}


/* Ilustrasi banner Magang — gaya sama dengan IsometricIllustration di Dashboard */
function MagangIllustration() {
  const rows = [
    { color: "bg-cyan-400/70", pill: "bg-blue-400/50", w: "w-14" },
    { color: "bg-emerald-400/70", pill: "bg-emerald-400/50", w: "w-10" },
    { color: "bg-purple-400/70", pill: "bg-blue-400/50", w: "w-12" },
  ];
  return (
    <div className="relative w-[320px] h-[180px] flex items-center justify-center pointer-events-none select-none">
      <div className="absolute inset-0 bg-cyan-400/20 blur-2xl rounded-full transform scale-75" />

      {/* Jendela preview data magang */}
      <div className="relative z-10 w-[200px] h-[130px] rounded-xl bg-gradient-to-tr from-slate-900/90 to-blue-950/95 border border-white/30 backdrop-blur-md shadow-2xl p-2.5 flex flex-col gap-2 transform -rotate-3">
        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
          <div className="flex gap-1">
            <span className="w-2 h-2 rounded-full bg-red-400/80" />
            <span className="w-2 h-2 rounded-full bg-yellow-400/80" />
            <span className="w-2 h-2 rounded-full bg-green-400/80" />
          </div>
          <span className="text-[8px] text-cyan-200/80 font-mono">magang.preview</span>
        </div>
        <div className="flex flex-col gap-1.5 flex-1 justify-center">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-md px-1.5 py-1">
              <span className={`w-4 h-4 rounded-full ${r.color} flex-shrink-0`} />
              <div className="flex-1 space-y-0.5">
                <div className={`${r.w} h-1 bg-white/50 rounded-full`} />
                <div className="w-8 h-1 bg-white/25 rounded-full" />
              </div>
              <span className={`w-7 h-2.5 rounded-full ${r.pill}`} />
            </div>
          ))}
        </div>
      </div>

      {/* Ikon melayang */}
      <div className="absolute left-6 top-3 z-20 w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-900/40 border border-white/30 flex items-center justify-center transform -rotate-12">
        <GraduationCap size={20} className="text-white" />
      </div>
      <div className="absolute right-5 top-3 z-20 w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 shadow-xl shadow-rose-900/40 border border-white/30 flex items-center justify-center transform rotate-12">
        <FileText size={17} className="text-white" />
      </div>
      <div className="absolute right-10 -bottom-1 z-20 w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-xl shadow-amber-900/40 border border-white/30 flex items-center justify-center transform rotate-6">
        <Award size={20} className="text-white" />
      </div>
      <div className="absolute left-9 bottom-2 z-20 w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg shadow-teal-900/40 border border-white/30 flex items-center justify-center transform rotate-12">
        <UserCheck size={16} className="text-white" />
      </div>
    </div>
  );
}

export default function MagangDashboard() {
  const { user: authUser, bidang: authBidang, isAdminAptika } = useAuthStore();
  const [magangs, setMagangs] = useState<any[]>([]);
  const [bidangs, setBidangs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"view" | "edit" | "add">("add");
  const [selectedMagang, setSelectedMagang] = useState<any>(null);
  const [detailStatus, setDetailStatus] = useState<"loading" | "ready" | "error">("loading");
  const detailRequest = useRef<symbol | null>(null);

  const handlePublishCertificate = async (item: any) => {
    if (item.status_seleksi !== "diterima") throw new Error("Peserta harus berstatus diterima sebelum sertifikat diterbitkan.");
    if (!isMagangPeriodEnded(item.tgl_selesai)) throw new Error("Periode magang belum selesai.");
    if (!item.nda_validated_at) {
      throw new Error("NDA harus disetujui mentor sebelum sertifikat diterbitkan.");
    }
    if (!item.dinilai_at) {
      throw new Error("Selesaikan penilaian peserta sebelum sertifikat diterbitkan.");
    }
    const participantName = String(item.nama || "Peserta Magang");
    item = Object.fromEntries(Object.entries(item).map(([key, value]) => [key, typeof value === "string" ? escapePrintHtml(value) : value]));

    const periodText = formatCertificatePeriod(item.tgl_mulai, item.tgl_selesai);
    const logoUrl = typeof window !== "undefined"
      ? window.location.origin + "/logo-diskominfo-jabar-horizontal.png"
      : "/logo-diskominfo-jabar-horizontal.png";
    const medalUrl = typeof window !== "undefined"
      ? window.location.origin + "/medali-sertifikat-emas.png"
      : "/medali-sertifikat-emas.png";
    const certificateNameFontUrl = window.location.origin + "/fonts/GreatVibes-Regular.ttf";

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <title>Sertifikat Magang - ${item.nama}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;700&display=swap" rel="stylesheet">
        <style>
          @font-face {
            font-family: "Great Vibes";
            font-style: normal;
            font-weight: 400;
            font-display: block;
            src: url("${certificateNameFontUrl}") format("truetype");
          }
          @page {
            size: A4 landscape;
            margin: 0 !important;
          }
          @media print {
            html, body {
              width: 297mm !important;
              height: 210mm !important;
              margin: 0 !important;
              padding: 0 !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
          }
          *, *:before, *:after {
            box-sizing: border-box;
          }
          html, body {
            margin: 0;
            padding: 0;
            width: 297mm;
            height: 210mm;
            font-family: 'Poppins', Arial, sans-serif;
            background-color: #ffffff;
            position: relative;
            overflow: hidden;
            color: #0f172a;
          }

          .bg-waves {
            position: absolute;
            inset: 0;
            z-index: 1;
            opacity: 0.85;
            pointer-events: none;
            width: 100%;
            height: 100%;
          }

          .geo-left-bar {
            position: absolute;
            top: 0;
            left: 0;
            height: 210px;
            width: 14px;
            background-color: #1674BA;
            z-index: 2;
          }

          .geo-top-bar {
            position: absolute;
            top: 0;
            left: 0;
            width: 205px;
            height: 14px;
            background-color: #1674BA;
            z-index: 2;
          }

          .geo-tl {
            position: absolute;
            top: 0;
            left: 29px;
            z-index: 2;
          }
          .geo-tl .block-teal-1 { position: absolute; top: 14px; left: 0; width: 24px; height: 46px; background-color: #14AF5B; }
          .geo-tl .block-blue-1 { position: absolute; top: 24px; left: 38px; width: 27px; height: 71px; background-color: #1674BA; }
          .geo-tl .block-yellow-1 { position: absolute; top: 24px; left: 78px; width: 43px; height: 25px; background-color: #FCDC01; }
          .geo-tl .block-teal-2 { position: absolute; top: 105px; left: 0; width: 64px; height: 24px; background-color: #14AF5B; }
          .geo-tl .block-yellow-2 { position: absolute; top: 138px; left: 0; width: 24px; height: 39px; background-color: #FCDC01; }

          .geo-br {
            position: absolute;
            bottom: 0;
            right: 0;
            z-index: 2;
          }
          .geo-br .block-yellow-1 { position: absolute; bottom: 247px; right: 43px; width: 44px; height: 69px; background-color: #FCDC01; }
          .geo-br .block-teal-1 { position: absolute; bottom: 188px; right: 44px; width: 116px; height: 41px; background-color: #14AF5B; }
          .geo-br .block-blue-1 { position: absolute; bottom: 22px; right: 111px; width: 50px; height: 148px; background-color: #1674BA; }
          .geo-br .block-yellow-2 { position: absolute; bottom: 120px; right: 44px; width: 43px; height: 52px; background-color: #FCDC01; }
          .geo-br .block-teal-2 { position: absolute; bottom: 22px; right: 44px; width: 43px; height: 83px; background-color: #14AF5B; }
          .geo-br .block-yellow-3 { position: absolute; bottom: 39px; right: 184px; width: 77px; height: 49px; background-color: #FCDC01; }
          .geo-br .bottom-bar { position: absolute; bottom: 0; right: 16px; width: 145px; height: 20px; background-color: #1674BA; }
          .geo-br .right-bar { position: absolute; bottom: 0; right: 0; height: 377px; width: 16px; background-color: #1674BA; }

          .logo-badge {
            position: absolute;
            top: 68px;
            right: 64px;
            z-index: 3;
            padding: 16px 39px;
            border: 1.5px solid #dce2e9;
            border-radius: 9999px;
            background: rgba(255, 255, 255, 0.98);
            box-shadow: 0 3px 8px rgba(15, 23, 42, 0.08);
            display: flex;
            align-items: center;
          }
          .logo-badge img {
            height: 64px;
            width: auto;
          }

          .watermark-logo {
            position: absolute;
            top: 52%;
            left: 41%;
            transform: translate(-50%, -50%);
            z-index: 1;
            opacity: 0.1;
            pointer-events: none;
          }
          .watermark-logo img {
            width: 620px;
            height: auto;
          }

          .cert-container {
            position: absolute;
            inset: 0;
            z-index: 10;
            padding: 0;
            text-align: left;
            display: block;
          }

          .header-title {
            position: absolute;
            top: 120px;
            left: 130px;
            font-family: 'Poppins', Arial, sans-serif;
            font-size: 49pt;
            font-weight: 700;
            color: #00095C;
            margin: 0;
            letter-spacing: 0;
            text-align: left;
          }

          .header-subtitle {
            position: absolute;
            top: 210px;
            left: 134px;
            font-family: 'Poppins', Arial, sans-serif;
            font-size: 20pt;
            font-weight: 400;
            color: #00095C;
            margin: 0;
            text-align: left;
          }

          .recipient-name {
            position: absolute;
            top: 280px;
            left: 134px;
            width: 816px;
            max-width: calc(100% - 220px);
            font-family: 'Great Vibes';
            font-size: 58pt;
            font-weight: 400;
            color: #00095C;
            margin: 0;
            line-height: 1.1;
            text-align: left;
            white-space: nowrap;
          }

          .cert-body {
            position: absolute;
            top: 390px;
            left: 130px;
            width: 816px;
            max-width: calc(100% - 220px);
            font-family: 'Poppins', Arial, sans-serif;
            font-size: 16pt;
            line-height: 1.36;
            color: #00095C;
            text-align: justify;
            margin: 0;
            font-weight: 400;
          }

          .cert-body strong {
            font-weight: 700;
            color: #00095C;
          }

          .footer-section {
            position: absolute;
            top: 560px;
            left: 130px;
            display: flex;
            align-items: flex-start;
            justify-content: flex-start;
            gap: 94px;
            padding: 0;
            margin: 0;
          }

          .esign-box {
            border: 1.5px solid #1e293b;
            border-radius: 18px;
            padding: 10px 14px;
            width: 376px;
            min-height: 124px;
            background: #ffffff;
            display: flex;
            align-items: center;
            gap: 12px;
            text-align: left;
          }

          .esign-icon {
            height: 52px;
            width: auto;
            object-fit: contain;
            flex-shrink: 0;
          }

          .esign-text {
            font-size: 7.5pt;
            line-height: 1.35;
            color: #0f172a;
          }

          .esign-text .header-esign {
            font-size: 7pt;
            color: #475569;
            margin-bottom: 3px;
          }

          .esign-text .title-esign {
            font-weight: 700;
            font-size: 7.5pt;
            text-transform: uppercase;
            line-height: 1.2;
            margin-bottom: 10px;
          }

          .esign-text .signer-name {
            font-weight: 800;
            font-size: 8.5pt;
            margin-bottom: 3px;
          }

          .esign-text .signer-rank {
            font-size: 7.5pt;
            color: #334155;
          }

          .gold-medal {
            display: block;
            width: 104px;
            height: 134px;
          }
          .gold-medal img {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: contain;
          }
        </style>
      </head>
      <body>

        <svg class="bg-waves" viewBox="0 0 842 596" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
          <g stroke="#D8E2EF" stroke-width="1.3">
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 5)"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 10)"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 15)"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 20)"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 25)"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 30)"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 35)"/>
            <path d="M365 -25 C380 42 397 135 424 178 C450 219 478 204 508 165 C557 101 598 52 650 27 C721 -8 800 17 850 102 C873 141 886 192 895 252" transform="translate(0 40)"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368" transform="translate(0 5)"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368" transform="translate(0 10)"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368" transform="translate(0 15)"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368" transform="translate(0 20)"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368" transform="translate(0 25)"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368" transform="translate(0 30)"/>
            <path d="M-35 214 C24 274 42 340 103 389 C168 442 255 465 313 444 C365 425 380 388 412 363 C451 331 489 337 532 369 C600 419 672 443 745 428 C804 416 840 394 876 368" transform="translate(0 35)"/>
          </g>
        </svg>

        <div class="geo-top-bar"></div>
        <div class="geo-left-bar"></div>

        <div class="watermark-logo">
          <img src="${logoUrl}" alt="Watermark Diskominfo" />
        </div>

        <div class="geo-tl">
          <div class="block-teal-1"></div>
          <div class="block-blue-1"></div>
          <div class="block-yellow-1"></div>
          <div class="block-teal-2"></div>
          <div class="block-yellow-2"></div>
        </div>

        <div class="geo-br">
          <div class="block-yellow-1"></div>
          <div class="block-teal-1"></div>
          <div class="block-blue-1"></div>
          <div class="block-yellow-2"></div>
          <div class="block-teal-2"></div>
          <div class="block-yellow-3"></div>
          <div class="bottom-bar"></div>
          <div class="right-bar"></div>
        </div>

        <div class="logo-badge">
          <img src="${logoUrl}" alt="Logo Diskominfo Jabar" />
        </div>

        <div class="cert-container">

          <div>
            <h1 class="header-title">Sertifikat</h1>
            <p class="header-subtitle">Diberikan kepada:</p>
            <div class="recipient-name">${item.nama}</div>
            <div class="cert-body">
              Yang telah selesai melaksanakan Magang di Dinas Komunikasi dan Informatika Provinsi Jawa Barat, pada ${periodText} dan yang bersangkutan dinyatakan memenuhi persyaratan dan peraturan yang berlaku, sehingga kepadanya diberikan sertifikat.
            </div>
          </div>

          <div class="footer-section">

            <div class="esign-box">
              <div class="esign-text">
                <div class="title-esign">DRAF BELUM DISAHKAN</div>
                <p>Memerlukan nomor resmi dan pengesahan pejabat berwenang. QR verifikasi belum tersedia pada draf ini.</p>
              </div>
            </div>

            <div class="gold-medal">
              <img src="${medalUrl}" alt="Medali emas dengan pita" />
            </div>

          </div>

        </div>

      </body>
      </html>
    `;

    const pdf = await createCertificatePdf(htmlContent);
    const safeName = participantName.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
    const formData = new FormData();
    formData.append("sertifikat_file", pdf, `Sertifikat Magang - ${safeName || "Peserta Magang"}.pdf`);
    return terbitkanDrafSertifikatMagang(item.id, formData);
  };








  // Form state
  const [formData, setFormData] = useState({
    alasan_perubahan: "",
    ...emptyIdentitasMagang,
    nama: "",
    nama_kampus: "",
    bidang_id: "",
    tgl_mulai_magang: "",
    tgl_selesai_magang: "",
    sertifikat: "Belum menerima",
    keterangan: "",
  });
  const [cvFile, setCvFile] = useState<File | null>(null);

  const currentStatus = selectedMagang?.status_magang || "Menunggu seleksi";

  const fetchData = async () => {
    setLoading(true);
    try {
      const [resMagang, resBidang] = await Promise.all([
        getMagangList(),
        getBidangs().catch(() => ({ data: [] })),
      ]);
      if (resMagang?.data) {
        setMagangs(resMagang.data);
      }
      if (resBidang?.data) {
        setBidangs(resBidang.data);
      }
    } catch (error) {
      console.error("Failed to fetch magang data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const [deleteTarget, setDeleteTarget] = useState<{ id: number; nama: string; user_id?: number } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMagang(deleteTarget.id);
      setDeleteTarget(null);
      await fetchData();
    } catch (error) {
      setDeleteError(axios.isAxiosError(error) ? error.response?.data?.message || "Gagal menghapus data. Silakan coba lagi." : "Gagal menghapus data. Silakan coba lagi.");
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenModal = (mode: "view" | "edit" | "add", data?: any) => {
    setModalMode(mode);
    setIsModalOpen(true);
    detailRequest.current = null;
    if (mode === "view") {
      if (!data) {
        setDetailStatus("error");
        return;
      }
      const request = Symbol();
      detailRequest.current = request;
      setDetailStatus("loading");
      void getMagangById(data.id).then(response => {
        if (detailRequest.current !== request) return;
        if (!response.data) {
          setDetailStatus("error");
          return;
        }
        setSelectedMagang(response.data);
        setMagangs(current => current.map(participant => participant.id === response.data.id ? response.data : participant));
        setDetailStatus("ready");
      }).catch(() => {
        if (detailRequest.current === request) setDetailStatus("error");
      });
      return;
    }
    setSelectedMagang(data || null);
    if (data && mode !== "add") {
      setFormData({
        alasan_perubahan: "",
        ...emptyIdentitasMagang,
        nim: data.nim || "", jurusan: data.jurusan || "", email: data.email || "",
        telepon: data.telepon || "", alamat: data.alamat || "", memiliki_laptop: !!data.memiliki_laptop,
        nama: data.nama || "",
        nama_kampus: data.nama_kampus || "",
        bidang_id: data.bidang_id ? String(data.bidang_id) : (data.bidang?.id ? String(data.bidang.id) : (authBidang?.id ? String(authBidang.id) : "")),
        tgl_mulai_magang: data.tgl_mulai?.slice(0, 10) || "",
        tgl_selesai_magang: data.tgl_selesai?.slice(0, 10) || "",
        sertifikat: data.sertifikat || "Belum menerima",
        keterangan: data.keterangan || "",
      });
    }
    setCvFile(null);
  };

  const handlePrintNda = async (magangId: number, tanggal: string) => {
    if (!tanggal) {
      alert("Tentukan tanggal yang akan dicantumkan pada dokumen NDA.");
      return;
    }

    const rawSelected = magangs.find((m) => Number(m.id) === magangId);
    const selected = rawSelected ? Object.fromEntries(Object.entries(rawSelected).map(([key, value]) => [key, typeof value === "string" ? escapePrintHtml(value) : value])) : null;
    if (!selected) {
      alert("Data peserta magang tidak ditemukan.");
      return;
    }

    if (selected.status_seleksi !== "diterima") { alert("Peserta harus diterima sebelum mencetak NDA."); return; }
    const fullDateText = formatIndonesianFullDateText(tanggal);
    const safeFilePart = (value: string) =>
      value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim();
    const printDocumentTitle = [
      "NDA",
      safeFilePart(String(rawSelected.nama || "Peserta Magang")),
    ].filter(Boolean).join(" - ");

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Gagal membuka jendela cetak. Mohon izinkan pop-up di browser Anda.");
      return;
    }

    let masterNda: Awaited<ReturnType<typeof getMagangNdaTemplate>>;
    try {
      masterNda = await getMagangNdaTemplate();
    } catch (error: unknown) {
      printWindow.close();
      const errorMessage = axios.isAxiosError<{ message?: string }>(error)
        ? error.response?.data?.message
        : undefined;
      alert(errorMessage || "Gagal memuat template NDA aktif untuk peserta magang.");
      return;
    }

    const masterTitle = masterNda.judul.trim();
    const firstPartyName = masterNda.nama_pihak_pertama.trim();
    const firstPartyInstitution = masterNda.instansi_pihak_pertama?.trim();
    if (!masterTitle || !firstPartyName || !firstPartyInstitution) {
      printWindow.close();
      alert("Lengkapi judul, nama pejabat, dan instansi pada master NDA aktif sebelum mencetak.");
      return;
    }

    const masterTitleHtml = escapePrintHtml(masterTitle);
    const masterTitleHeading = escapePrintHtml(masterTitle.toUpperCase());
    const firstPartyNameHtml = escapePrintHtml(firstPartyName);
    const firstPartyNipHtml = escapePrintHtml(masterNda.nip_pihak_pertama?.trim() || "-");
    const firstPartyPosition = masterNda.jabatan_pihak_pertama?.trim() || "-";
    const firstPartyPositionHtml = escapePrintHtml(firstPartyPosition);
    const firstPartyInstitutionHtml = escapePrintHtml(firstPartyInstitution);
    const masterClause = masterNda.klausul_perjanjian?.trim();
    const masterClauseHtml = masterClause
      ? `<p class="nda-master-clause"><strong>Klausul utama kerahasiaan:</strong><br>${escapePrintHtml(masterClause)}</p>`
      : "";

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <title>${escapePrintHtml(printDocumentTitle)}</title>
        <style>
          ${gayaKopSuratMagang}
          *, *:before, *:after {
            box-sizing: border-box;
          }
          body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 10pt;
            line-height: 1.45;
            color: #000;
            margin: 0;
            padding: 0;
            background-color: #fff;
          }
          p {
            margin-top: 0;
            margin-bottom: 8px;
            text-align: justify;
            text-justify: inter-word;
          }
          .party-block {
            margin-left: 15px;
            margin-bottom: 8px;
          }
          .table-party {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 4px;
          }
          .table-party td {
            padding: 1px 4px;
            vertical-align: top;
          }
          .table-party td.label {
            width: 85px;
          }
          .table-party td.colon {
            width: 15px;
            text-align: center;
          }
          .section-title {
            font-weight: bold;
            margin-top: 12px;
            margin-bottom: 4px;
            page-break-after: avoid;
          }
          .sub-block {
            padding-left: 15px;
          }
          .sub-block-2 {
            padding-left: 15px;
          }
          .nda-master-clause {
            white-space: pre-line;
          }
          .signature-container {
            margin-top: 40px;
            display: flex;
            justify-content: space-between;
            page-break-inside: avoid;
          }
          .signature-box {
            width: 45%;
            text-align: center;
          }
          .signature-title {
            font-weight: bold;
            margin-bottom: 2px;
          }
          .signature-role {
            margin-bottom: 60px;
          }
          .signature-name {
            font-weight: bold;
          }
          @media print {
            body {
              padding: 0;
              margin: 0;
            }
          }
        </style>
      </head>
      <body>

        ${kopSuratMagang(window.location.origin, `${masterTitleHeading}<br>
          ANTARA<br>
          ${escapePrintHtml(firstPartyInstitution.toUpperCase())}<br>
          DENGAN<br>
          PESERTA MAGANG<br>
          ${escapePrintHtml(String(rawSelected.nama_kampus || "").toUpperCase())}<br>
        `)}

        <p>
          <strong>${masterTitleHtml}</strong> (untuk selanjutnya disebut sebagai "Perjanjian") ini diadakan dan ditandatangani pada hari ${fullDateText}, antara:
        </p>

        <div class="party-block">
          <table class="table-party">
            <tr>
              <td class="label">1. Nama</td>
              <td class="colon">:</td>
              <td>${firstPartyNameHtml}</td>
            </tr>
            <tr>
              <td class="label">&nbsp;&nbsp;&nbsp;NIP</td>
              <td class="colon">:</td>
              <td>${firstPartyNipHtml}</td>
            </tr>
            <tr>
              <td class="label">&nbsp;&nbsp;&nbsp;Jabatan</td>
              <td class="colon">:</td>
              <td>${firstPartyPositionHtml}</td>
            </tr>
          </table>
          <p style="margin-left: 0;">
            yang bertindak sebagai dan atas nama ${firstPartyInstitutionHtml} untuk selanjutnya disebut sebagai <strong>PIHAK PERTAMA</strong>.
          </p>
        </div>

        <div class="party-block">
          <table class="table-party">
            <tr>
              <td class="label">2. Nama</td>
              <td class="colon">:</td>
              <td>${selected.nama}</td>
            </tr>
            <tr>
              <td class="label">&nbsp;&nbsp;&nbsp;NIM/NIS</td>
              <td class="colon">:</td>
              <td>${selected.nim || "-"}</td>
            </tr>
            <tr>
              <td class="label">&nbsp;&nbsp;&nbsp;Jurusan</td>
              <td class="colon">:</td>
              <td>${selected.jurusan || "-"}</td>
            </tr>
            <tr>
              <td class="label">&nbsp;&nbsp;&nbsp;Alamat</td>
              <td class="colon">:</td>
              <td>${selected.alamat || "-"}</td>
            </tr>
            <tr>
              <td class="label">&nbsp;&nbsp;&nbsp;Jabatan</td>
              <td class="colon">:</td>
              <td>Peserta Magang</td>
            </tr>
          </table>
          <p style="margin-left: 0;">
            yang bertindak sebagai peserta magang dari ${selected.nama_kampus} untuk selanjutnya disebut sebagai <strong>PIHAK KEDUA</strong>.
          </p>
        </div>

        <p>
          PIHAK PERTAMA dan PIHAK KEDUA selanjutnya bersama-sama dapat disebut "Para Pihak", atau masing-masing disebut "Pihak" dengan ini menjelaskan dan menyatakan sebagai berikut:
        </p>

        <p>
          Bahwa, dalam pelaksanaan kerja sama, Para Pihak akan saling bertukar informasi yang wajib dijaga kerahasiaannya.
        </p>

        <p>
          Bahwa, para Pihak merasa perlu untuk melindungi kepentingannya atas informasi yang diberikan kepada Pihak lainnya.
        </p>

        <p>
          Karenanya, Para Pihak dengan ini mengadakan Perjanjian ini, berdasarkan syarat-syarat dan ketentuan sebagai berikut:
        </p>

        <div class="section-title">1. PENGERTIAN</div>
        <div class="sub-block">
          <p>a. "Pihak Yang Mengungkapkan" berarti suatu Pihak yang memberikan Informasi Rahasia kepada Pihak lainnya;</p>
          <p>b. "Pihak Yang Menerima" berarti suatu Pihak yang menerima Informasi Rahasia dari Pihak lainnya;</p>
          <p>c. "Afiliasi" berarti setiap pihak, kerabat, anak perusahaan, atau induk perusahaan dari suatu Pihak, Perorangan atau perusahaan yang dikendalikan oleh, atau mengendalikan suatu Pihak;</p>
          <p>d. "Informasi Rahasia" berarti mencakup Informasi "Rahasia/Penting/Strategis" milik Pemerintah Daerah Provinsi Jawa Barat dapat berupa dokumen tercetak (hardcopy) atau file elektronik (softcopy), meliputi antara lain:</p>
          <div class="sub-block-2">
            <p>1) Data pribadi pegawai;</p>
            <p>2) Konfigurasi IT dan IP address;</p>
            <p>3) Password;</p>
            <p>4) Kode program (source code);</p>
            <p>5) Hasil scanning vulnerability/penetration testing;</p>
            <p>6) Hasil kajian risiko (risk assessment) dan hasil audit;</p>
            <p>7) Data lelang; dan</p>
            <p>8) Data/Informasi berkategori "Internal/Terbatas/Sensitif/Kritikal/Rahasia" lainnya milik Pemerintah Daerah Provinsi Jawa Barat.</p>
          </div>
        </div>

        <div class="section-title">2. KERAHASIAAN</div>
        <div class="sub-block">
          ${masterClauseHtml}
          <p>a. Pihak Yang Menerima dengan ini setuju bahwa Informasi Rahasia merupakan hak milik dari, dan dimiliki oleh Pihak Yang Mengungkapkan. Tidak ada satu ketentuan pun dalam Perjanjian ini yang memberikan pengertian atau penafsiran, atau dapat ditafsirkan bahwa setiap Informasi Rahasia yang diberikan, dikirimkan atau diungkapkan kepada Pihak Yang Menerima adalah bentuk dari pengalihan kepemilikan, hibah, pemberian opsi, atau pemberian lisensi hak kekayaan intelektual atas Informasi Rahasia;</p>
          <p>b. Dengan diberikan atau diungkapkannya Informasi Rahasia oleh Pihak Yang Mengungkapkan kepada Pihak Yang Menerima, Pihak Yang Menerima wajib untuk:</p>
          <div class="sub-block-2">
            <p>1) Tidak membocorkan Informasi Rahasia/Penting/Strategis kepada pihak manapun baik secara langsung maupun tidak langsung;</p>
            <p>2) Tidak mempergunakan Informasi Rahasia yang dapat merugikan Pihak Yang Mengungkapkan dan tidak, dengan cara melawan hukum atau dengan cara yang tidak etis, mempergunakan Informasi Rahasia untuk keuntungan dirinya sendiri atau pihak lain;</p>
            <p>3) Tidak memanfaatkan informasi yang diakses dari Pemerintah Daerah Provinsi Jawa Barat selama penugasan untuk kepentingan di luar pelaksanaan tugas dan pekerjaan yang diberikan;</p>
            <p>4) Menjaga kerahasiaannya dan memastikan bahwa Informasi Rahasia tidak diungkapkan kepada Personil atau Afiliasi kecuali dalam hal pengungkapan tersebut dipandang perlu untuk kepentingan pekerjaan dan atas dasar "perlu untuk diketahui" untuk kepentingan pekerjaan tanpa mengesampingkan ketentuan lain dari Perjanjian ini;</p>
            <p>5) Mengamankan seluruh informasi dan sistem informasi sesuai kebijakan yang ditetapkan Pemerintah Daerah Provinsi Jawa Barat;</p>
            <p>6) Tidak membuka Informasi Rahasia kepada pihak ketiga manapun kecuali sebelumnya telah mendapatkan persetujuan tertulis dari Pihak Yang Mengungkapkan;</p>
            <p>7) Tidak, atau mengizinkan pihak lain, termasuk Personil dan Afiliasinya, untuk membuat fotokopi/salinan atau mereproduksi dalam bentuk apapun, setiap Informasi Rahasia tanpa sebelumnya telah mendapatkan persetujuan tertulis dari Pihak Yang Mengungkapkan, kecuali yang secara wajar diperlukan untuk pekerjaan; dan</p>
            <p>8) Mematuhi seluruh kebijakan dan prosedur yang ditetapkan Pemerintah Daerah Provinsi Jawa Barat menyangkut keamanan informasi.</p>
          </div>
          <p>c. Kewajiban untuk menjaga Informasi Rahasia sebagaimana dimaksud dalam butir b di atas tidak berlaku dalam hal Informasi Rahasia:</p>
          <div class="sub-block-2">
            <p>1) Telah menjadi pengetahuan umum atau telah dipublikasikan kepada umum dengan cara yang tidak melanggar ketentuan kerahasiaan berdasarkan Perjanjian ini maupun ketentuan lain yang terkait dengannya;</p>
            <p>2) Telah diketahui oleh Pihak Yang Menerima sebelum Informasi Rahasia diberikan atau diungkapkan kepada Pihak Yang Menerima sebagaimana dibuktikan dengan bukti tertulis Pihak Yang Menerima; dan</p>
            <p>3) Disyaratkan untuk diungkapkan berdasarkan ketentuan hukum yang berlaku atau berdasarkan perintah badan peradilan atau instansi Pemerintah terkait.</p>
          </div>
        </div>

        <div class="section-title">3. PENGEMBALIAN DAN PEMUSNAHAN INFORMASI RAHASIA</div>
        <p>
          Atas permintaan Pihak Yang Mengungkapkan, Pihak Yang Menerima wajib mengembalikan seluruh dokumen atau fasilitas sistem informasi Pemerintah Daerah Provinsi Jawa Barat yang dipinjamkan selama penugasan saya, termasuk mengembalikan hak akses baik logic (User ID) maupun fisik (ID Card) yang saya terima sebagai bagian dari pelaksanaan tugas dan pekerjaan yang diberikan.
        </p>

        <div class="section-title">4. JANJI LEBIH LANJUT</div>
        <p>Untuk lebih lanjut menjaga kerahasiaan dari Informasi Rahasia, Pihak Yang Menerima wajib:</p>
        <div class="sub-block">
          <p>a. Membuat agar seluruh Informasi Rahasia dan seluruh informasi yang dihasilkan oleh Pihak Yang Menerima dari Informasi Rahasia terpisah dari dokumen dan catatan-catatan/rekaman-rekaman lain Pihak Yang Menerima dan mengatur serta memelihara tempat penyimpanan yang layak dan aman atas setiap Informasi Rahasia dalam bentuk apapun yang berada padanya; dan</p>
          <p>b. Untuk tidak menggunakan, mereproduksi, mengalih bentuk, atau menyimpan setiap dari Informasi Rahasia pada komputer atau sistem penerimaan informasi elektronik yang dapat diakses oleh eksternal atau mengirimkan Informasi Rahasia tersebut dalam bentuk apapun ke luar tempat usaha Pihak Yang Menerima.</p>
        </div>

        <div class="section-title">5. PEMULIHAN</div>
        <p>
          Para Pihak mengakui dan sepakat bahwa ganti rugi berupa uang mungkin bukan merupakan penggantian yang cukup dalam hal pelanggaran terhadap Perjanjian ini oleh Pihak Yang Menerima. Karenanya, Para Pihak sepakat bahwa Pihak Yang Mengungkapkan berhak untuk mendapatkan penetapan-penetapan atau putusan-putusan pengadilan yang memerintahkan Pihak Yang Menerima wajib untuk berbuat atau untuk tidak berbuat sesuatu, termasuk penetapan-penetapan pengadilan yang mewajibkan Pihak Yang Menerima untuk melaksanakan ketentuan Perjanjian ini dalam hal terjadinya pelanggaran terhadap Perjanjian ini, sebagai tambahan dari hak-hak pemulihan lain yang dimiliki oleh Pihak Yang Mengungkapkan berdasarkan ketentuan peraturan yang berlaku.
        </p>

        <div class="section-title">6. KEBERLAKUAN</div>
        <p>
          Perjanjian ini memiliki jangka waktu paling lama selama 1 (satu) tahun. Meskipun demikian, kewajiban-kewajiban untuk menjaga kerahasiaan dan pembatasan-pembatasan atas penggunaan dan pengungkapan Informasi Rahasia yang berlaku atas Pihak Yang Menerima berdasarkan Perjanjian ini akan tetap berlanjut walaupun perjanjian telah diselesaikan, tidak berjalan, dibatalkan atau terjadinya pengakhiran dari Perjanjian ini.
        </p>

        <div class="section-title">7. HUKUM YANG BERLAKU</div>
        <p>
          Perjanjian ini serta pelaksanaan dari dan penafsiran atas Perjanjian ini diatur oleh dan tunduk pada hukum Negara Republik Indonesia.
        </p>

        <div class="section-title">8. PERUBAHAN</div>
        <p>
          Setiap perubahan terhadap Perjanjian ini tidak berlaku dan tidak mengikat bagi Para Pihak kecuali apabila perubahan tersebut dituangkan secara tertulis dan ditandatangani oleh wakil-wakil yang sah dari Para Pihak. Setelah perubahan tersebut ditandatangani dengan sebagaimana mestinya oleh wakil-wakil yang sah dari Para Pihak, perubahan tersebut akan menjadi satu kesatuan dengan dan bagian yang tidak terpisahkan dari Perjanjian ini.
        </p>

        <div class="section-title">9. KESELURUHAN PERJANJIAN</div>
        <p>
          Perjanjian ini memuat keseluruhan perjanjian antara Para Pihak dalam Perjanjian ini yang berkaitan dengan materi pokok dari Perjanjian ini, dan menggantikan setiap dan semua perjanjian, komunikasi dan kesepahaman sebelumnya, baik secara tertulis atau lisan, mengenai materi pokok tersebut.
        </p>

        <p style="margin-top: 15px;">
          Demikian Perjanjian ini dibuat, yang masing-masing ditandatangani serta bermeterai cukup dengan sebagaimana mestinya oleh Para Pihak pada tanggal sebagaimana disebut di awal Perjanjian ini, dan masing-masing mempunyai kekuatan hukum yang sama.
        </p>

        <div class="signature-container">
          <div class="signature-box">
            <div class="signature-title">PIHAK PERTAMA</div>
            <div class="signature-role">${firstPartyPositionHtml},</div>
            <div class="signature-name">${firstPartyNameHtml}</div>
          </div>
          <div class="signature-box">
            <div class="signature-title">PIHAK KEDUA</div>
            <div class="signature-role">Peserta Magang,</div>
            <div class="signature-name">${selected.nama}</div>
          </div>
        </div>

        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMagang) return;

    // Validasi file size maksimal 2MB
    if (cvFile && cvFile.size > 2 * 1024 * 1024) {
      alert("Ukuran file CV Magang tidak boleh melebihi 2MB");
      return;
    }

    try {
      const payload = new FormData();
      appendIdentitasMagang(payload, formData);
      if (formData.alasan_perubahan) payload.append("alasan_perubahan", formData.alasan_perubahan);
      payload.append("nama", formData.nama);
      payload.append("nama_kampus", formData.nama_kampus);

      const effectiveBidangId = (!isAdminAptika && authBidang?.id)
        ? String(authBidang.id)
        : formData.bidang_id;

      if (effectiveBidangId) {
        payload.append("bidang_id", effectiveBidangId);
      }
      payload.append("tgl_mulai_magang", formData.tgl_mulai_magang);
      payload.append("tgl_selesai_magang", formData.tgl_selesai_magang);
      payload.append("sertifikat", formData.sertifikat);
      if (formData.keterangan) payload.append("keterangan", formData.keterangan);

      if (cvFile) {
        payload.append("cv_magang", cvFile);
      }

      await updateMagang(selectedMagang.id, payload);

      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      if (error?.response?.status === 413) {
        alert("Gagal menyimpan data: Ukuran file terlalu besar (Maksimal 2MB)");
      } else if (error?.response?.data?.message) {
        alert(`Gagal menyimpan data: ${error.response.data.message}`);
      } else {
        alert("Gagal menyimpan data. Pastikan semua field telah diisi dengan benar.");
      }
      console.error(error);
    }
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [filterBidang, setFilterBidang] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<FilterStatusMagang>("all");
  const [sortBy, setSortBy] = useState<SortMagang>("terbaru");
  const tableHeading = useRef<HTMLHeadingElement>(null);
  const tableData = magangs.filter(item => sesuaiStatusMagang(item, filterStatus));

  function showStatusTable(status: FilterStatusMagang) {
    handleResetFilter();
    setFilterStatus(status);
    tableHeading.current?.focus({ preventScroll: true });
    tableHeading.current?.scrollIntoView({ block: "start" });
  }

  const filteredMagangs = sortMagang(tableData.filter((item) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNama = (item.nama || "").toLowerCase().includes(q);
      const matchKampus = (item.nama_kampus || "").toLowerCase().includes(q);
      if (!matchNama && !matchKampus) return false;
    }

    if (filterBidang !== "all") {
      const itemBidangId = String(item.bidang_id || item.bidang?.id || "");
      if (itemBidangId !== filterBidang) return false;
    }

    return true;
  }), sortBy);

  const isFiltered = searchQuery.trim() !== "" || filterBidang !== "all" || filterStatus !== "all" || sortBy !== "terbaru";

  const handleResetFilter = () => {
    setSearchQuery("");
    setFilterBidang("all");
    setFilterStatus("all");
    setSortBy("terbaru");
  };


  return (
    <div className="flex flex-col gap-6 pb-6 font-sans">

      {/* ── HERO BANNER MAGANG (Golden Bokeh, Sunburst Glow & Academy Halo) ── */}
      <div
        className="relative overflow-hidden rounded-3xl shadow-xl"
        style={{
          background: "linear-gradient(135deg, #92400e 0%, #b45309 30%, #d97706 65%, #f59e0b 100%)",
        }}
      >
        {/* Top Shimmer Beam Golden */}
        <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-200/80 to-transparent pointer-events-none z-20" />

        {/* Warm Golden Bokeh Dot Texture */}
        <div
          className="absolute inset-0 opacity-[0.20] pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(254,240,138,0.45) 1.5px, transparent 1.5px)",
            backgroundSize: "22px 22px",
          }}
        />

        {/* Sunburst Ambient Warm Orbs */}
        <div className="absolute top-0 right-10 w-80 h-80 rounded-full bg-yellow-300/20 -translate-y-1/2 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-72 h-72 rounded-full bg-amber-400/25 translate-y-1/2 blur-3xl pointer-events-none" />

        {/* Floating Sunburst Orbital Contours */}
        <div className="absolute right-16 top-1/2 -translate-y-1/2 w-80 h-80 rounded-full border border-yellow-200/20 pointer-events-none" />
        <div className="absolute right-28 top-1/2 -translate-y-1/2 w-60 h-60 rounded-full border border-amber-200/25 pointer-events-none" />

        {/* Golden Sparkle Stars */}
        <div className="absolute right-80 top-5 pointer-events-none opacity-90 animate-pulse">
          <svg className="w-4 h-4 text-yellow-200" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0L14.59 9.41L24 12L14.59 14.59L12 24L9.41 14.59L0 12L9.41 9.41L12 0Z" />
          </svg>
        </div>
        <div className="absolute right-16 bottom-4 pointer-events-none opacity-80 animate-pulse" style={{ animationDelay: "1.2s" }}>
          <svg className="w-3.5 h-3.5 text-amber-200" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0L14.59 9.41L24 12L14.59 14.59L12 24L9.41 14.59L0 12L9.41 9.41L12 0Z" />
          </svg>
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 px-7 py-7 sm:px-9">
          {/* Left: Icon + Text */}
          <div className="flex items-start sm:items-center gap-5">
            {/* Academy Glowing Halo */}
            <div className="relative flex-shrink-0 mt-0.5 sm:mt-0">
              <div className="absolute -inset-2 bg-gradient-to-r from-yellow-300 to-amber-500 rounded-2xl blur-md opacity-60" />
              <div className="relative w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/40 shadow-xl shadow-amber-950/40">
                <GraduationCap size={34} className="text-white drop-shadow-sm" />
              </div>
            </div>

            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-xs font-bold text-yellow-100 tracking-wide mb-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-300 animate-pulse" />
                <span>PROGRAM PENGEMBANGAN TALENTA DIGITAL</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight drop-shadow-sm">
                Magang
              </h1>
              <p className="text-sm text-amber-50/95 mt-1.5 font-normal">
                Dashboard monitoring dan pendataan Magang
              </p>
            </div>
          </div>

          {/* Right: Vector SVG Illustration (Laptop + Topi Wisuda + Dokumen + Daun) */}
          <div className="hidden md:flex items-center justify-end flex-shrink-0 pr-2 select-none pointer-events-none">
            <svg width="360" height="118" viewBox="0 0 360 118" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="magangScreenGrad" x1="115" y1="16" x2="245" y2="96" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#b45309" />
                  <stop offset="55%" stopColor="#d97706" />
                  <stop offset="100%" stopColor="#fbbf24" />
                </linearGradient>
                <linearGradient id="magangDocGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                  <stop offset="100%" stopColor="#e8f3ff" stopOpacity="0.92" />
                </linearGradient>
              </defs>

              {/* Soft glow behind laptop */}
              <ellipse cx="182" cy="64" rx="125" ry="48" fill="white" opacity="0.12" />

              {/* Left tropical leaves */}
              <g opacity="0.92">
                <path d="M58 106 C34 96, 22 76, 24 54 C42 60, 56 78, 58 106 Z" fill="#2dd4bf" opacity="0.75" />
                <path d="M68 108 C42 88, 36 62, 46 40 C62 52, 70 78, 68 108 Z" fill="#34d399" opacity="0.85" />
                <path d="M46 40 L64 104" stroke="#a7f3d0" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
                <path d="M76 106 C58 92, 56 70, 68 52 C78 64, 80 86, 76 106 Z" fill="#60a5fa" opacity="0.65" />
              </g>

              {/* Right tropical leaves */}
              <g opacity="0.92">
                <path d="M302 106 C326 96, 338 76, 336 54 C318 60, 304 78, 302 106 Z" fill="#2dd4bf" opacity="0.75" />
                <path d="M292 108 C318 88, 324 62, 314 40 C298 52, 290 78, 292 108 Z" fill="#34d399" opacity="0.85" />
                <path d="M314 40 L296 104" stroke="#a7f3d0" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
                <path d="M284 106 C302 92, 304 70, 292 52 C282 64, 280 86, 284 106 Z" fill="#93c5fd" opacity="0.65" />
              </g>

              {/* Left Floating Clipboard / Profile Card (tilted -10deg) */}
              <g transform="rotate(-10 86 64)">
                <rect x="54" y="24" width="60" height="78" rx="9" fill="url(#magangDocGrad)" stroke="white" strokeWidth="1.5" />
                {/* Clipboard top clip */}
                <rect x="73" y="19" width="22" height="8" rx="3" fill="#60a5fa" />
                {/* Avatar circle */}
                <circle cx="71" cy="43" r="8" fill="#dbeafe" />
                <circle cx="71" cy="41" r="3" fill="#2563eb" />
                <path d="M65 48 C66.5 45, 75.5 45, 77 48" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" />
                {/* Lines next to avatar */}
                <rect x="83" y="38" width="22" height="4" rx="2" fill="#3b82f6" opacity="0.85" />
                <rect x="83" y="45" width="15" height="3.5" rx="1.75" fill="#93c5fd" />
                {/* Checklist rows */}
                <rect x="63" y="58" width="42" height="4" rx="2" fill="#bfdbfe" />
                <rect x="63" y="67" width="36" height="4" rx="2" fill="#bfdbfe" />
                <rect x="63" y="76" width="40" height="4" rx="2" fill="#bfdbfe" />
                <rect x="63" y="85" width="26" height="4" rx="2" fill="#93c5fd" />
              </g>

              {/* Right Floating Clipboard / Checklist Card (tilted +10deg) */}
              <g transform="rotate(10 274 64)">
                <rect x="246" y="24" width="60" height="78" rx="9" fill="url(#magangDocGrad)" stroke="white" strokeWidth="1.5" />
                {/* Clipboard top clip */}
                <rect x="265" y="19" width="22" height="8" rx="3" fill="#38bdf8" />
                {/* Header bar */}
                <rect x="255" y="34" width="30" height="4.5" rx="2.25" fill="#2563eb" opacity="0.85" />
                {/* Bullet rows */}
                <circle cx="259" cy="49" r="3.5" fill="#34d399" />
                <rect x="266" y="47" width="31" height="4" rx="2" fill="#bfdbfe" />
                <circle cx="259" cy="61" r="3.5" fill="#3b82f6" />
                <rect x="266" y="59" width="28" height="4" rx="2" fill="#bfdbfe" />
                <circle cx="259" cy="73" r="3.5" fill="#38bdf8" />
                <rect x="266" y="71" width="31" height="4" rx="2" fill="#bfdbfe" />
                {/* Bottom badge */}
                <rect x="255" y="83" width="24" height="7" rx="3.5" fill="#dbeafe" />
              </g>

              {/* Centerpiece Laptop */}
              <g>
                {/* Laptop Outer Frame / Bezel */}
                <rect x="114" y="16" width="132" height="84" rx="9" fill="#0f2952" stroke="#93c5fd" strokeWidth="1.5" />
                {/* Laptop Glowing Screen */}
                <rect x="120" y="22" width="120" height="72" rx="5" fill="url(#magangScreenGrad)" />
                {/* Screen decorative inner circles */}
                <circle cx="225" cy="34" r="18" fill="white" opacity="0.1" />
                <circle cx="136" cy="82" r="22" fill="white" opacity="0.08" />

                {/* Graduation Cap on Laptop Screen */}
                <g transform="translate(180, 54)">
                  {/* Cap Top Diamond */}
                  <polygon points="0,-18 32,-5 0,8 -32,-5" fill="#ffffff" />
                  <polygon points="0,-16 28,-5 0,6 -28,-5" fill="#f0f7ff" />
                  {/* Cap Skull Base */}
                  <path d="M-17,2 L-17,13 C-17,18 17,18 17,13 L17,2 L0,9 Z" fill="#dbeafe" />
                  {/* Tassel */}
                  <circle cx="0" cy="-5" r="2.5" fill="#fbbf24" />
                  <path d="M0,-5 Q18,-2 23,12" stroke="#fbbf24" strokeWidth="2" fill="none" strokeLinecap="round" />
                  <circle cx="23" cy="13" r="2.2" fill="#fbbf24" />
                </g>

                {/* Laptop Keyboard Base */}
                <path d="M98 99 H262 L254 107 C252 109 249 110 245 110 H115 C111 110 108 109 106 107 L98 99 Z" fill="#e2e8f0" />
                <path d="M98 99 H262 L259 103 H101 L98 99 Z" fill="#f8fafc" />
                {/* Trackpad notch */}
                <rect x="166" y="99" width="28" height="3" rx="1.5" fill="#94a3b8" />
              </g>

              {/* Sparkle dots */}
              <circle cx="102" cy="22" r="2.5" fill="white" opacity="0.65" />
              <circle cx="262" cy="18" r="2" fill="white" opacity="0.65" />
              <circle cx="42" cy="48" r="2" fill="#bae6fd" opacity="0.6" />
              <circle cx="322" cy="44" r="2.5" fill="#bae6fd" opacity="0.6" />
            </svg>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kartuStatusMagang.map(({ value, label, Icon, accent, stripe }) => {
          const count = magangs.filter(item => sesuaiStatusMagang(item, value)).length;
          return (
            <button key={value} type="button" onClick={() => showStatusTable(value)}
              aria-controls="tabel-peserta-magang" aria-pressed={filterStatus === value}
              className={`group relative overflow-hidden rounded-2xl border bg-white/70 p-4 text-left shadow-sm backdrop-blur-md transition hover:border-blue-300 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-[#071733]/90 ${filterStatus === value ? "border-blue-500 ring-1 ring-blue-500" : "border-slate-200/80 dark:border-slate-800"}`}>
              <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${stripe}`} />
              <span className="flex items-center justify-between gap-3">
                <span>
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</span>
                  <span className="mt-1.5 block text-2xl font-black leading-none text-slate-900 dark:text-white">{count}</span>
                </span>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accent}`}><Icon size={19} aria-hidden="true" /></span>
              </span>
              <span className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                Lihat data <ArrowDownRight size={14} aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>

      {/* ── DAFTAR PESERTA MAGANG (Header + Filter + Tabel) ── */}
      <div id="tabel-peserta-magang" className="bg-white/60 dark:bg-[#071733]/80 backdrop-blur-md rounded-3xl p-6 shadow-sm border border-white/70 dark:border-slate-800">
        {/* Header Card */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0 shadow-sm">
              <ClipboardList size={20} />
            </div>
            <div>
              <h2 ref={tableHeading} tabIndex={-1} className="scroll-mt-28 text-base font-extrabold leading-tight text-slate-800 dark:text-white">
                {filterStatus === "Menunggu seleksi" ? "Daftar Pendaftar Magang" : "Daftar Peserta Magang"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {filterStatus === "all" ? "Informasi pendaftaran dan status magang" : filterStatus}
                {isFiltered && ` (${filteredMagangs.length} dari ${tableData.length} data)`}
              </p>
            </div>
          </div>
          <div className="relative flex items-stretch self-end rounded-xl border border-amber-400 bg-amber-50 shadow-sm sm:self-auto dark:border-amber-700 dark:bg-slate-900">
            {!authUser?.is_magang && (
              <button type="button" onClick={() => handleOpenModal("add")}
                className="flex items-center gap-2 whitespace-nowrap rounded-l-[11px] bg-amber-500 px-3 py-2.5 text-[13px] font-semibold text-white transition hover:bg-amber-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 sm:px-4">
                <Plus size={16} />
                Tambah Data Magang
              </button>
            )}
            <div className={`flex items-center px-1 ${authUser?.is_magang ? "" : "border-l border-amber-300 dark:border-amber-700"}`}>
              <SalinLinkPendaftaranMagang iconOnly />
            </div>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 py-4">
          {/* Search */}
          <div className="relative lg:w-[240px] flex-shrink-0">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama atau kampus..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 text-[12.5px] bg-white dark:bg-[#0b1630] border border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all dark:text-slate-200"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3 flex-1 lg:justify-end">
            <select
              value={filterBidang}
              onChange={(e) => setFilterBidang(e.target.value)}
              className="sm:w-[190px] px-3 py-2.5 text-[12.5px] bg-white dark:bg-[#0b1630] border border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">Semua Bidang / Unit Kerja</option>
              {bidangs.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            <select aria-label="Filter status magang"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as FilterStatusMagang)}
              className="sm:w-[190px] px-3 py-2.5 text-[12.5px] bg-white dark:bg-[#0b1630] border border-slate-200 dark:border-slate-700 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">Semua Status Magang</option>
              {statusMagang.map(status => <option key={status} value={status}>{status}</option>)}
            </select>

            <select aria-label="Urutkan peserta magang" value={sortBy} onChange={e => setSortBy(e.target.value as SortMagang)}
              className="sm:w-[205px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[12.5px] text-slate-700 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <option value="terbaru">Pendaftaran terbaru</option>
              <option value="terlama">Pendaftaran terlama</option>
              <option value="nama_az">Nama A–Z</option>
              <option value="nama_za">Nama Z–A</option>
              <option value="kampus_az">Kampus A–Z</option>
              <option value="kampus_za">Kampus Z–A</option>
            </select>

            {isFiltered && (
              <button
                onClick={handleResetFilter}
                title="Reset Filter"
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-[12px] font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all border border-slate-200 dark:border-slate-700 flex-shrink-0"
              >
                <RotateCcw size={14} />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Tabel */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#0b1630]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse table-auto">
              <thead>
                <tr className="bg-[#f1f5fb] dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-slate-800">
                  <th className="px-3 py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide w-10 text-center">No</th>
                  <th className="px-3 py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide">Nama</th>
                  <th className="px-3 py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide">Kampus</th>
                  <th className="px-3 py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide">Bidang</th>
                  <th className="px-3 py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide">Periode</th>
                  <th className="px-3 py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide">Status Magang</th>
                  <th className="px-3 py-3 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide text-center w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-sm text-slate-500">Memuat data...</td>
                  </tr>
                ) : filteredMagangs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-sm text-slate-500">
                      {isFiltered ? "Tidak ada data yang sesuai filter." : "Belum ada data magang."}
                    </td>
                  </tr>
                ) : (
                  filteredMagangs.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-3 py-3 text-[12.5px] text-slate-700 dark:text-slate-300 font-semibold text-center">{idx + 1}</td>
                      <td className="px-3 py-3 text-[12.5px] font-bold text-slate-800 dark:text-white max-w-[170px]">{item.nama}<span className="mt-1 block text-[10px] font-normal text-slate-400">Daftar {item.created_at ? new Date(item.created_at).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" }) : "—"}</span></td>
                      <td className="px-3 py-3 text-[12px] text-slate-500 dark:text-slate-400 max-w-[170px] leading-snug">{item.nama_kampus}</td>
                      <td className="px-3 py-3">
                        {item.bidang ? (
                          <span className="inline-block max-w-[170px] text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-1 rounded-md leading-snug">
                            {item.bidang.name}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs italic">-</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-[12px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDate(item.tgl_mulai)} - {formatDate(item.tgl_selesai)}
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap border ${item.status_magang === 'Sedang magang' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                          item.status_magang === 'Selesai magang' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                            'bg-slate-50 text-slate-600 border-slate-200'
                          }`}>
                          {item.status_magang}
                        </span>

                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button onClick={() => handleOpenModal("view", item)} className="w-7 h-7 flex items-center justify-center text-blue-600 bg-blue-50/60 border border-blue-100 hover:bg-blue-100 rounded-md transition-colors" title="Lihat Detail dan Proses Magang">
                            <Eye size={14} />
                          </button>
                          <button hidden={!!authUser?.is_magang} disabled={!!item.disahkan_at || !!item.dinilai_at} onClick={() => handleOpenModal("edit", item)} className="w-7 h-7 flex items-center justify-center text-blue-600 bg-blue-50/60 border border-blue-100 hover:bg-blue-100 rounded-md transition-colors" title="Edit">
                            <Pencil size={13} />
                          </button>
                          <button hidden={!!authUser?.is_magang} disabled={deleting} onClick={() => { setDeleteError(""); setDeleteTarget(item); }} className="w-7 h-7 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-md transition-colors" title="Hapus">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {deleteTarget && createPortal(<ConfirmModal
        isOpen={true}
        title="Hapus peserta magang"
        message={deleteError || `Hapus data magang ${deleteTarget.nama}? Berkas magang terkait akan dihapus.${deleteTarget.user_id ? " Akun login peserta juga akan dihapus dan sesi login dicabut." : ""}`}
        onClose={() => { if (!deleting) { setDeleteTarget(null); setDeleteError(""); } }}
        onConfirm={handleDelete}
        loading={deleting}
      />, document.body)}

      {/* ── MODAL FORM ── */}
      <Modal
        key={isModalOpen ? modalMode : "closed"}
        isOpen={isModalOpen}
        onClose={() => { detailRequest.current = null; setIsModalOpen(false); }}
        title={modalMode === "add" ? "Tambah Data Magang" : modalMode === "edit" ? "Edit Data Magang" : "Detail Peserta Magang"}
        size="xl"
        allowFullscreen={modalMode === "view"}
      >
        {modalMode === "view" ? (
          detailStatus === "loading" ? <p role="status" className="p-4 text-sm">Memuat detail peserta…</p>
            : detailStatus === "error" || !selectedMagang ? <p role="alert" className="p-4 text-sm text-red-700">Detail peserta gagal dimuat. Tutup dan buka kembali detail untuk mencoba lagi.</p>
            : <MagangDetailPeserta key={selectedMagang.id} participant={selectedMagang}
            onSaved={async (updated) => {
              if (updated) {
                setSelectedMagang((current: { id: number } | null) => current?.id === updated.id ? updated : current);
                setMagangs(current => current.map(participant => participant.id === updated.id ? updated : participant));
                return;
              }
              setIsModalOpen(false);
              await fetchData();
            }}
            onNda={(tanggal) => handlePrintNda(selectedMagang.id, tanggal)}
            onPublishCertificate={() => handlePublishCertificate(selectedMagang)} />
        ) : modalMode === "add" ? (
          <FormPendaftaranMagang onClose={() => setIsModalOpen(false)} onRegistered={fetchData} />
        ) : (
          <FormValidasiMagang onSubmit={handleSave} className="space-y-5">
            {modalMode === "edit" && selectedMagang?.status_seleksi !== "menunggu" && <label className="block text-sm font-medium">Alasan koreksi identitas / periode
              <textarea required maxLength={2000} value={formData.alasan_perubahan} onChange={e => setFormData({ ...formData, alasan_perubahan: e.target.value })} className="block w-full border rounded-lg p-2 mt-1" />
              <span className="text-xs text-amber-800">Perubahan dicatat. Validasi NDA dan surat terkait perlu ditinjau ulang setelah identitas atau periode dikoreksi.</span>
            </label>}
            <IdentitasMagangFields value={formData} onChange={identity => setFormData({ ...formData, ...identity })} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                  placeholder="Masukkan nama"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Kampus / Sekolah <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.nama_kampus}
                  onChange={(e) => setFormData({ ...formData, nama_kampus: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                  placeholder="Masukkan institusi"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bidang Tujuan Magang {!isAdminAptika && authBidang && <span className="text-slate-400 font-normal"></span>} <span className="text-red-500">*</span>
                </label>
                {isAdminAptika ? (
                  <select
                    required
                    value={formData.bidang_id}
                    onChange={(e) => setFormData({ ...formData, bidang_id: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all bg-white"
                  >
                    <option value="">-- Pilih Bidang / Unit Kerja --</option>
                    {bidangs.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="w-full border border-slate-200 bg-slate-50/90 rounded-lg px-3 py-2 text-sm font-semibold text-blue-700 flex items-center justify-between">
                    <span>{authBidang?.name ? `${authBidang.name} (${authBidang.code})` : "Bidang Pengguna"}</span>
                    <span className="text-xs font-normal text-slate-400 italic">Terisi otomatis</span>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tanggal Mulai <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={formData.tgl_mulai_magang}
                  onChange={(e) => setFormData({ ...formData, tgl_mulai_magang: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tanggal Selesai <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  min={formData.tgl_mulai_magang || undefined}
                  value={formData.tgl_selesai_magang}
                  onChange={(e) => setFormData({ ...formData, tgl_selesai_magang: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status Magang</label>
                <div className={`w-full rounded-lg px-3 py-2 text-sm font-semibold border ${currentStatus === 'Sedang magang' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                    currentStatus === 'Selesai magang' ? 'bg-green-50 text-green-700 border-green-200' :
                      currentStatus === 'Belum mulai' ? 'bg-slate-50 text-slate-700 border-slate-200' :
                        'bg-slate-50 text-slate-400 border-slate-200'
                  }`}>
                  {currentStatus}
                </div>
              </div>

            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Upload CV (PDF/JPG/PNG)</label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 transition-all cursor-pointer border border-slate-200 rounded-xl p-1"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Keterangan (Opsional)</label>
              <textarea
                value={formData.keterangan}
                onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                rows={3}
                placeholder="Masukkan keterangan jika ada..."
              ></textarea>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-xl transition-all"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-all shadow-sm"
              >
                Simpan Data
              </button>
            </div>
          </FormValidasiMagang>
        )}
      </Modal>

    </div>
  );
}

