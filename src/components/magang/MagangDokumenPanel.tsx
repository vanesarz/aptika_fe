"use client";

import { Award } from "lucide-react";
import { TautanDokumenMagang } from "./TautanDokumenMagang";
import { isMagangPeriodEnded, MagangWorkflow } from "@/services/magangWorkflow";

export const escapeMagangHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function MagangDokumenPanel({ participant: p, canManage, busy, action, isParticipant, certificateReady, onPublishCertificate }: {
  participant: MagangWorkflow; canManage: boolean; busy: boolean;
  action: (work: () => Promise<unknown>, keepOpen?: boolean) => Promise<void>;
  isParticipant: boolean; certificateReady: boolean; onPublishCertificate: () => Promise<unknown>;
}) {
  return <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"><Award size={19} aria-hidden="true" /></span>
      <div><h4 className="font-semibold text-slate-900 dark:text-slate-100">Sertifikat selesai magang</h4><p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Sertifikat diterbitkan setelah seluruh persyaratan magang selesai.</p></div>
    </div>
    <CertificateDocument participant={p} isParticipant={isParticipant} canManage={canManage}
      busy={busy} action={action} certificateReady={certificateReady} onPublishCertificate={onPublishCertificate} />
  </div>;
}

function CertificateDocument({ participant: p, isParticipant, canManage, busy, action, certificateReady, onPublishCertificate }: {
  participant: MagangWorkflow; isParticipant: boolean; canManage: boolean;
  busy: boolean; action: (work: () => Promise<unknown>, keepOpen?: boolean) => Promise<void>;
  certificateReady: boolean; onPublishCertificate: () => Promise<unknown>;
}) {
  if (p.sertifikat_file) {
    return <TautanDokumenMagang label="Sertifikat magang" downloadFilename={`Sertifikat Magang - ${p.nama}.pdf`} href={p.sertifikat_file} authenticated={isParticipant} />;
  }
  const pendingRequirements = [
    p.status_seleksi !== "diterima" ? "seleksi belum diterima" : "",
    !isMagangPeriodEnded(p.tgl_selesai) ? "periode magang belum selesai" : "",
    !p.nda_validated_at ? "NDA belum disetujui" : "",
    !p.dinilai_at ? "penilaian belum disimpan" : "",
  ].filter(Boolean);

  return <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"><Award size={17} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Sertifikat magang</p>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{certificateReady ? "Siap diterbitkan" : `Menunggu ${pendingRequirements.join(", ") || "pembaruan data"}.`}</p>
      </div>
      {canManage && certificateReady && <button type="button" disabled={busy} onClick={() => action(onPublishCertificate, true)} className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
        <Award size={16} aria-hidden="true" />{busy ? "Memproses..." : "Terbitkan sertifikat"}
      </button>}
    </div>
  </div>;
}
