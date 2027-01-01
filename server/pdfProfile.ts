import PDFDocument from 'pdfkit';
import type { CompanySettings, ProjectItem, ServiceItem, TrustSectionData } from '../src/types.ts';

export async function generateCompanyProfilePdf(bundle: {
  settings: CompanySettings;
  services: ServiceItem[];
  projects: ProjectItem[];
  trustData: TrustSectionData;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: {
      Title: `Company Profile - ${bundle.settings.legal_name}`,
      Author: bundle.settings.legal_name,
      Subject: 'Profil Perusahaan, Layanan Konstruksi, Legalitas, dan Portofolio Proyek',
    }});

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { settings, services, projects, trustData } = bundle;

    // Header Banner
    doc.rect(0, 0, doc.page.width, 130).fill('#0F172A');
    doc.fillColor('#F5B971').fontSize(10).font('Helvetica-Bold').text('COMPANY PROFILE & KAPABILITAS KONSTRUKSI', 48, 36);
    doc.fillColor('#FFFFFF').fontSize(22).font('Helvetica-Bold').text(settings.legal_name, 48, 54);
    doc.fillColor('#CBD5E1').fontSize(10).font('Helvetica').text(settings.hero_badge || 'General Contractor', 48, 84);
    doc.fillColor('#94A3B8').fontSize(9).text(`${settings.phone}  |  ${settings.email}`, 48, 102);

    doc.y = 154;

    // KPI Summary Strip
    const kpis = [
      { v: settings.kpi_projects, l: settings.kpi_projects_label },
      { v: settings.kpi_years, l: settings.kpi_years_label },
      { v: settings.kpi_ontime, l: settings.kpi_ontime_label },
      { v: settings.kpi_cert, l: settings.kpi_cert_label },
    ];
    const colW = (doc.page.width - 96) / 4;
    kpis.forEach((k, idx) => {
      const x = 48 + idx * colW;
      doc.roundedRect(x, 150, colW - 8, 52, 4).fillAndStroke('#F8FAFC', '#CBD5E1');
      doc.fillColor('#0F172A').fontSize(13).font('Helvetica-Bold').text(k.v, x + 10, 160, { width: colW - 24 });
      doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text(k.l, x + 10, 180, { width: colW - 24 });
    });

    doc.y = 222;

    // Tentang Perusahaan
    doc.fillColor('#B45309').fontSize(10).font('Helvetica-Bold').text('TENTANG PERUSAHAAN', 48);
    doc.moveDown(0.3);
    doc.fillColor('#0F172A').fontSize(14).font('Helvetica-Bold').text(settings.hero_headline, { width: doc.page.width - 96 });
    doc.moveDown(0.3);
    doc.fillColor('#334155').fontSize(10).font('Helvetica').text(settings.about_summary, {
      width: doc.page.width - 96,
      lineGap: 3,
    });

    doc.moveDown(1);

    // Layanan Utama
    doc.fillColor('#B45309').fontSize(10).font('Helvetica-Bold').text('LAYANAN UTAMA');
    doc.moveDown(0.4);
    for (const srv of services.slice(0, 6)) {
      if (doc.y > 700) doc.addPage();
      doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(`${srv.code}. ${srv.title}`);
      doc.fillColor('#475569').fontSize(9.5).font('Helvetica').text(srv.short_desc, {
        width: doc.page.width - 96,
        lineGap: 2,
      });
      if (srv.deliverables.length > 0) {
        doc.fillColor('#1E293B').fontSize(8.5).text(`Cakupan: ${srv.deliverables.join(' · ')}`, {
          width: doc.page.width - 96,
        });
      }
      doc.moveDown(0.5);
    }

    doc.moveDown(0.6);

    // Legalitas & Sertifikasi
    if (doc.y > 640) doc.addPage();
    doc.fillColor('#B45309').fontSize(10).font('Helvetica-Bold').text('LEGALITAS & SERTIFIKASI');
    doc.moveDown(0.4);
    for (const cert of trustData.certifications) {
      if (doc.y > 730) doc.addPage();
      doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text(`${cert.code} — ${cert.title}`);
      doc.fillColor('#475569').fontSize(8.5).font('Helvetica').text(`${cert.issuer} (${cert.validity})`);
      doc.moveDown(0.35);
    }

    doc.moveDown(0.6);

    // Portofolio Proyek Terpilih
    if (doc.y > 620) doc.addPage();
    doc.fillColor('#B45309').fontSize(10).font('Helvetica-Bold').text('PORTOFOLIO PROYEK TERPILIH');
    doc.moveDown(0.4);
    for (const proj of projects.slice(0, 8)) {
      if (doc.y > 700) doc.addPage();
      doc.fillColor('#0F172A')
        .fontSize(10.5)
        .font('Helvetica-Bold')
        .text(`${proj.title} (${proj.category} · ${proj.year})`);
      doc.fillColor('#475569')
        .fontSize(8.5)
        .font('Helvetica')
        .text(
          `Lokasi: ${proj.location}  |  Luas: ${proj.area_m2.toLocaleString('id-ID')} m²  |  Status: ${proj.status} (${proj.progress_pct}%)`
        );
      doc.fillColor('#334155').fontSize(9).text(proj.summary, { width: doc.page.width - 96, lineGap: 2 });
      doc.moveDown(0.5);
    }

    // Kontak Resmi Footer Box
    if (doc.y > 670) doc.addPage();
    doc.moveDown(0.6);
    const boxY = doc.y;
    doc.roundedRect(48, boxY, doc.page.width - 96, 86, 6).fill('#12343B');
    doc.fillColor('#F5B971').fontSize(9.5).font('Helvetica-Bold').text('HUBUNGI KAMI UNTUK KONSULTASI & SURVEI LOKASI', 64, boxY + 14);
    doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold').text(settings.legal_name, 64, boxY + 32);
    doc.fillColor('#E2E8F0').fontSize(9).font('Helvetica').text(`Alamat: ${settings.address}`, 64, boxY + 48, {
      width: doc.page.width - 128,
    });
    doc.fillColor('#E2E8F0').fontSize(9).text(`Telepon/WA: ${settings.phone}  |  Email: ${settings.email}  |  Jam Kerja: ${settings.office_hours}`, 64, boxY + 64);

    doc.end();
  });
}
