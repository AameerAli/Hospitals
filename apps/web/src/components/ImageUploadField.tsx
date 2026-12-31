import { useState } from 'react';
import { Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface ImageUploadFieldProps {
  tenantId: string;
  label: string;
  value: string;
  category: 'hospital' | 'doctor' | 'service' | 'logo' | 'favicon';
  onChange: (url: string) => void;
}

export default function ImageUploadField({
  tenantId,
  label,
  value,
  category,
  onChange,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File) => {
    setError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('visibility', 'public');
      form.append('category', category);
      form.append('altText', `${label} - ${file.name}`);
      const res = await apiFetch<{ asset: { url: string } }>(`/api/v1/tenants/${tenantId}/media`, {
        method: 'POST',
        body: form,
      });
      onChange(res.asset.url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold text-slate-700">{label}</div>
      <div className="flex items-center gap-3">
        <div className="h-14 w-14 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            <img src={value} alt={label} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-5 w-5 text-slate-300" />
          )}
        </div>
        <div className="flex-1 space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer transition">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploading ? 'Uploading...' : 'Upload from Device'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                className="hidden"
                disabled={uploading || !tenantId}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            {value && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-semibold"
              >
                <X className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Or paste image URL..."
            className="w-full px-2.5 py-1 text-[11px] border border-slate-200 rounded-md text-slate-600"
          />
        </div>
      </div>
      {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
    </div>
  );
}
