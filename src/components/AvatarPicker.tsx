import React, { useRef, useState } from 'react';
import { Shuffle, Upload } from 'lucide-react';
import type { UserAvatar } from '../../shared/types.ts';
import {
  AVATAR_BG_COLORS,
  AVATAR_PRESETS,
  pickRandomAvatar,
  resizeImageToAvatarDataUrl,
} from '../lib/avatarData.ts';
import { Avatar } from './Avatar.tsx';

interface AvatarPickerProps {
  value: UserAvatar;
  onChange: (avatar: UserAvatar) => void;
  name?: string;
}

export const AvatarPicker: React.FC<AvatarPickerProps> = ({ value, onChange, name = 'You' }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file);
      onChange({
        ...value,
        customImageUrl: dataUrl,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not use that image.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Live preview + quick shuffle / upload */}
      <div className="flex flex-col items-center gap-3.5">
        <Avatar
          avatar={value}
          name={name}
          size={96}
          className="shadow-[0_10px_28px_rgba(0,0,0,0.22)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.55)]"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(pickRandomAvatar())}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-gradient-to-b from-white to-[#F0EFEA] px-3.5 text-xs font-medium tracking-[-0.01em] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(23,22,20,0.08),0_2px_6px_rgba(23,22,20,0.06),0_6px_14px_rgba(23,22,20,0.06)] transition-all hover:to-[#E7E5DE] active:scale-[0.97] dark:from-white/[0.11] dark:to-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.08),0_6px_16px_rgba(0,0,0,0.42)] dark:hover:from-white/[0.16] dark:hover:to-white/[0.07]"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Random</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-gradient-to-b from-white to-[#F0EFEA] px-3.5 text-xs font-medium tracking-[-0.01em] text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_0_1px_rgba(23,22,20,0.08),0_2px_6px_rgba(23,22,20,0.06),0_6px_14px_rgba(23,22,20,0.06)] transition-all hover:to-[#E7E5DE] active:scale-[0.97] dark:from-white/[0.11] dark:to-white/[0.04] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_0_0_1px_rgba(255,255,255,0.08),0_6px_16px_rgba(0,0,0,0.42)] dark:hover:from-white/[0.16] dark:hover:to-white/[0.07]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload photo</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>
        {uploadError && <p className="text-xs text-air-dark">{uploadError}</p>}
      </div>

      {/* Character grid */}
      <div>
        <p className="mb-2 text-xs font-medium text-muted">Choose a character</p>
        <div className="grid grid-cols-6 gap-2">
          {AVATAR_PRESETS.map((preset) => {
            const selected = !value.customImageUrl && value.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    presetId: preset.id,
                    customImageUrl: null,
                  })
                }
                aria-label={`Choose ${preset.label} avatar`}
                className={`flex items-center justify-center rounded-xl p-0.5 transition-transform hover:scale-105 ${
                  selected ? 'ring-2 ring-ink ring-offset-2 ring-offset-panel' : ''
                }`}
              >
                <Avatar
                  avatar={{ presetId: preset.id, bgColor: value.bgColor, customImageUrl: null }}
                  name={preset.label}
                  size={40}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Background color swatches */}
      <div>
        <p className="mb-2 text-xs font-medium text-muted">Background color</p>
        <div className="flex flex-wrap gap-2">
          {AVATAR_BG_COLORS.map((hex) => {
            const selected = !value.customImageUrl && value.bgColor.toUpperCase() === hex.toUpperCase();
            return (
              <button
                key={hex}
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    bgColor: hex,
                    customImageUrl: null,
                  })
                }
                aria-label={`Background color ${hex}`}
                style={{ backgroundColor: hex }}
                className={`h-7 w-7 rounded-lg border border-black/15 transition-transform hover:scale-110 ${
                  selected ? 'ring-2 ring-ink ring-offset-2 ring-offset-panel' : ''
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
