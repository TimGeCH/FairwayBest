import { useState, useEffect, useRef, useCallback, type FormEvent, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, ArrowLeft, ArrowRight, X, GripVertical, Check, Wrench, Link2 } from 'lucide-react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {
  fetchProduct,
  fetchProducts,
  fetchCategories,
  createProduct,
  updateProduct,
  uploadFile,
  deleteFiles,
  resolveFileUrls,
  generateCloudPath,
  fetchProductRelations,
  createProductRelation,
  deleteProductRelation,
  getDefaultComponentSlots,
  PRODUCT_TYPES,
  CLUB_TYPES,
  FLEX_OPTIONS,
  KICK_POINT_OPTIONS,
  GRIP_SIZE_OPTIONS,
  GRIP_MATERIAL_OPTIONS,
  COMPATIBILITY_OPTIONS,
  type Category,
  type Variant,
  type Product,
  type ProductSpecs,
  type ComponentSlot,
  type ProductRelation,
  type ProductType,
  type ClubType,
} from '../api';
import { showToast } from '../utils/toast';

interface ImageItem {
  file?: File;
  preview: string;
  fileID?: string;
  isExisting: boolean;
}

const STEPS = ['基本信息', '规格参数', '配件槽 & 组装', '关联商品'] as const;

const quillModules = {
  toolbar: {
    container: [
      [{ header: [1, 2, false] }],
      ['bold', 'italic', 'underline', 'strike', 'blockquote'],
      [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
      ['link', 'image'],
      ['clean'],
    ],
  },
};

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
  const urlToFileId = useRef<Map<string, string>>(new Map());

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [currentStep, setCurrentStep] = useState(0);

  // Step 1: Basic info
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [productType, setProductType] = useState<ProductType>('accessory');
  const [clubType, setClubType] = useState<ClubType>('universal');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [isHot, setIsHot] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);

  // Images
  const [mainImages, setMainImages] = useState<ImageItem[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Step 2: Specs & Variants
  const [specs, setSpecs] = useState<ProductSpecs>({});
  const [variants, setVariants] = useState<Variant[]>([]);

  // Step 3: Component Slots
  const [componentSlots, setComponentSlots] = useState<ComponentSlot[]>([]);

  // Step 4: Relations
  const [relations, setRelations] = useState<(ProductRelation & { productName?: string })[]>([]);
  const [relationSearch, setRelationSearch] = useState('');
  const [relationSearchResults, setRelationSearchResults] = useState<Product[]>([]);
  const [selectedSlotForRelation, setSelectedSlotForRelation] = useState('');
  const [showRelationModal, setShowRelationModal] = useState(false);

  const [originalProduct, setOriginalProduct] = useState<Product | null>(null);

  // ── Load categories ──────────────────────────────────────────
  useEffect(() => {
    fetchCategories().then(res => {
      if (res.success) setCategories(res.data);
    });
  }, []);

  // ── Load product for edit ────────────────────────────────────
  useEffect(() => {
    if (!editId) return;
    setLoading(true);
    fetchProduct(editId).then(async res => {
      if (!res.success) return;
      const p = res.data;
      setOriginalProduct(p);
      setName(p.name);
      setBrand(p.brand || '');
      setModel(p.model || '');
      setSku(p.sku || '');
      setPrice(String(p.price));
      setCompareAtPrice(p.compareAtPrice ? String(p.compareAtPrice) : '');
      setProductType((p.productType as ProductType) || 'accessory');
      setClubType((p.clubType as ClubType) || 'universal');
      setCategory(p.category || '');
      setIsNew(p.isNew);
      setIsHot(p.isHot);
      setIsFeatured(p.isFeatured);
      setIsActive(p.isActive !== false);
      setSpecs(p.specs || {});
      setVariants(p.variants || []);
      setComponentSlots(p.componentSlots || []);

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

      // Load relations
      const relRes = await fetchProductRelations(editId);
      if (relRes.success) setRelations(relRes.data);
    }).finally(() => setLoading(false));
  }, [editId]);

  // ── Auto-fill component slots when product type changes ──────
  function handleProductTypeChange(newType: ProductType) {
    setProductType(newType);
    if (!isEditing && componentSlots.length === 0) {
      setComponentSlots(getDefaultComponentSlots(newType, clubType));
    }
  }

  function handleClubTypeChange(newClubType: ClubType) {
    setClubType(newClubType);
    if (!isEditing && componentSlots.length === 0) {
      setComponentSlots(getDefaultComponentSlots(productType, newClubType));
    }
  }

  // ── Quill image handler ──────────────────────────────────────
  const wireQuillImageHandler = useCallback(() => {
    const editor = quillRef.current?.getEditor();
    if (!editor) return;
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
        editor.insertText(range.index, '⏳ uploading...', 'user');
        editor.setSelection(range.index + 15, 0);

        const productId = originalProduct?.id ?? 'draft';
        const cloudPath = generateCloudPath(productId, 'desc', file.name);
        const uploadRes = await uploadFile(file, cloudPath);
        editor.deleteText(range.index, 15);

        if (uploadRes.success) {
          const fileID = uploadRes.data.fileID;
          const urlRes = await resolveFileUrls([fileID]);
          const tempUrl = urlRes.success && urlRes.data[fileID] ? urlRes.data[fileID] : fileID;
          urlToFileId.current.set(tempUrl, fileID);
          editor.insertEmbed(range.index, 'image', tempUrl);
          editor.setSelection(range.index + 1, 0);
        }
      };
    });
  }, [originalProduct]);

  useEffect(() => {
    const t = setTimeout(wireQuillImageHandler, 300);
    return () => clearTimeout(t);
  }, [wireQuillImageHandler]);

  function transformDescriptionForSave(html: string): string {
    let result = html;
    urlToFileId.current.forEach((fileID, tempUrl) => {
      result = result.split(tempUrl).join(fileID);
    });
    return result;
  }

  // ── Image handlers ───────────────────────────────────────────
  function handleMainImagesAdd(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    const newItems: ImageItem[] = files.map(f => ({
      file: f, preview: URL.createObjectURL(f), isExisting: false,
    }));
    setMainImages(prev => [...prev, ...newItems]);
    e.target.value = '';
  }

  function removeMainImage(index: number) {
    setMainImages(prev => {
      const item = prev[index];
      if (item && !item.isExisting) URL.revokeObjectURL(item.preview);
      return prev.filter((_, i) => i !== index);
    });
  }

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

  // ── Variant handlers ─────────────────────────────────────────
  function handleAddVariant() {
    setVariants(prev => [...prev, { variantId: `new_v${Date.now()}`, name: '', price: 0 }]);
  }
  function handleRemoveVariant(index: number) {
    setVariants(prev => prev.filter((_, i) => i !== index));
  }
  function handleVariantChange(index: number, field: keyof Variant, value: string | number) {
    setVariants(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  }

  // ── Component Slot handlers ──────────────────────────────────
  function addSlot() {
    setComponentSlots(prev => [...prev, {
      slotKey: '',
      label: '',
      required: false,
      allowedProductTypes: [],
      allowedClubTypes: ['universal'],
      maxQuantity: 1,
      assemblyAvailable: false,
      assemblyFee: 0,
      assemblyLabel: '',
      assemblyDescription: '',
    }]);
  }

  function removeSlot(index: number) {
    setComponentSlots(prev => prev.filter((_, i) => i !== index));
  }

  function updateSlot(index: number, field: keyof ComponentSlot, value: unknown) {
    setComponentSlots(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  }

  function applyDefaultSlots() {
    setComponentSlots(getDefaultComponentSlots(productType, clubType));
  }

  // ── Relation handlers ────────────────────────────────────────
  async function searchForRelation() {
    if (!relationSearch.trim()) return;
    const res = await fetchProducts({
      keyword: relationSearch,
      pageSize: 20,
    });
    if (res.success) {
      setRelationSearchResults(res.data.list.filter(p => p._id !== editId));
    }
  }

  async function addRelation(targetProduct: Product) {
    if (!editId) {
      showToast('请先保存商品后再添加关联', 'error');
      return;
    }
    const slotKey = selectedSlotForRelation || componentSlots[0]?.slotKey || 'generic';
    const reverseSlotKey = inferReverseSlotKey(productType, targetProduct.productType);

    const relData: Omit<ProductRelation, '_id'> = {
      productIdA: editId,
      productIdB: targetProduct._id,
      relationType: inferRelationType(productType, targetProduct.productType),
      slotKeyForA: slotKey,
      slotKeyForB: reverseSlotKey,
      compatibility: 'good',
      notes: '',
    };

    const res = await createProductRelation(relData);
    if (res.success) {
      setRelations(prev => [...prev, { ...relData, _id: res.data._id, productName: targetProduct.name }]);
      showToast('关联已添加');
    }
    setShowRelationModal(false);
    setRelationSearch('');
    setRelationSearchResults([]);
  }

  async function removeRelation(relId: string) {
    const res = await deleteProductRelation(relId);
    if (res.success) {
      setRelations(prev => prev.filter(r => r._id !== relId));
      showToast('关联已移除');
    }
  }

  function inferRelationType(typeA: string, typeB: string): string {
    const pair = [typeA, typeB].sort().join('_');
    const map: Record<string, string> = {
      'head_shaft': 'shaft_head',
      'grip_shaft': 'shaft_grip',
      'adapter_shaft': 'shaft_adapter',
      'adapter_head': 'head_adapter',
      'ferrule_shaft': 'shaft_ferrule',
    };
    return map[pair] || 'generic';
  }

  function inferReverseSlotKey(myType: string, otherType: string): string {
    return myType || 'generic';
  }

  // ── Submit ───────────────────────────────────────────────────
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const savedDescription = transformDescriptionForSave(description);
      const productData: Partial<Product> = {
        name,
        brand,
        model,
        sku,
        price: Number(price),
        compareAtPrice: Number(compareAtPrice) || 0,
        productType,
        clubType,
        category,
        categoryId: '',
        subCategoryId: '',
        specs,
        description: savedDescription,
        features: [],
        isNew,
        isHot,
        isFeatured,
        isActive,
        variants,
        componentSlots,
        sortOrder: 0,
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
    if (originalProduct) {
      const oldIds = originalProduct.images && originalProduct.images.length > 0
        ? originalProduct.images
        : (originalProduct.image ? [originalProduct.image] : []);
      const toDelete = oldIds.filter(fid => !results.includes(fid));
      if (toDelete.length > 0) deleteFiles(toDelete).catch(() => {});
    }
    return results;
  }

  function buildFinalImagesArray(newFileIds: string[]): string[] {
    if (newFileIds.length > 0) return newFileIds;
    return mainImages.filter(img => img.isExisting && img.fileID).map(img => img.fileID!);
  }

  // ── Step navigation ──────────────────────────────────────────
  function goToStep(step: number) {
    if (step < 0 || step >= STEPS.length) return;
    setCurrentStep(step);
  }

  // ── Render ───────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">加载中...</p>
      </div>
    );
  }

  const inputClass = 'w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors';
  const labelClass = 'text-xs font-bold uppercase tracking-widest text-black';
  const subLabelClass = 'text-[10px] font-bold uppercase tracking-widest text-gray-500';

  return (
    <div className="space-y-6 font-sans pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/products')} className="p-2 hover:bg-gray-100 transition-colors border border-gray-200 bg-white">
          <ArrowLeft size={20} strokeWidth={1.5} />
        </button>
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">
          {isEditing ? '编辑商品' : '上架商品'}
        </h1>
      </div>

      {/* Step indicators */}
      <div className="flex items-center gap-0 bg-white border border-gray-200">
        {STEPS.map((stepName, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => goToStep(idx)}
            className={`flex-1 py-3 px-4 text-[10px] font-bold uppercase tracking-widest transition-colors border-b-2 ${
              idx === currentStep
                ? 'border-black text-black bg-white'
                : idx < currentStep
                  ? 'border-gray-300 text-gray-500 bg-gray-50'
                  : 'border-transparent text-gray-400 bg-gray-50'
            }`}
          >
            <span className="mr-1">{idx + 1}.</span>
            {stepName}
          </button>
        ))}
      </div>

      <div className="bg-white border border-gray-200">
        <form onSubmit={handleSubmit} className="p-8 space-y-8">

          {/* ══════════ Step 1: Basic Info ══════════ */}
          {currentStep === 0 && (
            <div className="space-y-8">
              {/* Images */}
              <div className="space-y-3">
                <div>
                  <label className={labelClass}>商品主图</label>
                  <p className="text-[10px] text-gray-400 uppercase tracking-widest mt-1">
                    拖拽可调整顺序 · 第一张为首图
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
                        <img src={item.preview} alt={`主图 ${index + 1}`} className="w-full h-full object-cover" />
                      </div>
                      {index === 0 && (
                        <div className="absolute top-0 left-0 bg-black text-white text-[9px] font-bold uppercase tracking-widest px-2 py-1">首图</div>
                      )}
                      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-white opacity-0 group-hover:opacity-80 transition-opacity">
                        <GripVertical size={16} />
                      </div>
                      <button type="button" onClick={() => removeMainImage(index)} className="absolute -top-2 -right-2 w-6 h-6 bg-black text-white flex items-center justify-center hover:bg-gray-700 transition-colors">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  <label className="flex items-center justify-center w-36 aspect-[4/5] border-2 border-dashed border-gray-300 cursor-pointer hover:border-black transition-colors group">
                    <div className="text-center">
                      <Plus size={28} className="mx-auto text-gray-300 group-hover:text-gray-500 transition-colors mb-1" strokeWidth={1.5} />
                      <span className="text-[9px] text-gray-400 uppercase tracking-widest font-bold">添加主图</span>
                    </div>
                    <input type="file" accept="image/*" multiple onChange={handleMainImagesAdd} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Name & Brand */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className={labelClass}>商品名称 *</label>
                  <input type="text" required value={name} onChange={e => setName(e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>品牌 Brand</label>
                  <input type="text" value={brand} onChange={e => setBrand(e.target.value)} className={inputClass} placeholder="e.g. Aldila, Golf Pride, Titleist" />
                </div>
              </div>

              {/* Model & SKU */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className={labelClass}>型号 Model</label>
                  <input type="text" value={model} onChange={e => setModel(e.target.value)} className={inputClass} placeholder="e.g. Rogue White 130 MSI" />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>SKU</label>
                  <input type="text" value={sku} onChange={e => setSku(e.target.value)} className={inputClass} />
                </div>
              </div>

              {/* Product Type & Club Type */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className={labelClass}>产品类型 *</label>
                  <select value={productType} onChange={e => handleProductTypeChange(e.target.value as ProductType)} className={inputClass}>
                    {PRODUCT_TYPES.map(pt => <option key={pt.value} value={pt.value}>{pt.label}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>球杆类型</label>
                  <select value={clubType} onChange={e => handleClubTypeChange(e.target.value as ClubType)} className={inputClass}>
                    {CLUB_TYPES.map(ct => <option key={ct.value} value={ct.value}>{ct.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Price */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <label className={labelClass}>价格 (AUD) *</label>
                  <input type="number" required step="0.01" min="0" value={price} onChange={e => setPrice(e.target.value)} className={inputClass} />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>划线价 (AUD)</label>
                  <input type="number" step="0.01" min="0" value={compareAtPrice} onChange={e => setCompareAtPrice(e.target.value)} className={inputClass} placeholder="原价，留空不显示" />
                </div>
                <div className="space-y-2">
                  <label className={labelClass}>分类</label>
                  <select value={category} onChange={e => setCategory(e.target.value)} className={inputClass}>
                    <option value="">-- 选择分类 --</option>
                    {categories.filter(c => c.level === 1 || !c.parentId).map(c => (
                      <option key={String(c._id || c.id)} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status flags */}
              <div className="space-y-3">
                <label className={labelClass}>商品状态</label>
                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} className="w-4 h-4 accent-black" />
                    <span className="text-sm text-gray-700">上架（展示给用户）</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isNew} onChange={e => setIsNew(e.target.checked)} className="w-4 h-4 accent-black" />
                    <span className="text-sm text-gray-700">新品</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isHot} onChange={e => setIsHot(e.target.checked)} className="w-4 h-4 accent-black" />
                    <span className="text-sm text-gray-700">热门</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isFeatured} onChange={e => setIsFeatured(e.target.checked)} className="w-4 h-4 accent-black" />
                    <span className="text-sm text-gray-700">精选</span>
                  </label>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <label className={labelClass}>商品描述</label>
                <div className="border border-gray-200">
                  <ReactQuill
                    ref={quillRef}
                    theme="snow"
                    value={description}
                    onChange={setDescription}
                    modules={quillModules}
                    className="h-48 mb-12"
                    onChangeSelection={() => wireQuillImageHandler()}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ══════════ Step 2: Specs & Variants ══════════ */}
          {currentStep === 1 && (
            <div className="space-y-8">
              <div>
                <h2 className={labelClass}>规格参数 — {PRODUCT_TYPES.find(p => p.value === productType)?.label || productType}</h2>
                <p className="text-[10px] text-gray-400 mt-1">根据产品类型填写对应的规格字段</p>
              </div>

              {/* Shaft specs */}
              {productType === 'shaft' && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className={subLabelClass}>硬度 Flex</label>
                    <select value={specs.flex || ''} onChange={e => setSpecs(s => ({ ...s, flex: e.target.value }))} className={inputClass}>
                      <option value="">--</option>
                      {FLEX_OPTIONS.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>重量 (g)</label>
                    <input type="number" value={specs.weight || ''} onChange={e => setSpecs(s => ({ ...s, weight: Number(e.target.value) || undefined }))} className={inputClass} placeholder="e.g. 55" />
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>长度 (inch)</label>
                    <input type="number" step="0.1" value={specs.length || ''} onChange={e => setSpecs(s => ({ ...s, length: Number(e.target.value) || undefined }))} className={inputClass} placeholder="e.g. 46" />
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>扭矩 Torque (°)</label>
                    <input type="number" step="0.1" value={specs.torque || ''} onChange={e => setSpecs(s => ({ ...s, torque: Number(e.target.value) || undefined }))} className={inputClass} placeholder="e.g. 3.8" />
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>弯曲点 Kick Point</label>
                    <select value={specs.kickPoint || ''} onChange={e => setSpecs(s => ({ ...s, kickPoint: e.target.value }))} className={inputClass}>
                      <option value="">--</option>
                      {KICK_POINT_OPTIONS.map(k => <option key={k} value={k}>{k}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>尖端直径 Tip (mm)</label>
                    <input type="number" step="0.001" value={specs.tipDiameter || ''} onChange={e => setSpecs(s => ({ ...s, tipDiameter: Number(e.target.value) || undefined }))} className={inputClass} placeholder="e.g. 0.335" />
                  </div>
                </div>
              )}

              {/* Head specs */}
              {productType === 'head' && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className={subLabelClass}>仰角 Loft (°)</label>
                    <input type="number" step="0.5" value={specs.loft || ''} onChange={e => setSpecs(s => ({ ...s, loft: Number(e.target.value) || undefined }))} className={inputClass} placeholder="e.g. 10.5" />
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>惯用手</label>
                    <select value={specs.handedness || ''} onChange={e => setSpecs(s => ({ ...s, handedness: e.target.value }))} className={inputClass}>
                      <option value="">--</option>
                      <option value="right">右手 Right</option>
                      <option value="left">左手 Left</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>表面处理 Finish</label>
                    <input type="text" value={specs.finish || ''} onChange={e => setSpecs(s => ({ ...s, finish: e.target.value }))} className={inputClass} placeholder="e.g. Chrome, Satin" />
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>杆颈内径 (mm)</label>
                    <input type="number" step="0.001" value={specs.hoselDiameter || ''} onChange={e => setSpecs(s => ({ ...s, hoselDiameter: Number(e.target.value) || undefined }))} className={inputClass} placeholder="e.g. 0.335" />
                  </div>
                  <div className="space-y-2 flex items-end">
                    <label className="flex items-center gap-2 cursor-pointer pb-3">
                      <input type="checkbox" checked={specs.adjustable || false} onChange={e => setSpecs(s => ({ ...s, adjustable: e.target.checked }))} className="w-4 h-4 accent-black" />
                      <span className="text-sm text-gray-700">可调仰角 Adjustable</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Grip specs */}
              {productType === 'grip' && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className={subLabelClass}>尺寸 Size</label>
                    <select value={specs.size || ''} onChange={e => setSpecs(s => ({ ...s, size: e.target.value }))} className={inputClass}>
                      <option value="">--</option>
                      {GRIP_SIZE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>材质 Material</label>
                    <select value={specs.material || ''} onChange={e => setSpecs(s => ({ ...s, material: e.target.value }))} className={inputClass}>
                      <option value="">--</option>
                      {GRIP_MATERIAL_OPTIONS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>内径 Core Size (inch)</label>
                    <input type="number" step="0.001" value={specs.coreSize || ''} onChange={e => setSpecs(s => ({ ...s, coreSize: Number(e.target.value) || undefined }))} className={inputClass} placeholder="e.g. 0.580" />
                  </div>
                </div>
              )}

              {/* Adapter specs */}
              {productType === 'adapter' && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className={subLabelClass}>适配品牌</label>
                    <input type="text" value={specs.fitsBrand || ''} onChange={e => setSpecs(s => ({ ...s, fitsBrand: e.target.value }))} className={inputClass} placeholder="e.g. Callaway" />
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>适配型号</label>
                    <input type="text" value={specs.fitsModel || ''} onChange={e => setSpecs(s => ({ ...s, fitsModel: e.target.value }))} className={inputClass} placeholder="e.g. Paradym AI" />
                  </div>
                  <div className="space-y-2">
                    <label className={subLabelClass}>尖端尺寸 (mm)</label>
                    <input type="number" step="0.001" value={specs.tipSize || ''} onChange={e => setSpecs(s => ({ ...s, tipSize: Number(e.target.value) || undefined }))} className={inputClass} />
                  </div>
                </div>
              )}

              {/* Generic specs (color / notes) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className={subLabelClass}>颜色 Color</label>
                  <input type="text" value={specs.color || ''} onChange={e => setSpecs(s => ({ ...s, color: e.target.value }))} className={inputClass} />
                </div>
                <div className="space-y-2">
                  <label className={subLabelClass}>备注 Notes</label>
                  <input type="text" value={specs.notes || ''} onChange={e => setSpecs(s => ({ ...s, notes: e.target.value }))} className={inputClass} />
                </div>
              </div>

              {/* Variants */}
              <div className="space-y-4 pt-6 border-t border-gray-200">
                <div className="flex justify-between items-center">
                  <label className={labelClass}>商品规格变体 (Variants)</label>
                  <button type="button" onClick={handleAddVariant} className="text-xs font-bold uppercase tracking-widest text-black flex items-center gap-1 hover:underline underline-offset-4">
                    <Plus size={14} strokeWidth={2} /> 添加规格
                  </button>
                </div>
                {variants.map((variant, index) => (
                  <div key={variant.variantId || index} className="flex gap-4 items-end bg-gray-50 p-4 border border-gray-200">
                    <div className="flex-1 space-y-2">
                      <label className={subLabelClass}>规格名称</label>
                      <input type="text" required value={variant.name} onChange={e => handleVariantChange(index, 'name', e.target.value)} className="w-full p-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors" placeholder="e.g. Regular (R), 55g Stiff" />
                    </div>
                    <div className="w-32 space-y-2">
                      <label className={subLabelClass}>价格 (AUD)</label>
                      <input type="number" required step="0.01" min="0" value={variant.price} onChange={e => handleVariantChange(index, 'price', parseFloat(e.target.value) || 0)} className="w-full p-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors" />
                    </div>
                    <button type="button" onClick={() => handleRemoveVariant(index)} className="p-2 text-gray-400 hover:text-red-600 transition-colors mb-1">
                      <Trash2 size={20} strokeWidth={1.5} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ══════════ Step 3: Component Slots & Assembly ══════════ */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className={labelClass}>配件槽配置</h2>
                  <p className="text-[10px] text-gray-400 mt-1">定义此商品可接受哪些类型的配件，以及组装服务费</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={applyDefaultSlots} className="px-4 py-2 border border-gray-300 text-[10px] font-bold uppercase tracking-widest hover:border-black hover:text-black transition-colors">
                    自动预设
                  </button>
                  <button type="button" onClick={addSlot} className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-1">
                    <Plus size={14} strokeWidth={2} /> 新增槽位
                  </button>
                </div>
              </div>

              {componentSlots.length === 0 && (
                <div className="py-12 text-center text-gray-400 text-xs uppercase tracking-widest border-2 border-dashed border-gray-200">
                  暂无配件槽 · 点击"自动预设"根据产品类型自动填充
                </div>
              )}

              {componentSlots.map((slot, idx) => (
                <div key={idx} className="border border-gray-200 p-6 space-y-4 relative">
                  <button type="button" onClick={() => removeSlot(idx)} className="absolute top-3 right-3 text-gray-400 hover:text-red-600 transition-colors">
                    <Trash2 size={16} strokeWidth={1.5} />
                  </button>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <label className={subLabelClass}>槽标识 Key</label>
                      <input type="text" value={slot.slotKey} onChange={e => updateSlot(idx, 'slotKey', e.target.value)} className={inputClass} placeholder="e.g. head, grip" />
                    </div>
                    <div className="space-y-2">
                      <label className={subLabelClass}>展示名称</label>
                      <input type="text" value={slot.label} onChange={e => updateSlot(idx, 'label', e.target.value)} className={inputClass} placeholder="e.g. 配杆头" />
                    </div>
                    <div className="space-y-2">
                      <label className={subLabelClass}>允许类型</label>
                      <select value={slot.allowedProductTypes[0] || ''} onChange={e => updateSlot(idx, 'allowedProductTypes', e.target.value ? [e.target.value] : [])} className={inputClass}>
                        <option value="">--</option>
                        {PRODUCT_TYPES.map(pt => <option key={pt.value} value={pt.value}>{pt.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className={subLabelClass}>最多选择</label>
                      <input type="number" min="1" max="10" value={slot.maxQuantity} onChange={e => updateSlot(idx, 'maxQuantity', Number(e.target.value) || 1)} className={inputClass} />
                    </div>
                  </div>

                  {/* Assembly section */}
                  <div className="bg-gray-50 p-4 border border-gray-100 space-y-3">
                    <div className="flex items-center gap-3">
                      <Wrench size={16} className="text-gray-500" />
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={slot.assemblyAvailable} onChange={e => updateSlot(idx, 'assemblyAvailable', e.target.checked)} className="w-4 h-4 accent-black" />
                        <span className="text-xs font-bold uppercase tracking-widest text-gray-700">提供组装服务</span>
                      </label>
                    </div>
                    {slot.assemblyAvailable && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pl-7">
                        <div className="space-y-2">
                          <label className={subLabelClass}>组装费 (AUD)</label>
                          <input type="number" step="0.01" min="0" value={slot.assemblyFee} onChange={e => updateSlot(idx, 'assemblyFee', Number(e.target.value) || 0)} className={inputClass} />
                        </div>
                        <div className="space-y-2">
                          <label className={subLabelClass}>勾选文字</label>
                          <input type="text" value={slot.assemblyLabel} onChange={e => updateSlot(idx, 'assemblyLabel', e.target.value)} className={inputClass} placeholder="e.g. 需要商家安装 (+$30)" />
                        </div>
                        <div className="space-y-2">
                          <label className={subLabelClass}>服务描述</label>
                          <input type="text" value={slot.assemblyDescription} onChange={e => updateSlot(idx, 'assemblyDescription', e.target.value)} className={inputClass} placeholder="e.g. 包含上杆、固化检测" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ══════════ Step 4: Relations ══════════ */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className={labelClass}>关联商品（兼容配件）</h2>
                  <p className="text-[10px] text-gray-400 mt-1">
                    {isEditing ? '搜索并绑定兼容商品，关系双向生效' : '请先保存商品后再添加关联'}
                  </p>
                </div>
                {isEditing && (
                  <button type="button" onClick={() => setShowRelationModal(true)} className="px-4 py-2 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-1">
                    <Link2 size={14} strokeWidth={2} /> 添加关联
                  </button>
                )}
              </div>

              {relations.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-xs uppercase tracking-widest border-2 border-dashed border-gray-200">
                  {isEditing ? '暂无关联商品 · 点击"添加关联"开始配置' : '请先完成前三步并保存商品'}
                </div>
              ) : (
                <table className="w-full text-left border-collapse border border-gray-200">
                  <thead>
                    <tr className="bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500 border-b border-gray-200">
                      <th className="p-3 font-bold">槽位</th>
                      <th className="p-3 font-bold">关联商品 ID</th>
                      <th className="p-3 font-bold">关系类型</th>
                      <th className="p-3 font-bold">兼容性</th>
                      <th className="p-3 font-bold text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {relations.map(rel => {
                      const isA = rel.productIdA === editId;
                      const otherSlot = isA ? rel.slotKeyForA : rel.slotKeyForB;
                      const otherId = isA ? rel.productIdB : rel.productIdA;
                      return (
                        <tr key={rel._id} className="hover:bg-gray-50 transition-colors">
                          <td className="p-3 text-xs font-bold uppercase">{otherSlot}</td>
                          <td className="p-3 text-xs text-gray-600 font-mono">{otherId.slice(0, 16)}...</td>
                          <td className="p-3 text-xs">{rel.relationType}</td>
                          <td className="p-3 text-xs">
                            <span className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                              rel.compatibility === 'perfect' ? 'bg-green-100 text-green-800' :
                              rel.compatibility === 'good' ? 'bg-blue-100 text-blue-800' :
                              'bg-gray-100 text-gray-600'
                            }`}>
                              {rel.compatibility}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button type="button" onClick={() => removeRelation(rel._id!)} className="text-gray-400 hover:text-red-600 transition-colors">
                              <Trash2 size={14} strokeWidth={1.5} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {/* Relation modal */}
              {showRelationModal && (
                <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowRelationModal(false)}>
                  <div className="bg-white border border-gray-200 w-[560px] max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                    <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                      <h3 className="text-xs font-bold uppercase tracking-widest">添加关联商品</h3>
                      <button type="button" onClick={() => setShowRelationModal(false)}>
                        <X size={18} />
                      </button>
                    </div>
                    <div className="p-6 space-y-4">
                      <div className="space-y-2">
                        <label className={subLabelClass}>配件槽位</label>
                        <select value={selectedSlotForRelation} onChange={e => setSelectedSlotForRelation(e.target.value)} className={inputClass}>
                          <option value="">-- 选择槽位 --</option>
                          {componentSlots.map(s => <option key={s.slotKey} value={s.slotKey}>{s.label} ({s.slotKey})</option>)}
                          <option value="generic">通用</option>
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <input type="text" value={relationSearch} onChange={e => setRelationSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), searchForRelation())} className={`flex-1 ${inputClass}`} placeholder="搜索商品名称..." />
                        <button type="button" onClick={searchForRelation} className="px-4 py-2 bg-black text-white text-xs font-bold hover:bg-gray-800 transition-colors">搜索</button>
                      </div>
                      {relationSearchResults.length > 0 && (
                        <div className="border border-gray-200 max-h-60 overflow-y-auto divide-y divide-gray-100">
                          {relationSearchResults.map(p => (
                            <div key={p._id} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer" onClick={() => addRelation(p)}>
                              <div>
                                <div className="text-sm font-bold">{p.name}</div>
                                <div className="text-[10px] text-gray-400 uppercase">{p.brand} · {p.productType} · {p.clubType}</div>
                              </div>
                              <span className="text-xs text-gray-500">${p.price}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Navigation & Submit ── */}
          <div className="pt-8 border-t border-gray-200 flex justify-between items-center">
            <div>
              {currentStep > 0 && (
                <button type="button" onClick={() => goToStep(currentStep - 1)} className="px-6 py-3 border border-gray-300 text-xs font-bold uppercase tracking-widest hover:border-black transition-colors flex items-center gap-2">
                  <ArrowLeft size={14} strokeWidth={2} /> 上一步
                </button>
              )}
            </div>
            <div className="flex items-center gap-4">
              {uploadProgress && (
                <span className="text-xs text-gray-500 uppercase tracking-widest font-bold animate-pulse">{uploadProgress}</span>
              )}
              {currentStep < STEPS.length - 1 ? (
                <button type="button" onClick={() => goToStep(currentStep + 1)} className="px-8 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-2">
                  下一步 <ArrowRight size={14} strokeWidth={2} />
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => navigate('/products')} className="px-8 py-3 border border-black text-black text-xs font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors">
                    取消
                  </button>
                  <button type="submit" disabled={saving} className="px-8 py-3 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center gap-2">
                    <Check size={14} strokeWidth={2} />
                    {saving ? '保存中...' : '保存商品'}
                  </button>
                </>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
