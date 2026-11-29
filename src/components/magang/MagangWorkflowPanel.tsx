"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, FolderOpen, Printer, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { isMagangPeriodEnded, MagangWorkflow, OpsiMagang, opsiMagang, seleksiMagang, validasiNdaMagang, sahkanMagang, aturPengingatMagang, aktivasiAkunMagang } from "@/services/magangWorkflow";
import { api, deleteMagangNda, uploadMagangNda } from "@/services/api";
import { MagangDokumenPanel } from "./MagangDokumenPanel";
import { MagangPenilaianPanel } from "./MagangPenilaianPanel";
import axios from "axios";
import { TautanDokumenMagang } from "./TautanDokumenMagang";
import { FormValidasiMagang } from "./FormValidasiMagang";
import ConfirmModal from "@/components/ui/ConfirmModal";

export function MagangWorkflowPanel({ participant: p, onSaved, onNda, onPublishCertificate, section = "semua" }: {
  section?: "semua" | "proses" | "dokumen" | "penilaian";
  participant: MagangWorkflow; onSaved: (participant?: MagangWorkflow) => Promise<void>; onNda: (tanggal: string) => void | Promise<void>;
  onPublishCertificate: () => Promise<unknown>;
}) {
  const proses = section === "semua" || section === "proses";
  const dokumen = section === "semua" || section === "dokumen";
  const penilaian = section === "semua" || section === "penilaian";
  const { user, isAdminAptika } = useAuthStore();
  const [busy, setBusy] = useState(false);
  const [ndaApprovalOpen, setNdaApprovalOpen] = useState(false);
  const [error, setError] = useState("");
  const [options, setOptions] = useState<OpsiMagang | null>(null);
  const [note, setNote] = useState(p.catatan_seleksi || "");
  const [mentorId, setMentorId] = useState(String(p.mentor_id || user?.id || ""));
  const [matchingMajor, setMatchingMajor] = useState(false);
  const [notice, setNotice] = useState("");
  const [days, setDays] = useState((p.pengingat_hari ?? [14, 7]).join(", "));
  const [number, setNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const ndaUploadRef = useRef<HTMLInputElement>(null);
  const [ndaDate, setNdaDate] = useState(() => new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date()));
  const [ndaUploadFile, setNdaUploadFile] = useState<File | null>(null);
  const [removeNdaFile, setRemoveNdaFile] = useState(false);
  const canManage = !user?.is_magang && (isAdminAptika || user?.role === "admin" || !p.mentor_id || p.mentor_id === user?.id);
  const ndaStatus = p.nda_validated_at ? "Disetujui" : p.nda_file ? "Menunggu persetujuan" : "Belum diunggah";
  const periodEnded = isMagangPeriodEnded(p.tgl_selesai);
  const certificateReady = p.status_seleksi === "diterima" && periodEnded && !!p.nda_validated_at && !!p.dinilai_at;
  const ndaDateText = ndaDate
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${ndaDate}T00:00:00Z`))
    : "";
  const ndaBlocks = !!options?.nda_wajib_sebelum_penilaian && !p.nda_validated_at;
  const mentor = options?.mentors.find(m => m.id === Number(mentorId));
  const button = "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-700 px-3.5 py-2 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900";
  const actionButton = "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900";
  const primaryAction = `${actionButton} bg-blue-700 text-white hover:bg-blue-800`;
  const secondaryAction = `${actionButton} border border-blue-200 bg-blue-50 text-blue-800 hover:border-blue-300 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900`;
  const field = "mt-1.5 block w-full rounded-xl border border-slate-200 bg-white p-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-900";
  const inset = "rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/50";
  const muted = "text-sm text-slate-600 dark:text-slate-300";
  const warning = "flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200";
  useEffect(() => {
    let active = true;
    if (user?.is_magang) return;
    opsiMagang(p.bidang_id).then(data => { if (active) setOptions(data); })
      .catch(() => { if (active) setError("Gagal memuat daftar mentor dan konfigurasi magang. Buka ulang detail untuk mencoba lagi."); });
    return () => { active = false; };
  }, [p.bidang_id, user?.is_magang]);
  const action = async (work: () => Promise<unknown>, keepOpen = false) => {
    setBusy(true); setError("");
    try { const result = await work(); const response = result as { data?: { warning?: string; data?: MagangWorkflow } };
      if (response?.data?.warning) setError(response.data.warning);
      else setNotice("Perubahan berhasil diproses.");
      if (keepOpen && response?.data?.data) await onSaved({ ...p, ...response.data.data });
      else await onSaved(); }
    catch (err) { setError(axios.isAxiosError(err) ? err.response?.data?.message || "Tindakan gagal disimpan." : err instanceof Error ? err.message : "Tindakan gagal disimpan."); }
    finally { setBusy(false); }
  };
  const approveNda = async () => {
    await action(() => validasiNdaMagang(p.id), true);
    setNdaApprovalOpen(false);
  };
  async function saveNdaFile() {
    if (busy) return;
    if (!removeNdaFile && !ndaUploadFile) {
      setError("Pilih dokumen NDA PDF terlebih dahulu.");
      return;
    }

    setBusy(true);
    setNotice("");
    setError("");
    try {
      if (removeNdaFile) {
        await deleteMagangNda(p.id);
        await onSaved({ ...p, nda_file: undefined, nda_validated_at: undefined });
        setNotice("Dokumen NDA berhasil dihapus.");
      } else if (ndaUploadFile) {
        const response = await uploadMagangNda(p.id, ndaUploadFile);
        await onSaved({ ...p, nda_file: response.data.nda_file, nda_validated_at: undefined });
        setNotice(p.nda_file ? "Dokumen NDA berhasil diganti." : "Dokumen NDA berhasil diunggah.");
      }
      if (ndaUploadRef.current) ndaUploadRef.current.value = "";
      setNdaUploadFile(null);
      setRemoveNdaFile(false);
    } catch (err) {
      setError(axios.isAxiosError(err) ? err.response?.data?.message || "Dokumen NDA gagal diperbarui." : "Dokumen NDA gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }
  const registrationFiles = p.lampiran_pendaftaran?.filter(file => file.jenis !== "pedoman_kampus");
  return <section className={section === "penilaian" ? "space-y-4" : "space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6 [&_form]:rounded-2xl [&_form]:bg-slate-50/60 [&_form]:p-4 dark:[&_form]:bg-slate-800/40"}>
    {section !== "penilaian" && <>
      <h3 className="text-lg font-bold text-slate-900 dark:text-white">{section === "dokumen" ? "Dokumen peserta" : "Pengelolaan magang"}</h3>
      <p className="text-sm text-slate-500">{section === "dokumen" ? "Berkas pendaftaran, NDA, dan dokumen akhir dalam satu tempat." : "Tinjau pendaftaran, kelola akun, dan pantau tindak lanjut magang."}</p>
    </>}
    {section === "semua" && <dl className="grid grid-cols-2 gap-2 text-sm">
      <dt>Akun login</dt><dd>{p.email_login || "Dibuat saat approval"}{p.user_id ? " · aktif" : " · menunggu approval mentor"}</dd>
      <dt>NIM / NIS</dt><dd>{p.nim || "Belum dilengkapi"}</dd>
      <dt>Jurusan</dt><dd>{p.jurusan || "Belum dilengkapi"}</dd>
      <dt>Laptop</dt><dd>{p.memiliki_laptop ? "Tersedia" : "Belum tersedia"}</dd>
      <dt>Email</dt><dd className="break-all">{p.email || "—"}</dd>
      <dt>Telepon</dt><dd>{p.telepon || "—"}</dd>
      <dt>Status seleksi</dt><dd className="capitalize">{p.status_seleksi}</dd>
      <dt>NDA</dt><dd>{ndaStatus}</dd>
    </dl>}
    {dokumen && (p.cv_magang || !!registrationFiles?.length) && (
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"><FolderOpen size={19} aria-hidden="true" /></span>
          <div><h4 className="font-semibold text-slate-900 dark:text-slate-100">Berkas pendaftaran</h4><p className="text-xs text-slate-500 dark:text-slate-400">Dokumen yang disertakan saat mendaftar.</p></div>
        </div>
        <div className="space-y-2">
          {p.cv_magang && <TautanDokumenMagang label="Curriculum vitae (CV)" href={p.cv_magang} />}
          {registrationFiles?.map(file => (
            <TautanDokumenMagang key={file.jenis} label={file.label} downloadFilename={file.nama} href={file.url} authenticated />
          ))}
        </div>
      </section>
    )}
    {notice && <p role="status" className="text-sm text-blue-700">{notice}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {proses && p.status_seleksi === "menunggu" && canManage && <FormValidasiMagang className="space-y-3" onSubmit={e => { e.preventDefault(); action(() => seleksiMagang(p.id, "diterima", note, Number(mentorId), matchingMajor)); }}>
      <label className="block text-sm">Mentor penanggung jawab<select required className={field} value={mentorId} onChange={e => setMentorId(e.target.value)}>
        <option value="">Pilih mentor</option>{options?.mentors.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select></label>
      <p className="text-xs text-slate-600">{mentor?.kuota != null ? `Batas yang dikonfigurasi untuk mentor ini: ${mentor.kuota} peserta bersamaan.` : "Kuota mentor belum ditetapkan. Pastikan kapasitas pendampingan tersedia sebelum menerima peserta."}</p>
      <label className="flex gap-2 text-sm"><input required type="checkbox" checked={matchingMajor} onChange={e => setMatchingMajor(e.target.checked)} />Saya telah meninjau CV, jurusan, laptop, dan kesesuaian penugasan. Jurusan peserta sesuai.</label>
      <p className="text-xs text-slate-600">Pastikan latar belakang pendidikan dan perangkat peserta sesuai kebutuhan penugasan.</p>
      <label className="block text-sm">Catatan seleksi<textarea maxLength={2000} value={note} onChange={e => setNote(e.target.value)} className={field} /></label>
      <div className="flex gap-2"><button disabled={busy || !options} className={button}>Terima peserta</button>
      <button type="button" disabled={busy} className={button} onClick={() => action(() => seleksiMagang(p.id, "ditolak", note))}>Tolak peserta</button></div>
    </FormValidasiMagang>}
    {proses && p.catatan_seleksi && <p className="text-sm">Catatan seleksi: {p.catatan_seleksi}</p>}
    {proses && p.status_seleksi === "ditolak" && canManage && <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800"><h4 className="font-bold">Pemberitahuan hasil seleksi</h4><p>Email penolakan ditujukan ke {p.email}. Catatan seleksi internal tidak disertakan.</p><button type="button" disabled={busy} className={button} onClick={() => action(() => api.post(`/magang/${p.id}/pemberitahuan-penolakan`))}>Kirim ulang email penolakan</button></div>}
    {p.status_seleksi === "diterima" && <>
      {proses && !p.user_id && canManage && <button disabled={busy} className={button} onClick={() => action(() => aktivasiAkunMagang(p.id))}>Buat akun peserta lama yang sudah diterima</button>}
      {dokumen && <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/40">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><ShieldCheck size={19} aria-hidden="true" /></span>
            <div><h4 className="font-semibold text-slate-900 dark:text-slate-100">Perjanjian kerahasiaan (NDA)</h4></div>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.nda_validated_at ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : p.nda_file ? "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{ndaStatus}</span>
        </div>
        {p.nda_file && <TautanDokumenMagang
          label="NDA bertanda tangan"
          downloadFilename={`NDA - ${p.nama}.pdf`}
          href={p.nda_file}
          authenticated
        />}
        {user?.is_magang && <>
          <div className={`grid items-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-700 ${p.disahkan_at ? "sm:grid-cols-[minmax(0,1fr)_auto]" : p.nda_file ? "sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]" : "sm:grid-cols-[minmax(0,1fr)_auto_auto]"}`}>
            <label className="block min-w-0 text-sm font-medium text-slate-800 dark:text-slate-100">
              <span className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
                <span>Tanggal pada dokumen NDA</span>
                <span className="font-normal text-slate-500 dark:text-slate-400">{ndaDateText}</span>
              </span>
              <input required type="date" value={ndaDate} onChange={event => setNdaDate(event.target.value)} className={field} />
            </label>
            <button type="button" onClick={() => { void onNda(ndaDate); }} className={secondaryAction}><Printer size={16} aria-hidden="true" />Cetak NDA</button>
            {!p.disahkan_at && <>
              <input ref={ndaUploadRef} type="file" accept="application/pdf,.pdf" className="hidden" disabled={busy} aria-label="Pilih dokumen NDA PDF" onChange={event => {
                const selectedFile = event.target.files?.[0] ?? null;
                setNdaUploadFile(selectedFile);
                if (selectedFile) setRemoveNdaFile(false);
              }} />
              <button type="button" disabled={busy} onClick={() => ndaUploadRef.current?.click()} className={secondaryAction}>
                <Upload size={16} aria-hidden="true" />{p.nda_file ? "Ganti PDF NDA" : "Pilih PDF NDA"}
              </button>
              {p.nda_file && <button type="button" disabled={busy} className={removeNdaFile
                ? secondaryAction
                : `${actionButton} border border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200 dark:hover:bg-rose-900`} onClick={() => {
                if (removeNdaFile) {
                  setRemoveNdaFile(false);
                  return;
                }
                if (ndaUploadRef.current) ndaUploadRef.current.value = "";
                setNdaUploadFile(null);
                setRemoveNdaFile(true);
              }}>{removeNdaFile ? "Batal hapus" : <><Trash2 size={16} aria-hidden="true" />Hapus NDA</>}</button>}
            </>}
          </div>
          {ndaUploadFile && <p className="mt-2 truncate text-xs text-slate-500 dark:text-slate-400" aria-live="polite">Berkas dipilih: {ndaUploadFile.name}</p>}
          {removeNdaFile && <p role="status" className="mt-2 text-xs text-rose-700 dark:text-rose-200">NDA akan dihapus setelah disimpan.</p>}
          {p.nda_validated_at && (ndaUploadFile || removeNdaFile) && <p className={`mt-2 ${warning}`}>Mengganti atau menghapus NDA akan membatalkan persetujuan mentor dan memerlukan persetujuan ulang.</p>}
          {(ndaUploadFile || removeNdaFile) && <div className="mt-3 flex justify-end">
            <button type="button" disabled={busy} onClick={() => { void saveNdaFile(); }} className={primaryAction}>
              {removeNdaFile ? "Hapus NDA" : p.nda_file ? "Simpan penggantian NDA" : "Unggah NDA"}
            </button>
          </div>}
          {!p.disahkan_at && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">PDF maksimal 10 MB. Peserta dapat mengganti atau menghapus NDA sebelum dokumen akhir disahkan.</p>}
        </>}
        {user?.is_magang && p.disahkan_at && <p className={`${inset} ${muted}`}>NDA tidak dapat diubah setelah dokumen akhir disahkan.</p>}
        {!user?.is_magang && <div className="flex flex-wrap items-center gap-2 border-slate-100 dark:border-slate-800">
          {p.nda_file && !p.nda_validated_at && canManage && <button type="button" disabled={busy} className={primaryAction} onClick={() => setNdaApprovalOpen(true)}><BadgeCheck size={16} aria-hidden="true" />Setujui NDA bertanda tangan</button>}
        </div>}
      </section>}
      {proses && p.user_id && canManage && <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950"><h4 className="font-bold !text-blue-950">Pemberitahuan penerimaan</h4><p>Tujuan: {p.email}. Berisi akun login, password awal, tautan login, dan petunjuk NDA. Pengiriman membutuhkan layanan email aktif; tombol ini tidak menjamin email sudah masuk inbox.</p><button className={button} disabled={busy} onClick={() => action(() => api.post(`/magang/${p.id}/pemberitahuan-penerimaan`))}>Kirim ulang email penerimaan dan petunjuk login</button></div>}
      {proses && p.pengingat && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{p.pengingat}</p>}
      {proses && certificateReady && !p.disahkan_at && user?.role === "admin" && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div><h4 className="font-semibold text-slate-900 dark:text-slate-100">Catat pengesahan resmi</h4><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Unggah sertifikat yang telah disahkan Kepala Dinas. Pencatatan ini tidak menggantikan tanda tangan elektronik.</p></div>
        <FormValidasiMagang className="space-y-3" onSubmit={e => { e.preventDefault(); if (!file) return; const data = new FormData(); data.append("nomor_sertifikat", number); data.append("sertifikat_file", file); action(() => sahkanMagang(p.id, data)); }}>
          <label className="block text-sm">Nomor sertifikat<input required maxLength={255} value={number} onChange={e => setNumber(e.target.value)} className={field} /></label>
          <label className="block text-sm">Sertifikat disahkan (PDF, maks. 10 MB)<input type="file" required accept="application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} className="block w-full py-2" /></label>
          <button disabled={busy || ndaBlocks} className={button}>Simpan dokumen disahkan</button>
        </FormValidasiMagang>
      </section>}
      {proses && canManage && <FormValidasiMagang className="space-y-2 border-t pt-3" onSubmit={e => {
        e.preventDefault();
        const schedule = days.trim() ? days.split(",").map(v => Number(v.trim())) : [];
        if (schedule.some(n => !Number.isInteger(n) || n < 1 || n > 60) || new Set(schedule).size !== schedule.length) { setError("Isi hari unik antara 1–60, dipisahkan koma, atau kosongkan untuk menonaktifkan pengingat sebelum selesai."); return; }
        action(() => aturPengingatMagang(p.id, schedule));
      }}>
        <label className="block text-sm">Pengingat sebelum akhir periode (hari, pisahkan koma)<input value={days} onChange={e => setDays(e.target.value)} placeholder="Contoh: 14, 7 atau 3, 2" className={field} /></label>
        <p className="text-xs text-slate-600">Pengingat hanya tampil pada dashboard dan detail peserta. Belum dikirim melalui email atau WhatsApp. Atur kapan pengingat ditampilkan.</p>
        <button disabled={busy} className={button}>Simpan pengingat</button>
      </FormValidasiMagang>}
      {penilaian && <MagangPenilaianPanel
        participant={p}
        isParticipant={!!user?.is_magang && p.user_id === user.id}
        isAdmin={!!user && !user.is_magang && user.role === "admin"}
        isAssignedMentor={!!user && !user.is_magang && p.mentor_id === user.id}
        canGrade={!!user && !user.is_magang && (isAdminAptika || user.role === "admin" || p.mentor_id === user.id)}
        periodEnded={periodEnded}
        ndaBlocks={ndaBlocks}
        optionsReady={!!options}
        onSaved={onSaved}
      />}
      {dokumen && <MagangDokumenPanel
        participant={p}
        canManage={canManage}
        busy={busy}
        action={action}
        isParticipant={!!user?.is_magang}
        certificateReady={certificateReady}
        onPublishCertificate={onPublishCertificate}
      />}
    </>}
    {proses && !!p.riwayat_perubahan?.length && <details className="text-sm border-t pt-3"><summary className="cursor-pointer">Riwayat koreksi data</summary><ul className="space-y-2 mt-2">{p.riwayat_perubahan.map((entry, i) => <li key={i}>{new Date(entry.waktu).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} · pengguna #{entry.oleh} · {entry.kolom.join(", ")} · {entry.alasan || "Pembaruan data"}</li>)}</ul></details>}
    {ndaApprovalOpen && createPortal(<ConfirmModal
      isOpen
      title="Konfirmasi persetujuan NDA"
      message="Pastikan NDA telah ditandatangani peserta sesuai template dinas sebelum menyetujui dokumen ini."
      confirmText="Ya, setujui NDA"
      cancelText="Periksa kembali"
      isDanger={false}
      loading={busy}
      aboveModal
      onClose={() => setNdaApprovalOpen(false)}
      onConfirm={approveNda}
    />, document.body)}
  </section>;
}
