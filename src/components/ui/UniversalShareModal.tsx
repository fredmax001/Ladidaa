import { useEffect, useRef } from 'react';
import { Share as CapShare } from '@capacitor/share';
import { toast } from 'sonner';
import { slugify } from '@/lib/slug';
import { isNativeMobileApp } from '@/lib/platform';

export interface ShareableItem {
  type: 'event' | 'artist' | 'vendor' | 'business' | 'user' | 'reel' | 'post';
  id: string | number;
  slug?: string;
  title: string;
  subtitle?: string;
  image?: string;
  date?: string;
  time?: string;
  location?: string;
  city?: string;
  description?: string;
  price?: string;
  rating?: number;
  verified?: boolean;
  role?: string;
  tags?: string[];
  url?: string;
}

interface UniversalShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: ShareableItem;
}

export default function UniversalShareModal({
  isOpen,
  onClose,
  item,
}: UniversalShareModalProps) {
  const triggeredRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      triggeredRef.current = false;
      return;
    }
    if (triggeredRef.current) return;
    triggeredRef.current = true;

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://sounditent.com';
    const slug = item.slug || slugify(item.title) || String(item.id);

    const getItemPath = () => {
      switch (item.type) {
        case 'event':
          return `/events/${item.id || slug}`;
        case 'artist':
          return `/artists/${slug}`;
        case 'business':
        case 'user':
          return `/profiles/${slug}`;
        case 'reel':
          return `/recaps?id=${item.id}`;
        case 'post':
          return `/recaps?post=${item.id}`;
        default:
          return `/events/${slug}`;
      }
    };

    const shareUrl = item.url || `${origin}${getItemPath()}`;
    const shareText = item.subtitle ? `${item.title} — ${item.subtitle}` : item.title;

    const triggerNativeShare = async () => {
      try {
        if (isNativeMobileApp()) {
          await CapShare.share({
            title: item.title,
            text: shareText,
            url: shareUrl,
            dialogTitle: `Share ${item.title}`,
          });
          return;
        }
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({
            title: item.title,
            text: shareText,
            url: shareUrl,
          });
          return;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(shareUrl);
          toast.success('Link copied to clipboard');
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        const name = err instanceof Error ? err.name : '';
        if (name !== 'AbortError' && !msg.toLowerCase().includes('cancel')) {
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            await navigator.clipboard.writeText(shareUrl).catch(() => {});
            toast.success('Link copied to clipboard');
          }
        }
      } finally {
        onClose();
      }
    };

    void triggerNativeShare();
  }, [isOpen, item, onClose]);

  return null;
}
