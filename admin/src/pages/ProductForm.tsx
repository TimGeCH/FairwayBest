import { useState, useEffect, type FormEvent, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, ArrowLeft, Upload, X } from 'lucide-react';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import {
  fetchProduct,
  fetchCategories,
  createProduct,
  updateProduct,
  uploadFile,
  deleteFiles,
  generateCloudPath,
  type Category,
  type Variant,
  type Product,
} from '../api';
import { showToast } from '../utils/toast';

interface ImageItem {
  file?: File;
  preview: string;
  fileID?: string;
  isExisting: boolean;
}

const quillModules = {
  toolbar: [
    [{ header: [1, 2, false] }],
    ['bold', 'italic', 'underline', 'strike', 'blockquote'],
    [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
    ['link', 'image'],
    ['clean'],
  ],
};

export default function ProductForm() {
  const navigate = useNavigate();
  const { id: editId } = useParams<{ id: string }>();
  const isEditing = Boolean(editId);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  // Form fields
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [isHot, setIsHot] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);

  // Image state
  const [mainImage, setMainImage] = useState<ImageItem | null>(null);
  const [detailImages, setDetailImages] = useState<ImageItem[]>([]);

  // Original data for detecting changes during edit
  const [originalProduct, setOriginalProduct] = useState<Product | null>(null);

  useEffect(() => {
    fetchCategories().then(res => {
      if (res.success && res.data.length > 0) {
        setCategories(res.data);
        if (!isEditing && !category) setCategory(res.data[0].name);
      }
    });
  }, []);

  useEffect(() => {
    if (!editId) return;
    setLoading(true);
    fetchProduct(editId).then(res => {
      if (res.success) {
        const p = res.data;
        setOriginalProduct(p);
        setName(p.name);
        setPrice(String(p.price));
        setCategory(p.category);
        setDescription(p.description || '');
        setIsNew(p.isNew);
        setIsHot(p.isHot);
        setIsFeatured(p.isFeatured);
        setVariants(p.variants || []);

        if (p.image) {
          setMainImage({
            preview: p.imageUrl || p.image,
            fileID: p.image,
            isExisting: true,
          });
        }

        if (p.detailImages && p.detailImages.length > 0) {
          setDetailImages(
            p.detailImages.map((fid, i) => ({
              preview: p.detailImageUrls?.[i] || fid,
              fileID: fid,
              isExisting: true,
            })),
          );
        }
      }
    }).finally(() => setLoading(false));
  }, [editId]);

  function handleMainImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMainImage({
      file,
      preview: URL.createObjectURL(file),
      isExisting: false,
    });
  }

  function handleDetailImagesChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    const newItems: ImageItem[] = files.map(f => ({
      file: f,
      preview: URL.createObjectURL(f),
      isExisting: false,
    }));
    setDetailImages(prev => [...prev, ...newItems]);
  }

  function removeMainImage() {
    if (mainImage && !mainImage.isExisting) URL.revokeObjectURL(mainImage.preview);
    setMainImage(null);
  }

  function removeDetailImage(index: number) {
    setDetailImages(prev => {
      const item = prev[index];
      if (item && !item.isExisting) URL.revokeObjectURL(item.preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  function handleAddVariant() {
    setVariants(prev => [...prev, { name: '', price: 0 }]);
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const productData: Partial<Product> = {
        name,
        price: Number(price),
        category,
        description,
        isNew,
        isHot,
        isFeatured,
        variants,
      };

      const hasNewImages =
        (mainImage && !mainImage.isExisting && mainImage.file) ||
        detailImages.some(d => !d.isExisting && d.file);

      if (isEditing && editId && originalProduct) {
        const docId = editId;
        const productId = originalProduct.id;
        const savedName = name;

        if (hasNewImages) {
          // Navigate immediately, upload in background
          navigate('/products');
          setSaving(false);
          handleImageUploads(productId)
            .then(async imageUpdates => {
              await updateProduct(docId, { ...productData, ...imageUpdates });
              showToast(`"${savedName}" 已更新`);
            })
            .catch(err => {
              console.error('[ProductForm] background upload failed:', err);
              showToast(`图片上传失败: ${err.message}`, 'error');
            });
        } else {
          await updateProduct(docId, productData);
          navigate('/products');
          setSaving(false);
          showToast(`"${savedName}" 已更新`);
        }
      } else {
        // Create product doc first (fast)
        const createRes = await createProduct(productData);
        if (!createRes.success) throw new Error(createRes.errMsg || 'Failed to create');
        const docId = createRes.data._id;
        const productId = createRes.data.id;
        const savedName = name;

        // Navigate immediately — user sees the list right away
        navigate('/products');
        setSaving(false);

        if (hasNewImages) {
          handleImageUploads(productId)
            .then(async imageUpdates => {
              if (imageUpdates.image || (imageUpdates.detailImages && imageUpdates.detailImages.length > 0)) {
                await updateProduct(docId, imageUpdates);
              }
              showToast(`"${savedName}" 上架成功`);
            })
            .catch(err => {
              console.error('[ProductForm] background upload failed:', err);
              showToast(`图片上传失败: ${err.message}`, 'error');
            });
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

  async function handleImageUploads(productId: number): Promise<Partial<Product>> {
    const result: Partial<Product> = {};
    const filesToDelete: string[] = [];

    console.log('[handleImageUploads] START — productId:', productId);
    console.log('[handleImageUploads] mainImage:', mainImage ? { isExisting: mainImage.isExisting, hasFile: !!mainImage.file, name: mainImage.file?.name } : null);
    console.log('[handleImageUploads] detailImages count:', detailImages.length);

    // Handle main image
    if (mainImage && !mainImage.isExisting && mainImage.file) {
      setUploadProgress('上传主图...');
      const cloudPath = generateCloudPath(productId, 'main', mainImage.file.name);
      console.log('[handleImageUploads] uploading main image to:', cloudPath);
      const res = await uploadFile(mainImage.file, cloudPath);
      console.log('[handleImageUploads] main image upload result:', res);
      if (res.success) {
        result.image = res.data.fileID;
        if (isEditing && originalProduct?.image) {
          filesToDelete.push(originalProduct.image);
        }
      }
    } else if (!mainImage && isEditing && originalProduct?.image) {
      result.image = '';
      filesToDelete.push(originalProduct.image);
    } else if (mainImage?.isExisting && mainImage.fileID) {
      // Keep existing, no change needed
    }

    // Handle detail images
    const newDetailFileIDs: string[] = [];
    let detailIndex = 0;

    for (const item of detailImages) {
      if (item.isExisting && item.fileID) {
        newDetailFileIDs.push(item.fileID);
      } else if (item.file) {
        detailIndex++;
        setUploadProgress(`上传详情图 ${detailIndex}...`);
        const cloudPath = generateCloudPath(productId, 'detail', item.file.name);
        console.log('[handleImageUploads] uploading detail image', detailIndex, 'to:', cloudPath);
        const res = await uploadFile(item.file, cloudPath);
        console.log('[handleImageUploads] detail image', detailIndex, 'result:', res);
        if (res.success) newDetailFileIDs.push(res.data.fileID);
      }
    }

    result.detailImages = newDetailFileIDs;

    // Find removed existing detail images for cleanup
    if (isEditing && originalProduct?.detailImages) {
      originalProduct.detailImages.forEach(fid => {
        if (!newDetailFileIDs.includes(fid)) filesToDelete.push(fid);
      });
    }

    // Best-effort cleanup of old files
    if (filesToDelete.length > 0) {
      deleteFiles(filesToDelete).catch(err =>
        console.warn('Failed to cleanup old files:', err),
      );
    }

    return result;
  }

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
          {/* Name & Price */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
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
              <label className="text-xs font-bold uppercase tracking-widest text-black">默认价格 (¥)</label>
              <input
                type="number"
                required
                step="0.01"
                min="0"
                value={price}
                onChange={e => setPrice(e.target.value)}
                className="w-full p-3 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
              />
            </div>
          </div>

          {/* Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-widest text-black">主分类</label>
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
          </div>

          {/* Main Image Upload */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-black">商品主图</label>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">
              上传后存储至 product_images/{'{id}'}/main/
            </p>
            {mainImage ? (
              <div className="relative inline-block">
                <div className="w-40 aspect-[4/5] bg-gray-100 border border-gray-200 overflow-hidden">
                  <img src={mainImage.preview} alt="主图预览" className="w-full h-full object-cover" />
                </div>
                <button
                  type="button"
                  onClick={removeMainImage}
                  className="absolute -top-2 -right-2 w-6 h-6 bg-black text-white flex items-center justify-center hover:bg-gray-700 transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center w-40 aspect-[4/5] border-2 border-dashed border-gray-300 cursor-pointer hover:border-black transition-colors">
                <div className="text-center">
                  <Upload size={24} className="mx-auto text-gray-400 mb-2" strokeWidth={1.5} />
                  <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">上传主图</span>
                </div>
                <input type="file" accept="image/*" onChange={handleMainImageChange} className="hidden" />
              </label>
            )}
          </div>

          {/* Detail Images Upload */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-black">商品详情图</label>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">
              上传后存储至 product_images/{'{id}'}/detail/
            </p>
            <div className="flex flex-wrap gap-4">
              {detailImages.map((item, index) => (
                <div key={index} className="relative">
                  <div className="w-28 aspect-square bg-gray-100 border border-gray-200 overflow-hidden">
                    <img src={item.preview} alt={`详情图 ${index + 1}`} className="w-full h-full object-cover" />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeDetailImage(index)}
                    className="absolute -top-2 -right-2 w-6 h-6 bg-black text-white flex items-center justify-center hover:bg-gray-700 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <label className="flex items-center justify-center w-28 aspect-square border-2 border-dashed border-gray-300 cursor-pointer hover:border-black transition-colors">
                <div className="text-center">
                  <Plus size={20} className="mx-auto text-gray-400 mb-1" strokeWidth={1.5} />
                  <span className="text-[9px] text-gray-500 uppercase tracking-widest font-bold">添加</span>
                </div>
                <input type="file" accept="image/*" multiple onChange={handleDetailImagesChange} className="hidden" />
              </label>
            </div>
          </div>

          {/* Status Checkboxes */}
          <div className="space-y-4">
            <label className="text-xs font-bold uppercase tracking-widest text-black">商品状态 (多选)</label>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isNew} onChange={e => setIsNew(e.target.checked)} className="w-4 h-4 accent-black" />
                <span className="text-sm text-gray-700">新品上市</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isHot} onChange={e => setIsHot(e.target.checked)} className="w-4 h-4 accent-black" />
                <span className="text-sm text-gray-700">热门推荐</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={e => setIsFeatured(e.target.checked)} className="w-4 h-4 accent-black" />
                <span className="text-sm text-gray-700">精选商品</span>
              </label>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-black">商品描述</label>
            <div className="border border-gray-200">
              <ReactQuill
                theme="snow"
                value={description}
                onChange={setDescription}
                modules={quillModules}
                className="h-64 mb-12"
              />
            </div>
          </div>

          {/* Variants */}
          <div className="space-y-4 pt-4 border-t border-gray-200">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold uppercase tracking-widest text-black">商品规格 (可选)</label>
              <button
                type="button"
                onClick={handleAddVariant}
                className="text-xs font-bold uppercase tracking-widest text-black flex items-center gap-1 hover:underline underline-offset-4"
              >
                <Plus size={14} strokeWidth={2} />
                添加规格
              </button>
            </div>

            {variants.map((variant, index) => (
              <div key={index} className="flex gap-4 items-end bg-gray-50 p-4 border border-gray-200">
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">规格名称 (如: XL, 红色, 42码)</label>
                  <input
                    type="text"
                    required
                    value={variant.name}
                    onChange={e => handleVariantChange(index, 'name', e.target.value)}
                    className="w-full p-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">价格 (¥)</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0"
                    value={variant.price}
                    onChange={e => handleVariantChange(index, 'price', parseFloat(e.target.value) || 0)}
                    className="w-full p-2 border border-gray-200 text-sm focus:outline-none focus:border-black transition-colors"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveVariant(index)}
                  className="p-2 text-gray-400 hover:text-red-600 transition-colors mb-1"
                >
                  <Trash2 size={20} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>

          {/* Submit */}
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
    </div>
  );
}
