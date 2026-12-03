export type PortalProvider =
  | 'empty'
  | 'canva-design'
  | 'canva-site'
  | 'google-drive-file'
  | 'google-drive-folder'
  | 'external'
  | 'invalid';

export interface NormalizedPortalUrl {
  valid: boolean;
  originalUrl: string;
  embedUrl: string;
  provider: PortalProvider;
  canEmbed: boolean;
  warning?: string;
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizePortalUrl(rawUrl: string): NormalizedPortalUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      originalUrl: '',
      embedUrl: '',
      provider: 'empty',
      canEmbed: false,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      originalUrl: trimmed,
      embedUrl: '',
      provider: 'invalid',
      canEmbed: false,
      warning: 'Format URL tidak valid. Gunakan alamat lengkap diawali https://',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      originalUrl: trimmed,
      embedUrl: '',
      provider: 'invalid',
      canEmbed: false,
      warning: 'Protokol URL tidak diizinkan. Hanya tautan http:// atau https:// yang didukung.',
    };
  }

  const host = parsed.hostname.toLowerCase();

  // Canva Sites (*.my.canva.site) block framing via CSP frame-ancestors
  if (host.endsWith('.my.canva.site') || host === 'my.canva.site') {
    return {
      valid: true,
      originalUrl: parsed.toString(),
      embedUrl: parsed.toString(),
      provider: 'canva-site',
      canEmbed: false,
      warning:
        'Situs *.my.canva.site memblokir iframe lintas domain. Gunakan mode Kartu Portal atau pakai tautan Share → More → Embed (/view?embed).',
    };
  }

  // Canva Design links (/design/<id>/.../watch|edit|view)
  if (host === 'www.canva.com' || host === 'canva.com') {
    if (parsed.pathname.includes('/design/')) {
      const normalized = new URL(parsed.toString());
      normalized.pathname = normalized.pathname.replace(/\/(watch|edit|view)\/?$/i, '/view');
      if (!normalized.pathname.endsWith('/view')) {
        normalized.pathname = normalized.pathname.replace(/\/$/, '') + '/view';
      }
      normalized.searchParams.set('embed', '');
      const finalUrl = normalized.toString().replace('?embed=', '?embed').replace('&embed=', '&embed');
      return {
        valid: true,
        originalUrl: parsed.toString(),
        embedUrl: finalUrl,
        provider: 'canva-design',
        canEmbed: true,
      };
    }
  }

  // Google Drive links
  if (host === 'drive.google.com') {
    if (parsed.pathname.includes('/drive/folders/') || parsed.pathname.includes('/folderview')) {
      return {
        valid: true,
        originalUrl: parsed.toString(),
        embedUrl: parsed.toString(),
        provider: 'google-drive-folder',
        canEmbed: false,
        warning:
          'Folder Google Drive umumnya membatasi tampilan iframe. Disarankan menggunakan mode Kartu Portal dengan tombol buka layar penuh.',
      };
    }

    const fileMatch = /\/file\/d\/([^/]+)/.exec(parsed.pathname);
    if (fileMatch) {
      const fileId = fileMatch[1];
      return {
        valid: true,
        originalUrl: parsed.toString(),
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        provider: 'google-drive-file',
        canEmbed: true,
      };
    }
  }

  return {
    valid: true,
    originalUrl: parsed.toString(),
    embedUrl: parsed.toString(),
    provider: 'external',
    canEmbed: true,
  };
}
