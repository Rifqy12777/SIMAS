import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LetterTemplate, SchoolSettings } from '../types';
import { FileText, Copy, Check, Eye } from 'lucide-react';
import { OfficialKopSurat } from '../components/letters/OfficialKopSurat';
import { PageSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';

export const TemplatesPage: React.FC = () => {
  const { success, error } = useToast();
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<LetterTemplate | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [showLivePreview, setShowLivePreview] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        const [tmpls, setts] = await Promise.all([
          api.getLetterTemplates(),
          api.getSchoolSettings()
        ]);
        setTemplates(tmpls);
        setSettings(setts);
        if (tmpls.length > 0) {
          setSelectedTemplate(tmpls[0]);
          setVariables(tmpls[0].default_variables || {});
        }
      } catch (e: any) {
        console.error(e);
        error(e.message || 'Gagal memuat template surat', 'Kesalahan Sistem');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  const handleSelectTemplate = (tmpl: LetterTemplate) => {
    setSelectedTemplate(tmpl);
    setVariables(tmpl.default_variables || {});
    setShowLivePreview(false);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      success('Isi template surat berhasil disalin ke papan klip.', 'Tersalin');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      error('Gagal menyalin teks ke papan klip.', 'Gagal Salin');
    }
  };

  const getRenderedContent = () => {
    if (!selectedTemplate) return '';
    let rendered = selectedTemplate.body_template;
    Object.entries(variables).forEach(([key, val]) => {
      rendered = rendered.replaceAll(`{{${key}}}`, val);
    });
    return rendered;
  };

  if (loading) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl mx-auto">
        <PageSkeleton />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-text flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-lilac text-lilac-deep flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </span>
          <span>Template & Generator Surat Kedinasan</span>
        </h2>
        <p className="text-xs sm:text-sm text-muted mt-1">
          Koleksi template surat resmi sekolah berstandar tata naskah dinas dengan variabel dinamis.
        </p>
      </div>

      {templates.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Belum ada template surat"
          description="Template naskah dinas belum tersedia pada konfigurasi sistem."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Template List Selector */}
          <div className="space-y-3">
            <span className="text-xs font-bold text-text block">
              Pilih Format Surat ({templates.length}):
            </span>
            <div className="space-y-2.5">
              {templates.map(tmpl => {
                const isSelected = selectedTemplate?.id === tmpl.id;
                return (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tmpl)}
                    className={`w-full text-left p-4 rounded-[1.5rem] border cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-sidebar border-sidebar-border text-[#f2f2ec]'
                        : 'bg-surface border-border hover:bg-surface-raised text-text'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>{tmpl.name}</span>
                      <span
                        className={`font-mono text-xs px-2.5 py-0.5 rounded-full shrink-0 ${
                          isSelected
                            ? 'bg-lime text-ink-fixed font-bold'
                            : 'bg-surface-raised border border-border text-text'
                        }`}
                      >
                        {tmpl.code}
                      </span>
                    </div>
                    <div className={`text-xs mt-1 ${isSelected ? 'text-[#a8a8bd]' : 'text-muted'}`}>
                      {tmpl.category}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Template Variable Editor & Body Preview */}
          <div className="lg:col-span-2 space-y-6">
            {selectedTemplate && (
              <div className="bg-surface border border-border rounded-[1.5rem] p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-text">
                      {selectedTemplate.name}
                    </h3>
                    <span className="text-xs text-muted font-mono block">
                      Kode: {selectedTemplate.code} · Kategori: {selectedTemplate.category}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLivePreview(!showLivePreview)}
                      className="px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{showLivePreview ? 'Edit Variabel' : 'Uji Pratinjau Kop Surat'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(selectedTemplate.id, selectedTemplate.body_template)}
                      aria-label="Salin template mentah"
                      className="p-2.5 rounded-full bg-surface-raised border border-border hover:bg-panel text-text cursor-pointer transition-colors"
                      title="Salin template mentah"
                    >
                      {copiedId === selectedTemplate.id ? (
                        <Check className="w-4 h-4 text-lime-deep" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {!showLivePreview ? (
                  <>
                    {/* Dynamic Variables Input Form */}
                    <div>
                      <h4 className="text-xs font-bold text-text mb-2.5">
                        Pengaturan Parameter Variabel Placeholder:
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface-raised border border-border p-4 rounded-[1.25rem]">
                        {Object.keys(variables).map(key => (
                          <div key={key}>
                            <label className="block text-xs font-semibold text-text mb-1.5 font-mono">
                              {`{{${key}}}`}
                            </label>
                            <input
                              type="text"
                              value={variables[key]}
                              onChange={e =>
                                setVariables({ ...variables, [key]: e.target.value })
                              }
                              className="w-full px-3.5 py-2 text-xs rounded-full bg-surface text-text border border-border focus:outline-none focus:border-lilac-deep transition-colors"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Rendered Body Text Box */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-bold text-text">
                          Hasil Generate Teks Surat:
                        </span>
                        <span className="text-xs text-muted">
                          Placeholder otomatis diganti
                        </span>
                      </div>
                      <div className="p-5 rounded-[1.5rem] bg-sidebar border border-sidebar-border text-[#f2f2ec] font-mono text-xs leading-relaxed whitespace-pre-line max-h-80 overflow-y-auto">
                        {getRenderedContent()}
                      </div>
                    </div>
                  </>
                ) : (
                  settings && (
                    <div className="pt-2 overflow-x-auto pb-2">
                      <div className="min-w-[680px] sm:min-w-0">
                        <OfficialKopSurat
                          settings={settings}
                          letter={{
                            id: 'preview-id',
                            reference_number: '1347 /PK.01.04',
                            draft_number: 'DRAFT-2026-1347',
                            creation_date: new Date().toISOString().split('T')[0],
                            issued_date: new Date().toISOString().split('T')[0],
                            letter_type_id: 'lt-1',
                            subject: selectedTemplate.name,
                            urgency: 'Penting',
                            enclosure: selectedTemplate.id === 'tmpl-und-kjp' ? '1 (Satu) Lembar' : '-',
                            signatory_title: `Kepala ${settings.school_name.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri')}`,
                            recipient_name: 'Orang Tua/Wali Murid',
                            recipient_organization: settings.school_name.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri'),
                            recipient_address: 'Jakarta',
                            content: getRenderedContent(),
                            creator_id: 'u-admin-01',
                            status: 'diterbitkan',
                            has_attachment_page: selectedTemplate.id === 'tmpl-und-kjp',
                            attachment_title: 'Jadwal Undangan',
                            tembusan: [
                              'Kepala Suku Dinas Pendidikan Wilayah 1 Kota Administrasi Jakarta Timur',
                              'Plt. Kepala Satuan Pelaksana Pendidikan Kecamatan Jatinegara'
                            ],
                            created_at: new Date().toISOString()
                          }}
                        />
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
