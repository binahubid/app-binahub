import type { PEReport } from '@/lib/individual-assessment';

const goal = 'Menjaga kualitas pekerjaan ketika beberapa tenggat berdekatan, tanpa menunda komunikasi kepada tim.';
const context = 'Dalam peran sebagai Koordinator Operasional, pilih satu situasi kerja yang terkait dengan tujuan pengembangan Anda.';
const practice = (focus: string, successIndicator: string) => ({
  focus, successIndicator, context,
  followUpDate: '2027-01-14',
  followUp: 'Tinjau pengalaman latihan pada 14 Januari 2027. Tanggal ini merupakan saran evaluasi latihan.',
});

const scenarios = [
  {
    code: 'PE-02', name: 'Self-Development', relevance: 'normal', work: 75, situation: 50,
    definition: 'Mengenali kebiasaan kerja yang perlu dikembangkan dan mencari umpan balik untuk memperbaikinya.',
    reason: 'Pengembangan diri dapat mendukung dua fokus yang Anda nilai lebih relevan dengan pekerjaan.',
    practice: practice('Pilih satu kebiasaan kerja yang ingin Anda perbaiki dan coba satu perubahan kecil.', 'Catat perubahan yang dicoba dan mintalah satu masukan dari rekan kerja.'),
  },
  {
    code: 'PE-04', name: 'Adaptability', relevance: 'high', work: 56.25, situation: 66.67,
    definition: 'Menyesuaikan cara kerja dan menentukan langkah yang tepat ketika situasi berubah.',
    reason: 'Anda menilai adaptabilitas sangat relevan. Pilihan pada studi kasus memberi contoh langkah yang bisa diuji dalam pekerjaan.',
    practice: practice('Saat prioritas berubah, sepakati ulang tugas dan tenggat dengan pihak yang terdampak.', 'Catat satu perubahan prioritas, keputusan yang disepakati, dan hasilnya.'),
  },
  {
    code: 'PE-06', name: 'Pressure Management', relevance: 'high', work: 50, situation: 0,
    definition: 'Menetapkan prioritas dan menjaga kualitas keputusan ketika tuntutan kerja meningkat.',
    reason: 'Anda menilai pengelolaan tekanan sangat relevan. Dari area yang setara relevansinya, pola jawaban studi kasus menempatkannya di urutan pertama.',
    practice: practice('Saat tenggat bertumpuk, susun urutan tugas, cek kapasitas, dan komunikasikan dukungan yang dibutuhkan.', 'Dokumentasikan satu situasi, tindakan yang diambil, hasilnya, dan masukan dari rekan kerja.'),
  },
];

export const individualReportFixture: PEReport = {
  goal,
  metadata: {
    instrumentId: 'fixture', instrumentVersion: 'fixture', scoringVersion: 'fixture', reportVersion: 'fixture',
    priorityVersion: 'fixture', assessmentDate: '2026-12-15T02:00:00Z', generatedAt: '2026-12-15T02:00:00Z', releaseStatus: 'fixture',
  },
  summary: {
    role: 'Koordinator Operasional', goal, expectedCount: 18, answeredCount: 18, naCount: 0,
    areasWithBothMethods: 3, focusNames: scenarios.map(area => area.name), description: 'Simulasi laporan dengan pengisian lengkap.',
  },
  methodology: 'Skor pengalaman kerja dan studi kasus ditampilkan pada skala 0–100. Angka ini bukan persentase penguasaan atau tingkat kemampuan terverifikasi.',
  priorityExplanation: 'Fokus latihan mendahulukan relevansi yang Anda pilih dan kelengkapan kedua metode. Bila setara, pola respons studi kasus lalu pengalaman kerja membantu menentukan urutan.',
  notice: 'Instrumen digunakan dalam tahap uji pengembangan. Baca hasil sesuai konteks pekerjaan dan gunakan untuk refleksi serta pengembangan.',
  privacy: {
    purpose: 'Data digunakan untuk refleksi dan pengembangan pribadi.',
    access: 'Hasil tidak dibagikan otomatis ke perusahaan.',
    retentionUntil: '2027-01-14T02:00:00Z',
    contact: 'admin@binahub.id',
    process: 'Hubungi BinaHub untuk bantuan akses atau koreksi data. Hindari mencantumkan tautan pribadi dalam pesan.',
  },
  areas: scenarios.map(({ code, name, definition, relevance, practice, work, situation }) => ({
    code, name, definition, relevance, practice,
    selfReport: { score: work, validCount: 4, naCount: 0, status: 'scored', expectedCount: 4, missingCount: 0 },
    sjt: { score: situation, validCount: 2, status: 'scored', expectedCount: 2, missingCount: 0 },
  })),
  priorities: [...scenarios].reverse().map(({ code, name, reason, practice }) => ({ code, name, reason, practice })),
  solutions: {
    status: 'available',
    items: [
      { code: 'SS-01', title: 'Emotional Intelligence', reason: 'Mencakup Pressure Management sebagai kompetensi inti.' },
      { code: 'SS-03', title: 'Personal Productivity & Effectiveness', reason: 'Mendukung pengaturan prioritas pekerjaan dan pengembangan diri.' },
      { code: 'SS-30', title: 'Initiative & Resilience at Work', reason: 'Mendukung pengelolaan tekanan dan penyesuaian cara kerja.' },
    ].map(program => ({ ...program, description: '', url: 'https://app.binahub.id/catalog?solution=' + program.code })),
  },
};
