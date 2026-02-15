"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Icon } from "@shared/ui/icon";
import { FileText, Image, Film, Music, Download, Lock, Loader2 } from "lucide-react";
import { getAttachmentBlob, saveAttachment } from "@shared/lib/db";
import { api } from "@shared/lib/api";
import type { Attachment } from "@entities/message/types";
import { VoicePlayer } from "./voice-player";
import { MusicPlayer } from "./music-player";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function typeIcon(mime: string) {
  if (mime.startsWith("image/")) return Image;
  if (mime.startsWith("video/")) return Film;
  if (mime.startsWith("audio/")) return Music;
  return FileText;
}

function isImage(mime: string) {
  return mime.startsWith("image/");
}

function isAudio(mime: string) {
  return mime.startsWith("audio/");
}

async function resolveAttachmentUrl(att: Attachment): Promise<string | null> {
  const cached = await getAttachmentBlob(att.id);
  if (cached) return URL.createObjectURL(cached);
  if (att.mediaId) {
    try {
      const { downloadUrl } = await api.media.requestDownload(att.mediaId);
      const resp = await fetch(downloadUrl);
      if (!resp.ok) return null;
      const blob = await resp.blob();
      await saveAttachment({
        id: att.id,
        messageId: att.mediaId,
        chatId: "",
        name: att.name,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        blob,
        createdAt: Date.now(),
      });
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }
  return null;
}

function ImageThumb({ attachment, onOpen }: { attachment: Attachment; onOpen?: (src: string) => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const srcRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    resolveAttachmentUrl(attachment).then((url) => {
      if (cancelled) return;
      srcRef.current = url;
      setSrc(url);
      setLoading(false);
    });
    return () => {
      cancelled = true;
      if (srcRef.current?.startsWith("blob:")) URL.revokeObjectURL(srcRef.current);
      srcRef.current = null;
    };
  }, [attachment.id, attachment.mediaId]);

  if (loading || !src) {
    return (
      <div className="w-full h-32 rounded bg-[var(--bg-tertiary)]/30 flex items-center justify-center">
        {loading
          ? <Icon icon={Loader2} size={16} className="text-text-disabled animate-spin" />
          : <Icon icon={Lock} size={16} className="text-text-disabled" />
        }
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={attachment.name}
      className="max-w-full max-h-48 rounded object-cover cursor-pointer"
      loading="lazy"
      onClick={() => onOpen?.(src)}
    />
  );
}

function FileItem({ attachment }: { attachment: Attachment }) {
  const FIcon = typeIcon(attachment.mimeType);

  const handleDownload = useCallback(async () => {
    const url = await resolveAttachmentUrl(attachment);
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = attachment.name;
    a.target = "_blank";
    a.click();
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
  }, [attachment]);

  return (
    <div className="flex items-center gap-2 px-2 py-1.5 rounded bg-[var(--bg-tertiary)]/30">
      <Icon icon={FIcon} size={16} className="text-text-secondary shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-xs text-text-primary truncate">{attachment.name}</div>
        <div className="text-[10px] text-text-disabled">{formatSize(attachment.sizeBytes)}</div>
      </div>
      <button
        onClick={handleDownload}
        className="p-1 rounded hover:bg-[var(--bg-tertiary)] transition-colors shrink-0"
      >
        <Icon icon={Download} size={12} className="text-text-secondary" />
      </button>
    </div>
  );
}

interface AttachmentBubbleProps {
  attachments: Attachment[];
  isOwn?: boolean;
  chatId?: string;
  onImageOpen?: (src: string) => void;
}

export function AttachmentBubble({ attachments, isOwn, chatId, onImageOpen }: AttachmentBubbleProps) {
  return (
    <div className="flex flex-col gap-1.5 mb-1">
      {attachments.map((att) =>
        att.isVoice ? (
          <VoicePlayer key={att.id} attachment={att} isOwn={isOwn ?? false} />
        ) : isImage(att.mimeType) ? (
          <ImageThumb key={att.id} attachment={att} onOpen={onImageOpen} />
        ) : isAudio(att.mimeType) ? (
          <MusicPlayer key={att.id} attachment={att} chatId={chatId} />
        ) : (
          <FileItem key={att.id} attachment={att} />
        )
      )}
    </div>
  );
}
