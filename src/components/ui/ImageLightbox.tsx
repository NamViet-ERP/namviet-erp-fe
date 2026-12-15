import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type WheelEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Image as ImageIcon,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useDialogFocus } from '../../hooks/useDialogFocus';

export interface ImageLightboxItem {
  id: string;
  url: string;
  fileName: string;
}

export interface ImageLightboxProps {
  isOpen: boolean;
  items: ImageLightboxItem[];
  activeIndex: number;
  onChangeIndex?: (index: number) => void;
  onClose: () => void;
  onDownload?: (item: ImageLightboxItem) => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

export function ImageLightbox({
  isOpen,
  items,
  activeIndex,
  onChangeIndex,
  onClose,
  onDownload,
}: ImageLightboxProps) {
  const safeIndex = items.length > 0 ? Math.min(Math.max(0, activeIndex), items.length - 1) : 0;
  const activeItem = isOpen ? items[safeIndex] : undefined;
  const hasMultiple = items.length > 1;
  const canRender = isOpen && Boolean(activeItem);

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useBodyScrollLock(canRender);
  useDialogFocus(canRender, dialogRef, onClose);

  const activeItemId = activeItem?.id;

  useEffect(() => {
    if (!isOpen) return;
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    dragStateRef.current = null;
  }, [isOpen, activeIndex, safeIndex, activeItemId]);

  useEffect(() => {
    if (!canRender) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'ArrowLeft' && hasMultiple && onChangeIndex) {
        e.preventDefault();
        onChangeIndex((safeIndex - 1 + items.length) % items.length);
        return;
      }

      if (e.key === 'ArrowRight' && hasMultiple && onChangeIndex) {
        e.preventDefault();
        onChangeIndex((safeIndex + 1) % items.length);
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        setZoom(z => clampZoom(z + ZOOM_STEP));
        return;
      }

      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        setZoom(z => {
          const next = clampZoom(z - ZOOM_STEP);
          if (next <= 1) setPan({ x: 0, y: 0 });
          return next;
        });
        return;
      }

      if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setRotation(deg => (deg + 90) % 360);
      }
    };

    // Capture phase ensures Escape closes only the lightbox, not an underlying Modal.
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [canRender, hasMultiple, items.length, onChangeIndex, onClose, safeIndex]);

  if (!canRender || !activeItem) return null;

  const zoomPercent = Math.round(zoom * 100);

  const handleZoomIn = () => {
    setZoom(z => clampZoom(z + ZOOM_STEP));
  };

  const handleZoomOut = () => {
    setZoom(z => {
      const next = clampZoom(z - ZOOM_STEP);
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleRotate = () => {
    setRotation(deg => (deg + 90) % 360);
  };

  const handleOpenInNewTab = () => {
    window.open(activeItem.url, '_blank', 'noopener,noreferrer');
  };

  const handlePrev = () => {
    if (!hasMultiple || !onChangeIndex) return;
    onChangeIndex((safeIndex - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    if (!hasMultiple || !onChangeIndex) return;
    onChangeIndex((safeIndex + 1) % items.length);
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      handleZoomIn();
    } else if (e.deltaY > 0) {
      handleZoomOut();
    }
  };

  const handleDoubleClick = () => {
    if (zoom > 1) {
      handleResetZoom();
    } else {
      setZoom(2);
      setPan({ x: 0, y: 0 });
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLImageElement>) => {
    if (e.button !== 0 || zoom <= 1) return;
    e.preventDefault();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLImageElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    setPan({
      x: drag.originX + (e.clientX - drag.startX),
      y: drag.originY + (e.clientY - drag.startY),
    });
  };

  const endDrag = (e: PointerEvent<HTMLImageElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setIsDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handleBackdropClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const imgClassName = [
    'image-lightbox__img',
    zoom > 1 ? 'image-lightbox__img--zoomed' : '',
    isDragging ? 'image-lightbox__img--dragging' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return createPortal(
    <div
      ref={dialogRef}
      className="image-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước ảnh"
      tabIndex={-1}
      onClick={handleBackdropClick}
    >
      <div className="image-lightbox__header">
        <div className="image-lightbox__meta">
          <ImageIcon size={16} className="image-lightbox__file-icon" aria-hidden="true" />
          <span className="image-lightbox__filename" title={activeItem.fileName}>
            {activeItem.fileName}
          </span>
          <span className="image-lightbox__counter">
            {safeIndex + 1} / {items.length}
          </span>
        </div>

        <div className="image-lightbox__header-actions">
          <button
            type="button"
            className="image-lightbox__btn"
            aria-label="Mở ảnh ở tab mới"
            title="Mở ảnh ở tab mới"
            onClick={handleOpenInNewTab}
          >
            <ExternalLink size={16} />
          </button>

          {onDownload ? (
            <button
              type="button"
              className="image-lightbox__btn"
              aria-label="Tải ảnh về"
              title="Tải ảnh về"
              onClick={() => onDownload(activeItem)}
            >
              <Download size={16} />
            </button>
          ) : null}

          <button
            type="button"
            className="image-lightbox__btn image-lightbox__btn--close"
            aria-label="Đóng xem trước"
            title="Đóng (Esc)"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div
        className="image-lightbox__stage"
        onClick={handleBackdropClick}
        onWheel={handleWheel}
      >
        {hasMultiple ? (
          <button
            type="button"
            className="image-lightbox__nav image-lightbox__nav--prev"
            aria-label="Ảnh trước"
            title="Ảnh trước (←)"
            onClick={handlePrev}
          >
            <ChevronLeft size={24} />
          </button>
        ) : null}

        <div className="image-lightbox__viewport" onClick={handleBackdropClick}>
          <img
            src={activeItem.url}
            alt={activeItem.fileName}
            className={imgClassName}
            draggable={false}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${rotation}deg)`,
              transition: isDragging ? 'none' : 'transform 150ms cubic-bezier(0.2, 0, 0, 1)',
            }}
            onDoubleClick={handleDoubleClick}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
        </div>

        {hasMultiple ? (
          <button
            type="button"
            className="image-lightbox__nav image-lightbox__nav--next"
            aria-label="Ảnh tiếp theo"
            title="Ảnh tiếp theo (→)"
            onClick={handleNext}
          >
            <ChevronRight size={24} />
          </button>
        ) : null}
      </div>

      <div className="image-lightbox__bottom">
        {hasMultiple ? (
          <div className="image-lightbox__thumbs" role="tablist" aria-label="Danh sách ảnh">
            {items.map((item, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Xem ảnh ${idx + 1}: ${item.fileName}`}
                  title={item.fileName}
                  className={`image-lightbox__thumb${isActive ? ' image-lightbox__thumb--active' : ''}`}
                  onClick={() => onChangeIndex?.(idx)}
                >
                  <img src={item.url} alt="" draggable={false} />
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="image-lightbox__pill" role="toolbar" aria-label="Điều khiển ảnh">
          <button
            type="button"
            className="image-lightbox__pill-btn"
            aria-label="Thu nhỏ"
            title="Thu nhỏ (-)"
            disabled={zoom <= MIN_ZOOM}
            onClick={handleZoomOut}
          >
            <ZoomOut size={16} />
          </button>
          <button
            type="button"
            className="image-lightbox__zoom-btn"
            aria-label="Đặt lại thu phóng"
            title="Đặt lại thu phóng (0)"
            aria-live="polite"
            onClick={handleResetZoom}
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            className="image-lightbox__pill-btn"
            aria-label="Phóng to"
            title="Phóng to (+)"
            disabled={zoom >= MAX_ZOOM}
            onClick={handleZoomIn}
          >
            <ZoomIn size={16} />
          </button>
          <span className="image-lightbox__divider" aria-hidden="true" />
          <button
            type="button"
            className="image-lightbox__pill-btn"
            aria-label="Xoay ảnh 90 độ"
            title="Xoay ảnh 90° (R)"
            onClick={handleRotate}
          >
            <RotateCw size={16} />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
