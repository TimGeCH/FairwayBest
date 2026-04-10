import { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import type { Area } from 'react-easy-crop';
import { X, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageCropperProps {
  imageSrc: string;
  aspect?: number;
  onCropDone: (croppedBlob: Blob) => void;
  onCancel: () => void;
}

function getRadianAngle(deg: number) {
  return (deg * Math.PI) / 180;
}

async function getCroppedImg(imageSrc: string, pixelCrop: Area, rotation = 0): Promise<Blob> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = reject;
    image.src = imageSrc;
  });

  const rotCanvas = document.createElement('canvas');
  const rotCtx = rotCanvas.getContext('2d')!;

  const rotRad = getRadianAngle(rotation);
  const { width: bW, height: bH } = rotatedSize(image.width, image.height, rotation);

  rotCanvas.width = bW;
  rotCanvas.height = bH;
  rotCtx.fillStyle = '#FFFFFF';
  rotCtx.fillRect(0, 0, bW, bH);
  rotCtx.translate(bW / 2, bH / 2);
  rotCtx.rotate(rotRad);
  rotCtx.translate(-image.width / 2, -image.height / 2);
  rotCtx.drawImage(image, 0, 0);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = pixelCrop.width;
  outCanvas.height = pixelCrop.height;
  const outCtx = outCanvas.getContext('2d')!;
  outCtx.fillStyle = '#FFFFFF';
  outCtx.fillRect(0, 0, pixelCrop.width, pixelCrop.height);
  outCtx.drawImage(
    rotCanvas,
    pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height,
    0, 0, pixelCrop.width, pixelCrop.height,
  );

  return new Promise((resolve, reject) => {
    outCanvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas toBlob failed'))),
      'image/webp',
      0.9,
    );
  });
}

function rotatedSize(width: number, height: number, rotation: number) {
  const rad = getRadianAngle(rotation);
  return {
    width: Math.abs(Math.cos(rad) * width) + Math.abs(Math.sin(rad) * height),
    height: Math.abs(Math.sin(rad) * width) + Math.abs(Math.cos(rad) * height),
  };
}

export default function ImageCropper({ imageSrc, aspect = 4 / 5, onCropDone, onCancel }: ImageCropperProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [processing, setProcessing] = useState(false);

  const onCropComplete = useCallback((_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleConfirm = async () => {
    if (!croppedAreaPixels) return;
    setProcessing(true);
    try {
      const blob = await getCroppedImg(imageSrc, croppedAreaPixels, rotation);
      onCropDone(blob);
    } catch (err) {
      console.error('[ImageCropper] crop failed:', err);
      alert('裁剪失败，请重试');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 bg-black/90 border-b border-gray-700 flex-shrink-0">
        <h3 className="text-white text-xs font-bold uppercase tracking-widest">裁剪图片</h3>
        <button onClick={onCancel} className="text-gray-400 hover:text-white transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* Crop area */}
      <div className="relative flex-1">
        <Cropper
          image={imageSrc}
          crop={crop}
          zoom={zoom}
          rotation={rotation}
          aspect={aspect}
          minZoom={0.4}
          maxZoom={3}
          restrictPosition={false}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onRotationChange={setRotation}
          onCropComplete={onCropComplete}
          showGrid
          style={{
            containerStyle: { background: '#111' },
            cropAreaStyle: { border: '2px solid rgba(255,255,255,0.6)' },
          }}
        />
      </div>

      {/* Controls */}
      <div className="px-6 py-5 bg-black/90 border-t border-gray-700 flex-shrink-0 space-y-4">
        {/* Zoom slider */}
        <div className="flex items-center gap-4">
          <button onClick={() => setZoom(z => Math.max(0.4, z - 0.1))} className="text-gray-400 hover:text-white transition-colors">
            <ZoomOut size={18} />
          </button>
          <input
            type="range"
            min={0.4}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 h-1 accent-white bg-gray-600 rounded appearance-none cursor-pointer"
          />
          <button onClick={() => setZoom(z => Math.min(3, z + 0.1))} className="text-gray-400 hover:text-white transition-colors">
            <ZoomIn size={18} />
          </button>
          <span className="text-gray-500 text-[10px] font-mono w-10 text-right">{Math.round(zoom * 100)}%</span>
        </div>

        {/* Rotation + actions */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setRotation(r => (r + 90) % 360)}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-xs uppercase tracking-widest"
          >
            <RotateCw size={16} /> 旋转 90°
          </button>
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="px-6 py-2.5 border border-gray-600 text-gray-300 text-xs font-bold uppercase tracking-widest hover:border-gray-400 hover:text-white transition-colors"
            >
              取消
            </button>
            <button
              onClick={handleConfirm}
              disabled={processing}
              className="px-6 py-2.5 bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-gray-200 transition-colors disabled:opacity-50"
            >
              {processing ? '处理中...' : '确认裁剪'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
