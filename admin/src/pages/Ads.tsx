import { useState, useRef } from 'react';
import { Plus, Trash2, Edit2, Check, X, Eye, EyeOff, Upload, ExternalLink } from 'lucide-react';
import {
  fetchAds,
  createAd,
  updateAd,
  deleteAd,
  uploadFile,
  resolveFileUrls,
  generateAdCloudPath,
  type Ad,
} from '../api';
import { useSWR } from '../utils/cache';
import { showToast } from '../utils/toast';
import RetryImage from '../components/RetryImage';

const ADS_KEY = 'ads';

interface AdFormData {
  title: string;
  titleColor: string;
  linkUrl: string;
}

export default function Ads() {
  const { data: ads = [], loading, mutate, softRefresh } = useSWR<Ad[]>(
    ADS_KEY,
    async () => {
      const res = await fetchAds();
      if (!res.success) throw new Error('Failed');
      const list = res.data || [];
      const fileIds = list.map(a => a.image).filter(f => f && f.startsWith('cloud://'));
      if (fileIds.length > 0) {
        try {
          const urlRes = await resolveFileUrls(fileIds);
          if (urlRes.success && urlRes.data) {
            const urlMap = urlRes.data as Record<string, string>;
            return list.map(a => ({ ...a, imageUrl: urlMap[a.image] || a.image }));
          }
        } catch { /* fall through */ }
      }
      return list;
    },
  );
  const setAds = (updater: Ad[] | ((prev: Ad[]) => Ad[])) => {
    mutate(prev => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AdFormData>({ title: '', titleColor: '#FFFFFF', linkUrl: '' });
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function resetForm() {
    setForm({ title: '', titleColor: '#FFFFFF', linkUrl: '' });
    setPreviewUrl(null);
    setPendingFile(null);
    setShowForm(false);
    setEditingId(null);
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleAdd() {
    if (!pendingFile) {
      showToast('请选择广告图片', 'error');
      return;
    }
    setUploading(true);
    try {
      const cloudPath = generateAdCloudPath(pendingFile.name);
      const uploadRes = await uploadFile(pendingFile, cloudPath);
      if (!uploadRes.success) throw new Error(uploadRes.errMsg);

      const res = await createAd({
        image: uploadRes.data.fileID,
        title: form.title,
        titleColor: form.titleColor,
        linkUrl: form.linkUrl,
        active: true,
        order: ads.length + 1,
      });
      if (res.success) {
        showToast('广告已创建');
        resetForm();
        softRefresh();
      }
    } catch {
      showToast('创建失败', 'error');
    } finally {
      setUploading(false);
    }
  }

  function startEdit(ad: Ad) {
    setEditingId(ad._id || null);
    setForm({ title: ad.title, titleColor: ad.titleColor, linkUrl: ad.linkUrl });
    setPreviewUrl(ad.imageUrl || ad.image);
    setPendingFile(null);
  }

  async function handleSaveEdit() {
    if (!editingId) return;
    setUploading(true);
    try {
      const updates: Partial<Ad> = {
        title: form.title,
        titleColor: form.titleColor,
        linkUrl: form.linkUrl,
      };

      if (pendingFile) {
        const cloudPath = generateAdCloudPath(pendingFile.name);
        const uploadRes = await uploadFile(pendingFile, cloudPath);
        if (!uploadRes.success) throw new Error(uploadRes.errMsg);
        updates.image = uploadRes.data.fileID;
      }

      await updateAd(editingId, updates);
      showToast('广告已更新');
      resetForm();
      softRefresh();
    } catch {
      showToast('更新失败', 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleToggleActive(ad: Ad) {
    if (!ad._id) return;
    const newActive = !ad.active;
    setAds(prev => prev.map(a => a._id === ad._id ? { ...a, active: newActive } : a));
    try {
      await updateAd(ad._id, { active: newActive });
      showToast(newActive ? '广告已启用' : '广告已隐藏');
    } catch {
      setAds(prev => prev.map(a => a._id === ad._id ? { ...a, active: !newActive } : a));
      showToast('操作失败', 'error');
    }
  }

  async function handleDelete(ad: Ad) {
    if (!ad._id || !window.confirm('确定要删除该广告吗？')) return;
    setAds(prev => prev.filter(a => a._id !== ad._id));
    try {
      await deleteAd(ad._id, ad.image);
      showToast('广告已删除');
    } catch {
      showToast('删除失败', 'error');
      softRefresh();
    }
  }

  return (
    <div className="space-y-8 font-sans">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-bold text-black uppercase tracking-widest">广告管理</h1>
        {!showForm && !editingId && (
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="bg-black text-white py-2 px-5 text-xs uppercase tracking-widest font-bold hover:bg-gray-800 transition-colors flex items-center gap-2"
          >
            <Plus size={14} strokeWidth={2} />
            新增广告
          </button>
        )}
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">
            广告在首页顶部全屏轮播展示 · 推荐图片尺寸 750 x 1200 px（竖屏 5:8）· 支持自定义标题、颜色和外链
          </p>
        </div>

        {(showForm || editingId) && (
          <div className="p-6 border-b border-gray-200 bg-gray-50 space-y-5">
            <div className="grid grid-cols-[240px_1fr] gap-6">
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">
                    广告图片 *
                  </label>
                  <input ref={fileRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
                  {previewUrl ? (
                    <div className="relative group" style={{ aspectRatio: '5/8' }}>
                      <img src={previewUrl} alt="" className="w-full h-full object-contain bg-black border border-gray-200" />
                      <button
                        onClick={() => fileRef.current?.click()}
                        className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold uppercase tracking-widest"
                      >
                        更换图片
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => fileRef.current?.click()}
                      className="w-full border-2 border-dashed border-gray-300 hover:border-black transition-colors flex flex-col items-center justify-center gap-2 text-gray-400 hover:text-black"
                      style={{ aspectRatio: '5/8' }}
                    >
                      <Upload size={24} strokeWidth={1.5} />
                      <span className="text-xs font-bold uppercase tracking-widest">点击上传图片</span>
                    </button>
                  )}
                  <p className="text-[10px] text-gray-400 mt-2 leading-relaxed">
                    推荐尺寸: <span className="font-bold text-gray-600">750 x 1200 px</span><br />
                    竖屏比例 5:8 · 支持 JPG / PNG
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">
                    广告标题
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="在图片左下角显示的标题文字"
                    className="w-full p-2.5 border border-gray-300 focus:outline-none focus:border-black text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">
                    标题颜色
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={form.titleColor}
                      onChange={e => setForm(f => ({ ...f, titleColor: e.target.value }))}
                      className="w-10 h-10 border border-gray-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={form.titleColor}
                      onChange={e => setForm(f => ({ ...f, titleColor: e.target.value }))}
                      className="flex-1 p-2.5 border border-gray-300 focus:outline-none focus:border-black text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-2">
                    外链 URL
                  </label>
                  <input
                    type="url"
                    value={form.linkUrl}
                    onChange={e => setForm(f => ({ ...f, linkUrl: e.target.value }))}
                    placeholder="https://example.com"
                    className="w-full p-2.5 border border-gray-300 focus:outline-none focus:border-black text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={resetForm}
                className="py-2 px-5 border border-black text-black text-xs font-bold uppercase tracking-widest hover:bg-gray-50 transition-colors flex items-center gap-2"
              >
                <X size={14} strokeWidth={2} />
                取消
              </button>
              <button
                onClick={editingId ? handleSaveEdit : handleAdd}
                disabled={uploading}
                className="py-2 px-5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-800 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <Check size={14} strokeWidth={2} />
                {uploading ? '上传中...' : editingId ? '保存修改' : '创建广告'}
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center text-gray-500 text-xs uppercase tracking-widest">加载中...</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {ads.map((ad, index) => {
              const id = ad._id || '';
              return (
                <div key={id} className={`flex items-center gap-5 p-5 transition-colors hover:bg-gray-50 ${!ad.active ? 'opacity-50' : ''}`}>
                  <span className="text-gray-400 text-xs font-bold w-6 text-center">{index + 1}</span>

                  <div className="w-16 flex-shrink-0 bg-black border border-gray-200 overflow-hidden" style={{ aspectRatio: '5/8' }}>
                    {(ad.imageUrl || ad.image) ? (
                      <RetryImage src={ad.imageUrl || ad.image} alt={ad.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs">N/A</div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-black truncate">{ad.title || '(无标题)'}</p>
                    {ad.linkUrl && (
                      <p className="text-[10px] text-gray-400 truncate flex items-center gap-1 mt-1">
                        <ExternalLink size={10} /> {ad.linkUrl}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1">
                      <span className="inline-block w-3 h-3 border border-gray-200" style={{ backgroundColor: ad.titleColor }} />
                      <span className="text-[10px] text-gray-400 font-mono">{ad.titleColor}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <button
                      onClick={() => handleToggleActive(ad)}
                      title={ad.active ? '点击隐藏' : '点击显示'}
                      className={`inline-flex items-center justify-center w-8 h-8 border transition-colors ${
                        ad.active
                          ? 'bg-black text-white border-black hover:bg-gray-700'
                          : 'bg-white text-gray-400 border-gray-300 hover:border-black hover:text-black'
                      }`}
                    >
                      {ad.active ? <Eye size={13} strokeWidth={2} /> : <EyeOff size={13} strokeWidth={2} />}
                    </button>
                    <button onClick={() => startEdit(ad)} className="text-gray-400 hover:text-black transition-colors">
                      <Edit2 size={15} strokeWidth={1.5} />
                    </button>
                    <button onClick={() => handleDelete(ad)} className="text-gray-400 hover:text-red-600 transition-colors">
                      <Trash2 size={15} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              );
            })}

            {ads.length === 0 && !showForm && (
              <div className="p-8 text-center text-gray-400 text-xs uppercase tracking-widest">
                暂无广告，点击右上角新增
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
