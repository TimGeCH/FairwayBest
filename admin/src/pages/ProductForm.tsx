import { useState, useEffect, useRef, useCallback, type FormEvent, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, ArrowLeft, X, GripVertical, ChevronDown, ChevronRight, Crop } from 'lucide-react';
import RetryImage from '../components/RetryImage';
import ImageCropper from '../components/ImageCropper';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {
  fetchProduct,
  createProduct,
  updateProduct,
  uploadFile,
  deleteFiles,
  resolveFileUrls,
  generateCloudPath,
  type Variant,
  type Product,
} from '../api';
import { useCategories, useBrands, useLabels } from '../hooks/useSharedData';
import { showToast } from '../utils/toast';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function createEmptyVariant(): Variant {
  return { id: generateId(), name: '', price: 0, stock: 0, children: [] };
}

function computeTotalStock(variants: Variant[]): number {
  if (variants.length === 0) return 0;
  let total = 0;
  for (const v of variants) {
    if (v.children.length > 0) {
      total += computeTotalStock(v.children);
    } else {
      total += v.stock || 0;
    }
  }
  return total;
}

function migrateOldVariants(variants: Variant[]): Variant[] {
  return variants.map(v => ({
    id: v.id || generateId(),
    name: v.name || '',
    price: v.price || 0,
    stock: v.stock || 0,
    children: Array.isArray(v.children) ? migrateOldVariants(v.children) : [],
  }));
}

// When the default price changes, sync all variant nodes whose price matched the old default
function syncVariantPriceIfDefault(nodes: Variant[], oldPrice: number, newPrice: number): Variant[] {
  return nodes.map(n => ({
    ...n,
    price: n.price === oldPrice ? newPrice : n.price,
    children: syncVariantPriceIfDefault(n.children, oldPrice, newPrice),
  }));
}

function VariantEditor({
  nodes,
  depth,
  defaultPrice,
  onChange,
}: {
  nodes: Variant[];
  depth: number;
  defaultPrice: number;
  onChange: (updated: Variant[]) => void;
}) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  function updateNode(index: number, patch: Partial<Variant>) {
    const next = [...nodes];
    next[index] = { ...next[index], ...patch };
    onChange(next);
  }

  function removeNode(index: number) {
    onChange(nodes.filter((_, i) => i !== index));
  }

  function addChild(index: number) {
    const next = [...nodes];
    const child = createEmptyVariant();
    child.price = next[index].price;
    next[index] = { ...next[index], children: [...next[index].children, child] };
    onChange(next);
  }

  function updateChildren(parentIndex: number, newChildren: Variant[]) {
    const next = [...nodes];
    next[parentIndex] = { ...next[parentIndex], children: newChildren };
    onChange(next);
  }

  function toggleCollapse(id: string) {
    setCollapsed(prev => ({ ...prev, [id]: !prev[id] }));
  }

  const depthColors = ['border-l-black', 'border-l-blue-400', 'border-l-emerald-400', 'border-l-amber-400', 'border-l-purple-400'];
  const borderColor = depthColors[depth % depthColors.length];

  return (
    <div className="space-y-2">
      {nodes.map((node, index) => {
        const isLeaf = node.children.length === 0;
        const isCollapsed = collapsed[node.id];

        return (
          <div key={node.id} className={`border-l-2 ${borderColor} pl-3`}>
            <div className="flex gap-3 items-center bg-gray-50 p-3 border border-gray-200">
              {!isLeaf && (
                <button type="button" onClick={() => toggleCollapse(node.id)}
                  className="p-0.5 text-gray-400 hover:text-black transition-colors flex-shrink-0">
                  {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                </button>
              )}
              {isLeaf && <div className="w-[18px] flex-shrink-0" />}

              <input type="text" placeholder={depth === 0 ? '规格名称 (如: 大号)' : '子规格名称'}
                value={node.name} onChange={e => updateNode(index, { name: e.target.value })}
                className="flex-1 min-w-0 px-2 py-1.5 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors" />

              <div className="flex items-center gap-1 flex-shrink-0">
                <span className="text-[10px] text-gray-400">$</span>
                <input type="number" step="0.01" min="0" placeholder={String(defaultPrice)}
                  value={node.price || ''} onChange={e => updateNode(index, { price: parseFloat(e.target.value) || 0 })}
                  className="w-20 px-2 py-1.5 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors" />
              </div>

              {isLeaf && (
                <div className="flex items-center gap-1 flex-shrink-0">
                  <span className="text-[10px] text-gray-400">库存</span>
                  <input type="number" step="1" min="0"
                    value={node.stock || ''} onChange={e => updateNode(index, { stock: parseInt(e.target.value) || 0 })}
                    className="w-16 px-2 py-1.5 border border-gray-200 text-xs focus:outline-none focus:border-black transition-colors" />
                </div>
              )}

              {!isLeaf && (
                <span className="text-[10px] text-gray-400 flex-shrink-0 tabular-nums">
                  合计 {computeTotalStock([node])}
                </span>
              )}

              <button type="button" onClick={() => addChild(index)} title="添加子规格"
                className="p-1 text-gray-400 hover:text-blue-600 transition-colors flex-shrink-0">
                <Plus size={14} strokeWidth={2} />
              </button>
              <button type="button" onClick={() => removeNode(index)} title="删除"
                className="p-1 text-gray-400 hover:text-red-600 transition-colors flex-shrink-0">
                <Trash2 size={14} strokeWidth={1.5} />
              </button>
            </div>

            {!isCollapsed && node.children.length > 0 && (
              <div className="ml-4 mt-1">
                <VariantEditor
                  nodes={node.children}
                  depth={depth + 1}
                  defaultPrice={node.price || defaultPrice}
                  onChange={(newChildren) => updateChildren(index, newChildren)}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface ImageItem {
  file?: File;
  preview: string;   // HTTPS URL for display
  fileID?: string;   // cloud:// fileID (exists for uploaded/existing)
  isExisting: boolean;
}

// ── Quill toolbar — image button triggers custom handler ──────────
const quillModules = {
  toolbar: {
    container: [
      [{ header: [1, 2, false] }],
      ['bold', 'italic', 'underline', 'strike', 'blockquote'],
      [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
      ['link', 'image'],
      ['clean'],
    ],
    // handlers wired up inside the component via quillRef
  },
};

// Extract cloud:// fileIDs from HTML string
function extractCloudIds(html: string): string[] {
  const ids: string[] = [];
  const re = /src="(cloud:\/\/[^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) ids.push(m[1]);
  return [...new Set(ids)];
}

export default function ProductForm() {
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id: string }>();
  const isEditing = Boolean(editId);

  const quillRef = useRef<ReactQuill>(null);
  // Maps tempURL → fileID for images inserted via Quill during this session
  const urlToFileId = useRef<Map<string, string>>(new Map());

  const { categories } = useCategories();
  const { brands } = useBrands();
  const { labels: rawLabels } = useLabels();
  const allLabels = rawLabels.filter(l => l.isActive);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  // Form fields
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [isListed, setIsListed] = useState(true);
  const [isNew, setIsNew] = useState(false);
  const [isHot, setIsHot] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [unit, setUnit] = useState('件');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [variants, setVariants] = useState<Variant[]>([]);
  const hasVariants = variants.length > 0;

  // Multiple main images (replaces single mainImage)
  const [mainImages, setMainImages] = useState<ImageItem[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Crop state: queue of files waiting to be cropped, plus the current one being cropped
  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [recropIndex, setRecropIndex] = useState<number | null>(null);

  const [originalProduct, setOriginalProduct] = useState<Product | null>(null);

  // Set default category when categories load (for new product only)
  useEffect(() => {
    if (!isEditing && !category && categories.length > 0) {
      setCategory(categories[0].name);
    }
  }, [categories, isEditing, category]);

  // ── Load product for edit ────────────────────────────────────────
  useEffect(() => {
    if (!editId) return;
    setLoading(true);
    fetchProduct(editId).then(async res => {
      if (!res.success) return;
      const p = res.data;
      setOriginalProduct(p);
      setName(p.name);
      setPrice(String(p.price));
      setSalePrice(p.salePrice != null ? String(p.salePrice) : '');
      setCategory(p.category);
      setBrand(p.brand || '');
      setSelectedLabels(Array.isArray(p.labels) ? p.labels : []);
      setIsListed(p.isListed !== false);
      setIsNew(p.isNew);
      setIsHot(p.isHot);
      setIsFeatured(p.isFeatured);
      setUnit(p.unit || '件');
      setCostPrice(p.costPrice != null && p.costPrice > 0 ? String(p.costPrice) : '');
      setStock(p.stock != null ? String(p.stock) : '0');
      setVariants(migrateOldVariants(p.variants || []));

      // Build mainImages from images[] or fall back to image
      const fileIds: string[] = p.images && p.images.length > 0
        ? p.images
        : (p.image ? [p.image] : []);
      const displayUrls: string[] = p.imageUrls && p.imageUrls.length > 0
        ? p.imageUrls
        : (p.imageUrl ? [p.imageUrl] : fileIds);
      setMainImages(fileIds.map((fid, i) => ({
        fileID: fid,
        preview: displayUrls[i] || fid,
        isExisting: true,
      })));

      // Resolve cloud:// srcs in description HTML for Quill display
      let desc = p.description || '';
      const cloudIds = extractCloudIds(desc);
      if (cloudIds.length > 0) {
        const urlRes = await resolveFileUrls(cloudIds);
        if (urlRes.success) {
          const map = urlRes.data;
          cloudIds.forEach(fid => {
            const tempUrl = map[fid];
            if (tempUrl) {
              urlToFileId.current.set(tempUrl, fid);
              desc = desc.split(fid).join(tempUrl);
            }
          });
        }
      }
      setDescription(desc);
    }).finally(() => setLoading(false));
  }, [editId]);

  // Upload a File/Blob to cloud, insert into Quill, and track the URL mapping
  const uploadAndInsertImage = useCallback(async (
    editor: ReturnType<ReactQuill['getEditor']>,
    file: File,
    insertIndex: number,
  ) => {
    const placeholderLen = 8;
    editor.insertText(insertIndex, '⏳ 图片上传中...', 'user');
    editor.setSelection(insertIndex + placeholderLen, 0);

    const productId = originalProduct?.id ?? 'draft';
    const cloudPath = generateCloudPath(productId, 'desc', file.name);
    const uploadRes = await uploadFile(file, cloudPath);

    editor.deleteText(insertIndex, placeholderLen);

    if (uploadRes.success) {
      const fileID = uploadRes.data.fileID;
      const urlRes = await resolveFileUrls([fileID]);
      const tempUrl = urlRes.success && urlRes.data[fileID]
        ? urlRes.data[fileID]
        : fileID;
      urlToFileId.current.set(tempUrl, fileID);
      editor.insertEmbed(insertIndex, 'image', tempUrl);
      editor.setSelection(insertIndex + 1, 0);
    } else {
      editor.insertText(insertIndex, '[图片上传失败]', 'user');
    }
  }, [originalProduct]);

  // ── Wire Quill image handler + paste/drop interception ─────────
  const wireQuillImageHandler = useCallback(() => {
    const editor = quillRef.current?.getEditor();
    if (!editor) return;

    // Toolbar button → file picker
    const toolbar = editor.getModule('toolbar') as { addHandler: (name: string, fn: () => void) => void };
    toolbar.addHandler('image', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.click();
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const range = editor.getSelection(true);
        uploadAndInsertImage(editor, file, range.index);
      };
    });

    // Intercept paste: upload clipboard images instead of embedding base64
    const editorRoot = editor.root;
    if ((editorRoot as HTMLElement & { __pasteWired?: boolean }).__pasteWired) return;
    (editorRoot as HTMLElement & { __pasteWired?: boolean }).__pasteWired = true;

    editorRoot.addEventListener('paste', (e: Event) => {
      const ce = e as ClipboardEvent;
      const items = ce.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length === 0) return;

      ce.preventDefault();
      ce.stopPropagation();

      const range = editor.getSelection(true);
      let idx = range.index;
      for (const file of imageFiles) {
        uploadAndInsertImage(editor, file, idx);
        idx++;
      }
    });

    // Intercept drop: upload dropped images instead of embedding base64
    editorRoot.addEventListener('drop', (e: Event) => {
      const de = e as DragEvent;
      const files = de.dataTransfer?.files;
      if (!files || files.length === 0) return;

      const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      de.preventDefault();
      de.stopPropagation();

      const range = editor.getSelection(true);
      let idx = range.index;
      for (const file of imageFiles) {
        uploadAndInsertImage(editor, file, idx);
        idx++;
      }
    });
  }, [originalProduct, uploadAndInsertImage]);

  // Re-wire handler when editor is ready or originalProduct changes
  useEffect(() => {
    const t = setTimeout(wireQuillImageHandler, 300);
    return () => clearTimeout(t);
  }, [wireQuillImageHandler]);

  // ── Description transform: replace temp URLs with fileIDs before save ──
  function transformDescriptionForSave(html: string): string {
    let result = html;
    urlToFileId.current.forEach((fileID, tempUrl) => {
      result = result.split(tempUrl).join(fileID);
    });

    // Strip any remaining base64 images that slipped through (paste/drop edge cases).
    // A single base64 image can be > 1 MB and will blow up the cloud function response limit.
    const base64Re = /(<img\s[^>]*src=")data:image\/[^"]+("[^>]*>)/gi;
    if (base64Re.test(result)) {
      console.warn('[ProductForm] Stripped base64 images from description to prevent oversized payload');
      result = result.replace(base64Re, '<!-- image removed -->');
      showToast('部分粘贴/拖拽的图片未能上传，已自动移除。请使用工具栏按钮重新插入。', 'error');
    }

    return result;
  }

  // ── Main image handlers ──────────────────────────────────────────
  function handleMainImagesAdd(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    e.target.value = '';
    setCropQueue(files.slice(1));
    setCropSrc(URL.createObjectURL(files[0]));
    setRecropIndex(null);
  }

  function onCropDone(blob: Blob) {
    const file = new File([blob], `crop_${Date.now()}.webp`, { type: 'image/webp' });
    const preview = URL.createObjectURL(blob);

    if (recropIndex !== null) {
      setMainImages(prev => {
        const next = [...prev];
        const old = next[recropIndex];
        if (old && !old.isExisting) URL.revokeObjectURL(old.preview);
        next[recropIndex] = { file, preview, isExisting: false };
        return next;
      });
      setRecropIndex(null);
      setCropSrc(null);
      return;
    }

    setMainImages(prev => [...prev, { file, preview, isExisting: false }]);

    if (cropQueue.length > 0) {
      const [next, ...rest] = cropQueue;
      setCropQueue(rest);
      if (cropSrc) URL.revokeObjectURL(cropSrc);
      setCropSrc(URL.createObjectURL(next));
    } else {
      if (cropSrc) URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
    }
  }

  function onCropCancel() {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    if (cropQueue.length > 0) {
      const [next, ...rest] = cropQueue;
      setCropQueue(rest);
      setCropSrc(URL.createObjectURL(next));
    } else {
      setCropSrc(null);
      setCropQueue([]);
    }
    setRecropIndex(null);
  }

  function handleRecrop(index: number) {
    const item = mainImages[index];
    if (!item) return;
    setRecropIndex(index);
    setCropSrc(item.preview);
  }

  function removeMainImage(index: number) {
    setMainImages(prev => {
      const item = prev[index];
      if (item && !item.isExisting) URL.revokeObjectURL(item.preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  // Drag-and-drop reorder
  function onDragStart(index: number) { setDragIndex(index); }
  function onDragOver(e: React.DragEvent, index: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    setMainImages(prev => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(index, 0, moved);
      setDragIndex(index);
      return next;
    });
  }
  function onDragEnd() { setDragIndex(null); }

  function handlePriceChange(newPriceStr: string) {
    const oldPrice = Number(price) || 0;
    const newPrice = Number(newPriceStr) || 0;
    if (variants.length > 0 && oldPrice > 0 && oldPrice !== newPrice) {
      setVariants(prev => syncVariantPriceIfDefault(prev, oldPrice, newPrice));
    }
    setPrice(newPriceStr);
  }

  function handleAddTopVariant() {
    const v = createEmptyVariant();
    v.price = Number(price) || 0;
    setVariants(prev => [...prev, v]);
  }

  // ── Submit ───────────────────────────────────────────────────────
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const savedDescription = transformDescriptionForSave(description);
      const productData: Partial<Product> = {
        name,
        price: Number(price),
        salePrice: salePrice !== '' ? Number(salePrice) : null,
        unit,
        costPrice: costPrice !== '' ? Number(costPrice) : 0,
        labels: selectedLabels,
        category,
        brand,
        description: savedDescription,
        isListed,
        isNew,
        isHot,
        isFeatured,
        stock: hasVariants ? computeTotalStock(variants) : (Number(stock) || 0),
        variants,
      };

      const hasNewImages = mainImages.some(img => !img.isExisting && img.file);

      if (isEditing && editId && originalProduct) {
        const docId = editId;
        const productId = originalProduct.id;
        const savedName = name;

        if (hasNewImages) {
          navigate('/products');
          setSaving(false);
          uploadMainImages(productId).then(async newFileIds => {
            const allImages = buildFinalImagesArray(newFileIds);
            await updateProduct(docId, { ...productData, images: allImages, image: allImages[0] || '' } as Partial<Product>);
            showToast(`"${savedName}" 已更新`);
          }).catch(err => showToast(`图片上传失败: ${err.message}`, 'error'));
        } else {
          const allImages = buildFinalImagesArray([]);
          await updateProduct(docId, { ...productData, images: allImages, image: allImages[0] || '' } as Partial<Product>);
          navigate('/products');
          setSaving(false);
          showToast(`"${savedName}" 已更新`);
        }
      } else {
        const createRes = await createProduct(productData);
        if (!createRes.success) throw new Error(createRes.errMsg || 'Failed to create');
        const docId = createRes.data._id;
        const productId = createRes.data.id;
        const savedName = name;

        navigate('/products');
        setSaving(false);

        if (hasNewImages) {
          uploadMainImages(productId).then(async newFileIds => {
            await updateProduct(docId, { images: newFileIds, image: newFileIds[0] || '' } as Partial<Product>);
            showToast(`"${savedName}" 上架成功`);
          }).catch(err => showToast(`图片上传失败: ${err.message}`, 'error'));
        } else {
          showToast(`"${savedName}" 上架成功`);
        }
      }
    } catch (err) {
      console.error('[ProductForm] Save failed:', err);
      setSaving(false);
      alert('保存失败: ' + (err instanceof Error ? err.message : String(err)));
    }
  }

  // Upload all new main images in order, return their fileIDs
  async function uploadMainImages(productId: number): Promise<string[]> {
    const results: string[] = [];
    let idx = 0;
    for (const item of mainImages) {
      if (item.isExisting && item.fileID) {
        results.push(item.fileID);
      } else if (!item.isExisting && item.file) {
        idx++;
        setUploadProgress(`上传主图 ${idx}...`);
        const cloudPath = generateCloudPath(productId, 'main', item.file.name);
        const res = await uploadFile(item.file, cloudPath);
        if (res.success) results.push(res.data.fileID);
      }
    }

    // Clean up removed existing images
    if (originalProduct) {
      const oldIds = originalProduct.images && originalProduct.images.length > 0
        ? originalProduct.images
        : (originalProduct.image ? [originalProduct.image] : []);
      const toDelete = oldIds.filter(fid => !results.includes(fid));
      if (toDelete.length > 0) deleteFiles(toDelete).catch(() => {});
    }
    return results;
  }

  // Build final images array merging existing + new (for edit without new uploads)
  function buildFinalImagesArray(newFileIds: string[]): string[] {
    if (newFileIds.length > 0) return newFileIds;
    return mainImages.filter(img => img.isExisting && img.fileID).map(img => img.fileID!);
  }

  // ── Render ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">加载中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans pb-12">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/products')}
          className="p-2 hover:bg-gray-100 transition-colors border border-gray-200 bg-white"
        >
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">
          {isEditing ? '编辑商品' : '上架商品'}
        </h1>
      </div>

      <div className="bg-white border border-gray-200">
        <form onSubmit={handleSubmit} className="p-8 space-y-8">

          {/* ── 商品主图 (TOP) ── */}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-widest text-black">商品主图</label>
              <p className="text-[10px] text-gray-400 uppercase tracking-widest mt-1">
                拖拽图片可调整顺序 · 第一张为首图 · 存储至 product_images/{'{id}'}/main/
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              {mainImages.map((item, index) => (
                <div
                  key={index}
                  draggable
                  onDragStart={() => onDragStart(index)}
                  onDragOver={e => onDragOver(e, index)}
                  onDragEnd={onDragEnd}
                  className={`relative group cursor-grab active:cursor-grabbing transition-opacity ${dragIndex === index ? 'opacity-50' : ''}`}
                >
                  <div className="w-36 aspect-[4/5] bg-gray-100 border border-gray-200 overflow-hidden">
                    <RetryImage src={item.preview} alt={`主图 ${index + 1}`} className="w-full h-full object-cover" />
                  </div>
                  {/* First image badge */}
                  {index === 0 && (
                    <div className="absolute top-0 left-0 bg-black text-white text-[9px] font-bold uppercase tracking-widest px-2 py-1">
                      首图
                    </div>
                  )}
                  {/* Drag handle */}
                  <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-white opacity-0 group-hover:opacity-80 transition-opacity">
                    <GripVertical size={16} />
                  </div>
                  {!item.isExisting && (
                    <button
                      type="button"
                      onClick={() => handleRecrop(index)}
                      title="重新裁剪"
                      className="absolute bottom-0 right-0 w-6 h-6 bg-black/70 text-white flex items-center justify-center hover:bg-black transition-colors"
                    >
                      <Crop size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeMainImage(index)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-black text-white flex items-center justify-center hover:bg-gray-700 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}

              {/* Add image button */}
              <label className="flex items-center justify-center w-36 aspect-[4/5] border-2 border-dashed border-gray-300 cursor-pointer hover:border-black transition-colors group">
                <div className="text-center">
                  <Plus size={28} className="mx-auto text-gray-300 group-hover:text-gray-500 transition-colors mb-1" strokeWidth={1.5} />
                  <span className="text-[9px] text-gray-400 uppercase tracking-widest font-bold">添加主图</span>
                </div>
                <input type="file" accept="image/*" multiple onChange={handleMainImagesAdd} className="hidden" />
              </label>
            </div>
          </div>

          {/* ── 名称 & 价格 ── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">商品名称</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">默认价格 ($)</label>
              <input
                type="number"
                required
                step="0.01"
                min="0"
                value={price}
                onChange={e => handlePriceChange(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              />
              {variants.length > 0 && (
                <p className="text-[10px] text-gray-400 uppercase tracking-widest">
                  修改后将自动同步仍使用此价格的规格
                </p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">折后价格 ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="留空 = 无折扣"
                value={salePrice}
                onChange={e => setSalePrice(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              />
              {salePrice && Number(salePrice) > 0 && Number(price) > 0 && (
                <p className="text-[10px] text-gray-500 uppercase tracking-widest">
                  折扣 {Math.round((1 - Number(salePrice) / Number(price)) * 100)}% OFF
                </p>
              )}
            </div>
          </div>

          {/* ── 单位 & 进货价 & 库存 ── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">货品单位</label>
              <input type="text" placeholder="件、个、支、盒、套..." value={unit} onChange={e => setUnit(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">进货价 ($)</label>
              <input type="number" min="0" step="0.01" placeholder="0.00" value={costPrice} onChange={e => setCostPrice(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors" />
              <p className="text-[10px] text-gray-400 uppercase tracking-widest">
                也可在「库存管理」中配置
              </p>
            </div>
            {!hasVariants && (
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-black">库存数量</label>
                <input type="number" min="0" step="1" value={stock} onChange={e => setStock(e.target.value)}
                  className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors" />
                <p className="text-[10px] text-gray-400 uppercase tracking-widest">
                  0 = 已售罄，购买成功时自动扣减。添加规格后，库存移至规格叶子节点管理
                </p>
              </div>
            )}
          </div>

          {/* ── 品类 & 品牌 ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">品类</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">品牌</label>
              <select
                value={brand}
                onChange={e => setBrand(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              >
                <option value="">— 无品牌 —</option>
                {brands.map(b => (
                  <option key={b.id} value={b.name}>{b.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* ── 标签选择 ── */}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-widest text-black">商品标签</label>
              <p className="text-[10px] text-gray-400 uppercase tracking-widest mt-1">
                从下拉菜单选择标签 · 标签会显示在商品图片左上角 · 可在「标签管理」中添加
              </p>
            </div>

            {/* Dropdown to add */}
            <select
              value=""
              onChange={e => {
                const name = e.target.value;
                if (name && !selectedLabels.includes(name)) {
                  setSelectedLabels(prev => [...prev, name]);
                }
              }}
              className="w-full max-w-xs p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
            >
              <option value="">— 选择标签 —</option>
              {allLabels
                .filter(l => !selectedLabels.includes(l.name))
                .map(label => (
                  <option key={String(label._id)} value={label.name}>{label.name}</option>
                ))
              }
            </select>

            {/* Selected chips */}
            {selectedLabels.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {selectedLabels.map(name => {
                  const labelDef = allLabels.find(l => l.name === name);
                  return (
                    <span
                      key={name}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-widest"
                      style={{
                        backgroundColor: labelDef?.color ?? '#000',
                        color: labelDef?.textColor ?? '#fff',
                      }}
                    >
                      {name}
                      <button
                        type="button"
                        onClick={() => setSelectedLabels(prev => prev.filter(n => n !== name))}
                        className="opacity-70 hover:opacity-100 transition-opacity ml-1"
                      >
                        <X size={14} strokeWidth={2} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── 上架状态 ── */}
          <div className="space-y-4">
            <label className="text-xs font-bold uppercase tracking-widest text-black">上架状态</label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsListed(!isListed)}
                className={`relative inline-flex h-6 w-11 items-center transition-colors border ${
                  isListed ? 'bg-green-500 border-green-500' : 'bg-gray-200 border-gray-300'
                }`}
              >
                <span className={`inline-block h-4 w-4 transform bg-white border transition-transform ${
                  isListed ? 'translate-x-6 border-green-500' : 'translate-x-1 border-gray-300'
                }`} />
              </button>
              <span className={`text-sm font-bold ${isListed ? 'text-green-600' : 'text-gray-400'}`}>
                {isListed ? '已上架 — 前端可见' : '未上架 — 前端隐藏'}
              </span>
            </div>
            <p className="text-[10px] text-gray-400">关闭后商品不会在小程序前端展示，但仍可在后台管理。</p>
          </div>

          {/* ── 商品状态 ── */}
          <div className="space-y-4">
            <label className="text-xs font-bold uppercase tracking-widest text-black">商品标记</label>
            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHot}
                  onChange={e => {
                    const checked = e.target.checked;
                    setIsHot(checked);
                    if (checked) {
                      if (!isNew && !isFeatured) setIsNew(true);
                    } else {
                      setIsNew(false);
                      setIsFeatured(false);
                    }
                  }}
                  className="w-4 h-4 accent-black"
                />
                <span className="text-sm text-gray-700">热门推荐</span>
              </label>
              {isHot && (
                <select
                  value={isNew ? 'new' : isFeatured ? 'featured' : 'new'}
                  onChange={e => {
                    const v = e.target.value;
                    setIsNew(v === 'new');
                    setIsFeatured(v === 'featured');
                  }}
                  className="px-3 py-1.5 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors bg-white"
                >
                  <option value="new">新品</option>
                  <option value="featured">精选</option>
                </select>
              )}
            </div>
          </div>

          {/* ── 商品描述 (Quill with image upload) ── */}
          <div className="space-y-2">
            <div>
              <label className="text-xs font-bold uppercase tracking-widest text-black">商品描述</label>
              <p className="text-[10px] text-gray-400 uppercase tracking-widest mt-1">
                点击工具栏图片按钮可直接上传图片嵌入描述，图片存至 product_images/{'{'}{'{'}id{'}'}{'}'}/desc/
              </p>
            </div>
            <div className="border border-gray-200">
              <ReactQuill
                ref={quillRef}
                theme="snow"
                value={description}
                onChange={setDescription}
                modules={quillModules}
                className="h-72 mb-12"
                onChangeSelection={() => {
                  // Re-wire handler if editor was just mounted
                  wireQuillImageHandler();
                }}
              />
            </div>
          </div>

          {/* ── 商品规格 (nested tree) ── */}
          <div className="space-y-4 pt-4 border-t border-gray-200">
            <div className="flex justify-between items-center">
              <div>
                <label className="text-xs font-bold uppercase tracking-widest text-black">商品规格 (可选)</label>
                {hasVariants && (
                  <p className="text-[10px] text-gray-400 mt-1">
                    总库存: {computeTotalStock(variants)} · 库存仅在叶子节点(无子规格)设置 · 点击 + 可添加子规格
                  </p>
                )}
              </div>
              <button type="button" onClick={handleAddTopVariant}
                className="text-xs font-bold uppercase tracking-widest text-black flex items-center gap-1 hover:underline underline-offset-4">
                <Plus size={14} strokeWidth={2} /> 添加规格
              </button>
            </div>

            {hasVariants && (
              <VariantEditor
                nodes={variants}
                depth={0}
                defaultPrice={Number(price) || 0}
                onChange={setVariants}
              />
            )}

            {!hasVariants && (
              <p className="text-[10px] text-gray-400 uppercase tracking-widest">
                未添加规格。添加规格后可设置不同尺码、颜色、款式各自的价格和库存，并支持无限嵌套子规格。
              </p>
            )}
          </div>

          {/* ── 提交 ── */}
          <div className="pt-8 border-t border-gray-200 flex justify-end gap-4 items-center">
            {uploadProgress && (
              <span className="text-xs text-gray-500 uppercase tracking-widest font-bold animate-pulse">
                {uploadProgress}
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="px-8 py-3 border border-black text-black text-xs font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-8 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              {saving ? '保存中...' : '保存商品'}
            </button>
          </div>

        </form>
      </div>

      {/* Image Cropper Modal */}
      {cropSrc && (
        <ImageCropper
          imageSrc={cropSrc}
          aspect={4 / 5}
          onCropDone={onCropDone}
          onCancel={onCropCancel}
        />
      )}
    </div>
  );
}
